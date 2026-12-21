window.SS_ENGINE = (function () {
  const { AUDIT_CHECKLIST, EMERGENCY_KEYWORDS, ROOM_TIERS, TRIAGE_RULES } = window.SS_DATA;
  const API_BASE = 'http://localhost:8000/api';

  function formatINR(num) {
    const n = Number(num);
    if (!Number.isFinite(n)) return '₹0';
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Math.round(n));
  }

  function formatDate(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch { return String(iso); }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function maskSensitiveText(text, opts = { maskName: true, maskPhone: true, maskEmail: true, maskIds: true }) {
    if (!text) return '';
    let out = String(text);
    if (opts.maskPhone) {
      out = out.replace(/(\+91[-\s]?)?[6-9]\d{4}[-\s]?\d{5}/g, '[PHONE-REDACTED]');
      out = out.replace(/\b\d{10}\b/g, '[PHONE-REDACTED]');
    }
    if (opts.maskEmail) {
      out = out.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL-REDACTED]');
    }
    if (opts.maskIds) {
      out = out.replace(/\b\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, '[ID-REDACTED]');
      out = out.replace(/(UHID|MRN|IPD|ABHA)\s*[:#-]?\s*[A-Za-z0-9-/]{4,}/gi, '$1: [ID-REDACTED]');
    }
    if (opts.maskName) {
      out = out.replace(
        /(Patient\s*Name|Pt\.?\s*Name|Name|Mr\.?|Mrs\.?|Ms\.?|Smt\.?|Shri)\s*[:\-]?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/g,
        (_, label) => `${label}: [NAME-REDACTED]`
      );
    }
    return out;
  }

  function extractAmount(text) {
    if (!text) return 0;
    const total = text.match(/(?:estimated\s*total|total\s*approx|total\s*estimate|grand\s*total|total)[^\d₹]{0,20}(?:rs\.?|inr|₹)?\s*([\d,]{3,9})/i);
    if (total) return parseInt(total[1].replace(/,/g, ''), 10) || 0;
    const all = [...text.matchAll(/(?:rs\.?|inr|₹)\s*([\d,]{3,9})/gi)];
    if (all.length) return Math.max(...all.map((m) => parseInt(m[1].replace(/,/g, ''), 10)).filter(Boolean));
    return 0;
  }

  function runAudit({ text = '', hospitalName = '', procedureName = '', amount = 0, fileName = '', redactPii = true, privacyPrefs }) {
    const safeText = redactPii ? maskSensitiveText(text, privacyPrefs) : text;
    const lower = safeText.toLowerCase();
    const detectedAmount = Number(amount) || extractAmount(safeText) || 0;

    let totalWeight = 0;
    let earned = 0;
    const lines = safeText.split(/\r?\n/);

    const findings = AUDIT_CHECKLIST.map((item) => {
      totalWeight += item.weight;
      const hitLine = lines.find((ln) => item.keywords.some((kw) => ln.toLowerCase().includes(kw))) || '';
      const lnLower = hitLine.toLowerCase();
      const matched = item.keywords.some((kw) => lower.includes(kw));
      const isIncluded = /included|covered|package/.test(lnLower) && !/not included|excluding|excluded/.test(lnLower);
      const isExcluded = /not included|excluded|charged separately|extra at actuals|separate/.test(lnLower);
      const hasUnclear = item.unclearHints.some((h) => lnLower.includes(h));

      let status = 'missing';
      let reason = `No clear mention of ${item.label.toLowerCase()} was found in the estimate text.`;
      let credit = 0;

      if (matched) {
        if (isExcluded || hasUnclear) {
          status = 'unclear';
          reason = `Found "${hitLine.trim()}" — indicates extra/variable or unconfirmed charges.`;
          credit = item.weight * 0.45;
        } else if (isIncluded) {
          status = 'included';
          reason = `Explicitly listed as included: "${hitLine.trim()}". Confirm sub-limits before admission.`;
          credit = item.weight;
        } else {
          status = 'unclear';
          reason = `Mentioned in "${hitLine.trim()}", but inclusion vs separate billing is unclear.`;
          credit = item.weight * 0.6;
        }
      }
      earned += credit;
      return {
        key: item.key, label: item.label, labelHi: item.labelHi, status, reason,
        qEn: item.qEn, qHi: item.qHi, grade: status === 'included' ? 'B' : 'C',
      };
    });

    const score = totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0;
    const included = findings.filter((f) => f.status === 'included');
    const unclear = findings.filter((f) => f.status === 'unclear');
    const missing = findings.filter((f) => f.status === 'missing');

    const questions = [
      ...unclear.map((f) => ({ category: f.label, status: 'unclear', en: f.qEn, hi: f.qHi })),
      ...missing.map((f) => ({ category: f.label, status: 'missing', en: f.qEn, hi: f.qHi })),
      {
        category: 'Advance & Refund Policy', status: 'general',
        en: 'Is the advance deposit refundable if the plan changes or discharge happens early?',
        hi: 'यदि योजना बदले या जल्दी डिस्चार्ज हो, तो क्या एडवांस राशि रिफंडेबल है?',
      },
    ];

    const baseAmt = detectedAmount > 0 ? detectedAmount : 80000;
    const xrayItems = AUDIT_CHECKLIST.filter((c) => ['medicines', 'diagnostics', 'consumables', 'follow_up', 'discharge_charges'].includes(c.key)).map((c) => {
      const f = findings.find((x) => x.key === c.key);
      const covered = f && f.status === 'included';
      const minAmount = covered ? 0 : Math.round((baseAmt * c.ratio[0]) / 100) * 100;
      const maxAmount = covered ? Math.round((baseAmt * 0.03) / 100) * 100 : Math.round((baseAmt * c.ratio[1]) / 100) * 100;
      return {
        key: c.key, label: c.label, status: f ? f.status : 'missing',
        minAmount, maxAmount, confidence: covered ? 'Low' : c.conf, grade: 'C',
        note: covered ? 'Listed as included; small buffer for unforeseen add-ons.' : 'Not confirmed as included — verify directly with billing desk.',
      };
    });

    return {
      id: `audit-${Date.now()}`,
      createdAt: new Date().toISOString(),
      sourceMode: 'Local Rule Engine',
      fileName: fileName || 'Pasted Estimate Text',
      hospitalName: hospitalName || 'Unspecified Hospital',
      procedureName: procedureName || 'Treatment Estimate',
      estimateAmount: detectedAmount,
      completenessScore: score,
      scoreNote: 'Completeness Score reflects document completeness only — NOT hospital quality, treatment quality, or price fairness.',
      counts: { included: included.length, unclear: unclear.length, missing: missing.length, total: findings.length },
      findings, questions, xrayItems, piiRedacted: redactPii, grade: 'C',
    };
  }

  function calcRoomTier(baseAmount, tierIndex) {
    const base = Number(baseAmount) > 0 ? Number(baseAmount) : 80000;
    const tier = ROOM_TIERS[Math.min(Math.max(0, tierIndex), ROOM_TIERS.length - 1)];
    const room = base * 0.2 * tier.multiplier;
    const doc = base * 0.14 * (1 + (tier.multiplier - 1) * 0.65);
    const proc = base * 0.44 * (1 + (tier.multiplier - 1) * 0.35);
    const meds = base * 0.22 * (1 + (tier.multiplier - 1) * 0.2);
    const total = Math.round((room + doc + proc + meds) / 100) * 100;
    return {
      tier, total, delta: total - Math.round(base),
      bars: [
        { label: 'Room', val: Math.round(room / 100) * 100 },
        { label: 'Doctor', val: Math.round(doc / 100) * 100 },
        { label: 'Surgery/OT', val: Math.round(proc / 100) * 100 },
        { label: 'Meds/Diag', val: Math.round(meds / 100) * 100 },
      ],
    };
  }

  function runTriage(query) {
    const lower = (query || '').toLowerCase();
    const redFlags = EMERGENCY_KEYWORDS.filter((kw) => lower.includes(kw));
    const matched = TRIAGE_RULES.filter((r) => r.keywords.some((kw) => lower.includes(kw)));
    const primary = matched[0] || TRIAGE_RULES[TRIAGE_RULES.length - 1];
    return {
      isEmergency: redFlags.length > 0,
      redFlags,
      primarySpecialty: primary.specialty,
      primarySpecialtyHi: primary.specialtyHi,
      reason: primary.reason,
      secondary: matched.slice(1, 3).map((s) => s.specialty),
      questions: primary.questions,
      disclaimer: 'SwasthyaSetu does NOT diagnose diseases, prescribe medicines, or replace a licensed doctor. For emergencies in India, call 108 / 112 immediately.',
    };
  }

  function rankHospitals(hospitals, { maxBudget, maxDistance, facilities }) {
    return hospitals.map((h) => {
      const bScore = h.indicativeCost <= maxBudget
        ? 45 * (1 - (h.indicativeCost / (maxBudget * 1.6)) * 0.5)
        : Math.max(0, 45 - ((h.indicativeCost - maxBudget) / maxBudget) * 60);
      const dScore = h.distanceKm <= maxDistance
        ? 30 * (1 - h.distanceKm / (maxDistance + 5))
        : Math.max(0, 30 - (h.distanceKm - maxDistance) * 4);
      const matchedFac = facilities.filter((f) => h.facilities.includes(f));
      const fScore = facilities.length ? (matchedFac.length / facilities.length) * 25 : Math.min(25, h.facilities.length * 4);
      const score = Math.max(0, Math.min(100, Math.round(bScore + dScore + fScore)));
      const reasons = [
        h.indicativeCost <= maxBudget
          ? `Indicative cost within budget (${formatINR(maxBudget - h.indicativeCost)} headroom).`
          : 'Above target budget — ask about lower room tiers or packages.',
        h.distanceKm <= maxDistance
          ? `${h.distanceKm} km away (within preference).`
          : `${h.distanceKm} km away (beyond preferred radius).`,
      ];
      if (facilities.length) reasons.push(`Matches ${matchedFac.length}/${facilities.length} selected facilities.`);
      return { ...h, score, reasons };
    }).sort((a, b) => b.score - a.score);
  }

  function calcSplitBudget({ proc, hDiag, eDiag, km }) {
    const travel = Math.round((Number(km) || 0) * 18);
    const single = (Number(proc) || 0) + (Number(hDiag) || 0);
    const split = (Number(proc) || 0) + (Number(eDiag) || 0) + travel;
    const savings = single - split;
    return {
      single, split, travel, savings, km: Number(km) || 0,
      pct: single > 0 ? ((savings / single) * 100).toFixed(1) : '0.0',
      safety: 'Never split care for urgent/emergency conditions or if your surgeon requires in-house diagnostic calibration. Medical continuity and safety always come first.',
    };
  }

  function compareBills(rows) {
    const items = rows.map((r) => {
      const est = Number(r.estimated) || 0;
      const fin = Number(r.final) || 0;
      const diff = fin - est;
      const isNew = est === 0 && fin > 0;
      let explanation = 'Matched the original estimate closely.';
      if (isNew) explanation = 'Newly added line not priced in estimate — ask for clinical justification & itemised receipt.';
      else if (diff > 0) explanation = 'Higher than estimated — review stay duration, room tier, or actual usage.';
      else if (diff < 0) explanation = 'Lower than the original estimate.';
      return { ...r, estimated: est, final: fin, diff, isNew, explanation };
    });
    const totalEst = items.reduce((s, r) => s + r.estimated, 0);
    const totalFin = items.reduce((s, r) => s + r.final, 0);
    const totalDiff = totalFin - totalEst;
    return {
      items, totalEst, totalFin, totalDiff,
      pct: totalEst > 0 ? ((totalDiff / totalEst) * 100).toFixed(1) : '0.0',
      newCount: items.filter((r) => r.isNew).length,
    };
  }

  function downloadFile(name, text) {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function checkBackend() {
    try {
      const ctrl = new AbortController();
      const id = setTimeout(() => ctrl.abort(), 1200);
      const res = await fetch(`${API_BASE}/health`, { signal: ctrl.signal });
      clearTimeout(id);
      return res.ok;
    } catch { return false; }
  }

  return {
    formatINR, formatDate, escapeHtml, maskSensitiveText, extractAmount,
    runAudit, calcRoomTier, runTriage, rankHospitals, calcSplitBudget,
    compareBills, downloadFile, checkBackend,
  };
})();
