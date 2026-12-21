(function () {
  const D = window.SS_DATA;
  const E = window.SS_ENGINE;

  const KEYS = {
    lang: 'ss_html_lang',
    hospitals: 'ss_html_hospitals',
    audit: 'ss_html_audit',
    docs: 'ss_html_docs',
    privacy: 'ss_html_privacy',
  };

  function load(k, fb) {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; }
  }
  function save(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
  }

  const state = {
    lang: load(KEYS.lang, 'en'),
    backendOnline: false,
    hospitals: load(KEYS.hospitals, D.DEFAULT_HOSPITALS),
    privacy: load(KEYS.privacy, { maskName: true, maskPhone: true, maskEmail: true, maskIds: true, redactBeforeAi: true }),
    audit: load(KEYS.audit, null) || E.runAudit({
      text: D.SAMPLE_ESTIMATES[0].text,
      hospitalName: D.SAMPLE_ESTIMATES[0].hospitalName,
      procedureName: D.SAMPLE_ESTIMATES[0].procedureName,
      amount: D.SAMPLE_ESTIMATES[0].amount,
      fileName: 'DEMO_Sample_80k_Estimate.txt',
      redactPii: true,
    }),
    docs: load(KEYS.docs, [{
      id: 'doc-demo-1', name: 'DEMO_Sample_80k_Estimate.txt', size: '1.2 KB',
      uploadedAt: new Date().toISOString(), hospital: D.SAMPLE_ESTIMATES[0].hospitalName, redacted: true,
    }]),
    roomTierIndex: 1,
    resultsTab: 'all',
    triageResult: null,
    triageQuery: '',
    hospFilters: { maxBudget: 110000, maxDistance: 12, facilities: ['ICU', 'Pharmacy'] },
    split: { proc: 65000, hDiag: 14000, eDiag: 8500, km: 6 },
    billRows: [
      { id: 'b1', category: 'Room Charges', estimated: 12000, final: 15000, unclear: false },
      { id: 'b2', category: 'Doctor Consultation', estimated: 6000, final: 6000, unclear: false },
      { id: 'b3', category: 'Surgery & OT', estimated: 52000, final: 54000, unclear: false },
      { id: 'b4', category: 'Medicines & Pharmacy', estimated: 0, final: 11800, unclear: true },
      { id: 'b5', category: 'Diagnostic Tests', estimated: 0, final: 6400, unclear: true },
      { id: 'b6', category: 'Discharge & Consumables', estimated: 0, final: 4800, unclear: true },
    ],
    familyLang: 'bilingual',
    adminAuth: false,
    adminRole: 'admin',
    privacySample: `Patient Name: Rajesh Verma\nPhone: +91 9876543210\nEmail: rajesh.example@mail.com\nUHID: HSP-2025-8821\nABHA: 1234-5678-9012\nEstimated Surgery Total: Rs. 80,000`,
    uploadedFile: null,
  };

  function tr(key) {
    const langObj = D.I18N[state.lang] || D.I18N.en;
    const parts = key.split('.');
    let cur = langObj;
    for (const p of parts) cur = cur ? cur[p] : undefined;
    return cur || key;
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add('hidden'), 3000);
  }

  function badgeGrade(grade = 'C', indicative = false) {
    const g = D.EVIDENCE_GRADES[grade] || D.EVIDENCE_GRADES.C;
    return `<span class="badge ${g.cls}" title="${E.escapeHtml(g.desc)}">ⓘ Grade ${g.grade}</span>${indicative ? ' <span class="badge badge-indicative">INDICATIVE</span>' : ''}`;
  }

  function renderGauge(score, size = 164, compact = false) {
    const s = Math.max(0, Math.min(100, Number(score) || 0));
    const sw = compact ? 10 : 14;
    const r = (size - sw) / 2;
    const c = 2 * Math.PI * r;
    const off = c - (s / 100) * c;
    const color = s >= 80 ? '#10b981' : s >= 55 ? '#d97706' : '#dc2626';
    const label = s >= 80 ? 'Relatively Complete Document' : s >= 55 ? 'Partially Complete — Ask Before Signing' : 'Important Details Missing';
    const bCls = s >= 80 ? 'badge-included' : s >= 55 ? 'badge-unclear' : 'badge-missing';
    return `
      <div class="gauge-wrap">
        <div class="gauge-box" style="width:${size}px;height:${size}px">
          <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg)">
            <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="#e2eaee" stroke-width="${sw}"/>
            <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${color}" stroke-width="${sw}"
              stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}"/>
          </svg>
          <div class="gauge-center">
            <strong style="font-size:${compact ? 22 : 34}px;line-height:1">${s}</strong>
            <span style="font-size:11px;color:#4a6275;font-weight:600">/ 100</span>
          </div>
        </div>
        ${compact ? '' : `<span class="badge ${bCls} mt-3">${label}</span>`}
      </div>`;
  }

  function renderBarChartSVG(data, series) {
    const W = 560, H = 210, padL = 52, padR = 14, padT = 18, padB = 34;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const maxVal = Math.max(1000, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)));
    const groupW = innerW / Math.max(1, data.length);
    const barW = Math.min(38, (groupW * 0.72) / series.length);

    let grid = '';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (innerH * i) / 4;
      const val = Math.round(((4 - i) * maxVal) / 4 / 1000);
      grid += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#e2eaee" stroke-dasharray="3 3"/>`;
      grid += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#4a6275">₹${val}k</text>`;
    }

    let bars = '';
    data.forEach((d, i) => {
      const cx = padL + i * groupW + groupW / 2;
      const startX = cx - (series.length * barW + (series.length - 1) * 4) / 2;
      series.forEach((s, j) => {
        const v = Number(d[s.key]) || 0;
        const h = (v / maxVal) * innerH;
        const x = startX + j * (barW + 4);
        const y = padT + innerH - h;
        bars += `<rect x="${x}" y="${y}" width="${barW}" height="${Math.max(2, h)}" rx="5" fill="${s.color}"><title>${E.escapeHtml(d.label)} • ${s.name}: ${E.formatINR(v)}</title></rect>`;
      });
      bars += `<text x="${cx}" y="${H - 12}" text-anchor="middle" font-size="11" fill="#4a6275">${E.escapeHtml(d.label)}</text>`;
    });

    const legend = series.length > 1
      ? `<div class="legend-row">${series.map((s) => `<span><i class="legend-dot" style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>`
      : '';

    return `<svg viewBox="0 0 ${W} ${H}" class="svg-chart">${grid}${bars}</svg>${legend}`;
  }

  function renderDonutSVG(counts) {
    const data = [
      { label: 'Included', val: counts.included, color: '#10b981' },
      { label: 'Unclear', val: counts.unclear, color: '#f59e0b' },
      { label: 'Missing', val: counts.missing, color: '#ef4444' },
    ];
    const total = Math.max(1, data.reduce((s, d) => s + d.val, 0));
    const r = 56, c = 2 * Math.PI * r;
    let offset = 0;
    const segs = data.map((d) => {
      const len = (d.val / total) * c;
      const s = `<circle cx="72" cy="72" r="${r}" fill="none" stroke="${d.color}" stroke-width="20" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-offset}"><title>${d.label}: ${d.val}</title></circle>`;
      offset += len;
      return s;
    }).join('');
    return `
      <div class="row" style="gap:20px;align-items:center">
        <svg width="144" height="144" viewBox="0 0 144 144" style="transform:rotate(-90deg)">${segs}</svg>
        <div class="stack-sm" style="gap:8px;font-size:12.5px">
          ${data.map((d) => `<div><i class="legend-dot" style="background:${d.color}"></i><strong>${d.label}:</strong> ${d.val}</div>`).join('')}
        </div>
      </div>`;
  }

  function renderRoomSliderCard(baseAmount) {
    const res = E.calcRoomTier(baseAmount, state.roomTierIndex);
    const barData = res.bars.map((b) => ({ label: b.label, val: b.val }));
    return `
      <div class="card">
        <div class="row-between mb-3">
          <div>
            <h3>🛏️ Room-Tier Impact Slider</h3>
            <p class="kpi-sub">Demo assumption: room category often shifts linked doctor & nursing fees.</p>
          </div>
          ${badgeGrade('C', true)}
        </div>
        <div class="kpi">
          <div class="row-between">
            <div>
              <span class="kpi-label">Selected Category</span>
              <div style="font-size:18px;font-weight:800;color:var(--teal-dark)">${res.tier.label} <span style="font-size:13px;font-weight:500;color:var(--muted)">(${res.tier.labelHi})</span></div>
            </div>
            <div style="text-align:right">
              <span class="kpi-label">Indicative Total</span>
              <div style="font-size:20px;font-weight:800">${E.formatINR(res.total)}</div>
              <div style="font-size:11.5px;font-weight:700;color:${res.delta > 0 ? '#b45309' : '#047857'}">${res.delta >= 0 ? '+' : ''}${E.formatINR(res.delta)} vs base (${res.tier.multiplier}x)</div>
            </div>
          </div>
          <input type="range" min="0" max="3" step="1" value="${state.roomTierIndex}" id="roomTierRange" class="tier-slider" />
          <div class="tier-btns">
            ${D.ROOM_TIERS.map((t, i) => `<button type="button" class="tier-btn ${i === state.roomTierIndex ? 'active' : ''}" data-tier="${i}">${t.label.replace(' Ward', '')}</button>`).join('')}
          </div>
          <p class="kpi-sub mt-2">Demo room assumption: ~${E.formatINR(res.tier.roomPerDay)}/day. ${res.tier.desc}</p>
        </div>
        <div class="mt-4">${renderBarChartSVG(barData, [{ key: 'val', name: 'Indicative', color: '#0d6e6e' }])}</div>
      </div>`;
  }

  function bindRoomSlider() {
    const r = document.getElementById('roomTierRange');
    if (r) r.addEventListener('input', (e) => { state.roomTierIndex = Number(e.target.value); renderRoute(); });
    document.querySelectorAll('[data-tier]').forEach((b) => {
      b.addEventListener('click', () => { state.roomTierIndex = Number(b.dataset.tier); renderRoute(); });
    });
  }

  function pageHeader(icon, title, sub, badge = '', actions = '') {
    return `
      <div class="page-header">
        <div class="page-header-left">
          <div class="page-icon">${icon}</div>
          <div>
            <div class="page-title-row"><h1 class="page-title">${title}</h1>${badge}</div>
            <p class="page-subtitle">${sub}</p>
          </div>
        </div>
        <div class="page-actions no-print">${actions}</div>
      </div>`;
  }

  function saveAuditAndGo(audit, fileMeta) {
    state.audit = audit;
    save(KEYS.audit, audit);
    if (fileMeta) {
      state.docs.unshift({
        id: `doc-${Date.now()}`, name: fileMeta.name, size: fileMeta.size,
        uploadedAt: new Date().toISOString(), hospital: audit.hospitalName, redacted: audit.piiRedacted,
      });
      save(KEYS.docs, state.docs);
    }
    showToast('Estimate analyzed successfully.');
    location.hash = '#/results';
  }

  /* ---------------- NAV & SHELL ---------------- */
  const NAV_ITEMS = [
    { path: '#/', key: 'home', icon: '🏠' },
    { path: '#/auditor', key: 'auditor', icon: '🧾' },
    { path: '#/results', key: 'results', icon: '📊' },
    { path: '#/xray', key: 'xray', icon: '🩺' },
    { path: '#/assistant', key: 'assistant', icon: '💬' },
    { path: '#/hospitals', key: 'hospitals', icon: '🏥' },
    { path: '#/split-budget', key: 'split', icon: '⚖️' },
    { path: '#/compare-bill', key: 'compare', icon: '🧾' },
    { path: '#/family-summary', key: 'family', icon: '📲' },
    { path: '#/privacy', key: 'privacy', icon: '🔒' },
    { path: '#/admin', key: 'admin', icon: '⚙️' },
  ];

  function updateChrome(route) {
    document.getElementById('brandName').textContent = tr('brand');
    document.getElementById('brandTagline').textContent = tr('tagline');
    document.getElementById('topCtaBtn').textContent = tr('ctaPrimary');

    const pill = document.getElementById('modeBadge');
    pill.textContent = state.backendOnline ? '● Backend Connected' : '● Local Rule Engine';
    pill.className = `status-pill ${state.backendOnline ? 'status-online' : 'status-offline'}`;

    document.querySelectorAll('.lang-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.lang === state.lang);
    });

    const nav = document.getElementById('sideNav');
    nav.innerHTML = NAV_ITEMS.map((item) => `
      <a href="${item.path}" class="nav-link ${route === item.path ? 'active' : ''}">
        <span class="nav-icon">${item.icon}</span>
        <span>${tr(`nav.${item.key}`)}</span>
      </a>`).join('');

    const isHome = route === '#/';
    document.getElementById('sidebar').classList.toggle('landing-hidden', isHome);
    document.getElementById('appMain').classList.toggle('landing-main', isHome);
  }

  /* ---------------- PAGES ---------------- */
  function renderHome() {
    const features = [
      ['#/xray', '🩺', 'Hidden Bill X-Ray', 'Spot unmentioned medicines, diagnostics, consumables, follow-up, and discharge ranges.'],
      ['#/assistant', '💬', 'Hindi/Hinglish Assistant', 'Describe symptoms in Hindi/English to find the right specialty & emergency red flags.'],
      ['#/hospitals', '🏥', 'Why This Hospital?', 'Compare hospitals by budget, distance, and facilities with transparent DEMO labels.'],
      ['#/split-budget', '⚖️', 'Split-Budget Calculator', 'Compare all-in-one vs external diagnostics with continuity & safety notes.'],
      ['#/compare-bill', '📑', 'Estimate vs Final Bill', 'Compare original estimate and final bill calmly without assuming overcharging.'],
      ['#/family-summary', '📲', 'Family WhatsApp Card', 'Share a clean Hindi/English summary of missing items & questions with family.'],
    ];

    return `
      <section class="hero-band">
        <div class="hero-inner">
          <div>
            <span class="badge badge-pill">✨ Independent Indian Healthcare Navigator</span>
            <h1 class="hero-title">${tr('heroTitle')}</h1>
            <p class="hero-sub">${tr('heroSub')}</p>
            <div class="row mt-5">
              <a href="#/auditor" class="btn btn-primary btn-lg">🧾 ${tr('ctaPrimary')}</a>
              <a href="#featuresSection" class="btn btn-secondary btn-lg">${tr('ctaSecondary')} →</a>
            </div>
            <div class="hero-trust">
              <div class="trust-box"><strong>Rule-based Ready</strong><span>No paid API needed</span></div>
              <div class="trust-box"><strong>Hindi / Hinglish / EN</strong><span>Family-friendly clarity</span></div>
              <div class="trust-box"><strong>Privacy Masking</strong><span>Name & phone redacted</span></div>
            </div>
          </div>

          <div class="card-elevated">
            <div class="row-between mb-3" style="align-items:flex-start">
              <div>
                <div style="font-size:11px;font-weight:800;color:var(--teal);text-transform:uppercase;letter-spacing:.05em">Hero Feature • Estimate Auditor</div>
                <h2 style="font-size:20px;font-weight:800;margin-top:4px">Quick Estimate Check</h2>
                <p class="kpi-sub">Upload JPG, PNG, PDF or try a sample slip immediately.</p>
              </div>
              ${renderGauge(68, 76, true)}
            </div>

            <div id="heroDrop" class="dropzone">
              <input id="heroFileInput" type="file" accept=".jpg,.jpeg,.png,.pdf,.txt" hidden />
              <div style="font-size:26px">📤</div>
              <strong id="heroFileLabel">Drop estimate slip here or click to browse</strong>
              <p class="kpi-sub mt-1">Supports JPG, PNG, PDF & TXT</p>
            </div>

            <button id="heroAnalyzeBtn" class="btn btn-primary btn-full btn-lg mt-4" type="button">
              Run Sample ₹80,000 Estimate Audit →
            </button>

            <div class="mt-4" style="border-top:1px solid var(--border);padding-top:12px">
              <div class="label">Or test a sample slip instantly:</div>
              <div class="grid-3" style="gap:8px">
                ${D.SAMPLE_ESTIMATES.map((s) => `
                  <button type="button" class="sample-btn" data-quick-sample="${s.id}">
                    <strong>${s.title}</strong>
                    <small>${s.procedureName}</small>
                  </button>`).join('')}
              </div>
            </div>
            <p class="kpi-sub mt-3">🔒 ${tr('disclaimer')}</p>
          </div>
        </div>
      </section>

      <section class="landing-section">
        <h2 class="section-heading" style="text-align:center">How SwasthyaSetu Helps Before You Sign</h2>
        <p class="section-sub" style="text-align:center">Calm, neutral, and transparent — we never accuse hospitals of overcharging.</p>
        <div class="grid-4 mt-4">
          ${[
            ['01', 'Upload Estimate Slip', 'JPG, PNG, PDF, or paste estimate text directly.'],
            ['02', 'Extract & Redact', 'Masks patient name, phone, and IDs before analysis.'],
            ['03', 'Completeness Score', '0–100 score showing Included, Missing & Unclear items.'],
            ['04', 'Ask & Share', 'Get Hindi/English questions & WhatsApp summary card.'],
          ].map(([n, t, d]) => `<div class="card"><span class="badge badge-pill">${n}</span><h3 class="mt-3" style="font-size:15px">${t}</h3><p class="kpi-sub mt-1">${d}</p></div>`).join('')}
        </div>
      </section>

      <section id="featuresSection" class="landing-section">
        <div class="row-between mb-4">
          <div>
            <h2 class="section-heading">Complete Healthcare Navigation Toolkit</h2>
            <p class="section-sub">Every feature connects directly to your uploaded Estimate Audit.</p>
          </div>
          <a href="#/auditor" class="btn btn-secondary btn-sm">Open Full Auditor →</a>
        </div>
        <div class="grid-3">
          ${features.map(([href, icon, title, desc]) => `
            <a href="${href}" class="card feature-card">
              <div class="feature-icon">${icon}</div>
              <h3 class="mt-3" style="font-size:15.5px">${title} →</h3>
              <p class="kpi-sub mt-1" style="line-height:1.5">${desc}</p>
            </a>`).join('')}
        </div>
      </section>

      <section class="landing-section">
        <div class="card" style="padding:24px">
          <h2 style="font-size:18px;font-weight:800">🛡️ Evidence & Data Transparency Grades</h2>
          <p class="kpi-sub mt-1">Every numerical figure clearly shows its source quality.</p>
          <div class="grid-3 mt-4">
            <div class="kpi">${badgeGrade('A')}<p class="kpi-sub mt-2">Official, verified source with identifiable reference code and date.</p></div>
            <div class="kpi">${badgeGrade('B')}<p class="kpi-sub mt-2">Published benchmark (CGHS / PM-JAY), not private hospital retail prices.</p></div>
            <div class="kpi">${badgeGrade('C', true)}<p class="kpi-sub mt-2">Demo assumption or illustrative planning multiplier — verify with hospital.</p></div>
          </div>
        </div>
      </section>`;
  }

  function renderAuditor() {
    return `<div class="container-narrow stack">
      ${pageHeader('🧾', 'Estimate Auditor', 'Upload a hospital estimate slip or paste its contents. We highlight included, missing, and unclear items before you sign.')}

      <div class="card">
        <div class="row-between mb-2">
          <span class="label" style="margin:0">✨ Load Synthetic Demo Estimate</span>
          <span class="badge badge-demo">DEMO DATA</span>
        </div>
        <div class="grid-3">
          ${D.SAMPLE_ESTIMATES.map((s) => `<button type="button" class="sample-btn" data-fill-sample="${s.id}"><strong>${s.title}</strong><small>${s.hospitalName}</small></button>`).join('')}
        </div>
      </div>

      <form id="auditForm" class="grid-12">
        <div class="col-7 stack">
          <div class="card">
            <h3 class="mb-3">1. Upload Estimate Slip (Optional)</h3>
            <div id="audDrop" class="dropzone">
              <input id="audFile" type="file" accept=".jpg,.jpeg,.png,.pdf,.txt" hidden />
              <div style="font-size:26px">📤</div>
              <strong id="audFileLabel">Drop JPG, PNG, PDF or click to browse</strong>
              <p class="kpi-sub mt-1">Note: For image/PDF OCR without backend, paste the estimate lines below.</p>
            </div>
          </div>
          <div class="card">
            <h3 class="mb-2">2. Estimate Text / Line Items</h3>
            <textarea id="audText" rows="9" class="textarea mono" placeholder="Room Charges (Semi-Private, 2 days): Rs. 12,000 - Included&#10;Doctor Consultation: Rs. 6,000 - Included&#10;Surgery Charges: Rs. 52,000 - Included&#10;Medicines: Extra at actuals"></textarea>
          </div>
        </div>

        <div class="col-5 stack">
          <div class="card stack-sm">
            <h3>3. Estimate Details</h3>
            <div><label class="label">Hospital Name</label><input id="audHosp" class="input" placeholder="e.g., Aarogya Care Multispeciality" /></div>
            <div><label class="label">Procedure / Treatment</label><input id="audProc" class="input" placeholder="e.g., Laparoscopic Surgery" /></div>
            <div><label class="label">Estimated Total (₹ INR)</label><input id="audAmt" type="number" min="0" class="input" placeholder="80000" /></div>
            <label class="check-card">
              <input id="audRedact" type="checkbox" ${state.privacy.redactBeforeAi ? 'checked' : ''} />
              <div><strong>🔒 Auto-redact sensitive info</strong><small>Masks name, phone, email & UHID/ABHA before processing.</small></div>
            </label>
            <div id="audError" class="alert alert-rose hidden"></div>
            <button type="submit" class="btn btn-primary btn-lg btn-full">Analyze Estimate →</button>
          </div>
          <div id="audPreviewBox" class="card hidden" style="background:var(--emerald-bg);border-color:#a7f3d0">
            <div class="label" style="color:#065f46">Live Redaction Preview</div>
            <pre id="audPreviewText" class="mono" style="white-space:pre-wrap;max-height:140px;overflow:auto;color:var(--navy)"></pre>
          </div>
        </div>
      </form>
    </div>`;
  }

  function renderResults() {
    const a = state.audit;
    if (!a) return `<div class="card" style="text-align:center;padding:48px"><h3>No Estimate Audit Yet</h3><p class="kpi-sub mt-2">Upload a slip or try a sample first.</p><a href="#/auditor" class="btn btn-primary mt-4">Open Estimate Auditor</a></div>`;
    const filtered = state.resultsTab === 'all' ? a.findings : a.findings.filter((f) => f.status === state.resultsTab);
    return `<div class="container stack">
      ${pageHeader('📊', 'Estimate Audit Results', `${E.escapeHtml(a.hospitalName)} • ${E.escapeHtml(a.procedureName)} • ${E.formatDate(a.createdAt)}`, badgeGrade(a.grade || 'C', true), `
        <button id="dlReportBtn" class="btn btn-secondary btn-sm" type="button">⬇ Download Report</button>
        <button onclick="window.print()" class="btn btn-secondary btn-sm" type="button">🖨 Print</button>
        <a href="#/family-summary" class="btn btn-primary btn-sm">📲 Family Card</a>`)}

      <div class="grid-12">
        <div class="card col-4" style="text-align:center">
          <div class="label">Document Completeness Score</div>
          ${renderGauge(a.completenessScore, 168, false)}
          <div class="alert alert-amber mt-4" style="text-align:left;font-size:11.5px"><strong>Important:</strong> ${a.scoreNote}</div>
        </div>
        <div class="card col-8 stack">
          <div class="grid-4">
            <div class="kpi"><div class="kpi-label">Estimate</div><div class="kpi-val" style="font-size:18px">${a.estimateAmount ? E.formatINR(a.estimateAmount) : 'Not listed'}</div></div>
            <div class="kpi" style="background:var(--emerald-bg);border-color:#a7f3d0"><div class="kpi-label" style="color:#065f46">Included</div><div class="kpi-val" style="color:#065f46">${a.counts.included}</div></div>
            <div class="kpi" style="background:var(--amber-bg);border-color:var(--amber-border)"><div class="kpi-label" style="color:var(--amber)">Unclear</div><div class="kpi-val" style="color:var(--amber)">${a.counts.unclear}</div></div>
            <div class="kpi" style="background:var(--rose-bg);border-color:var(--rose-border)"><div class="kpi-label" style="color:var(--rose)">Missing</div><div class="kpi-val" style="color:var(--rose)">${a.counts.missing}</div></div>
          </div>
          <div class="grid-2" style="align-items:center">
            ${renderDonutSVG(a.counts)}
            <div class="stack-sm">
              <strong style="font-size:13px">Next Steps</strong>
              <a href="#/xray" class="btn btn-secondary btn-full" style="justify-content:space-between"><span>🩺 Open Hidden Bill X-Ray</span><span>→</span></a>
              <a href="#/compare-bill" class="btn btn-secondary btn-full" style="justify-content:space-between"><span>📑 Compare Final Bill</span><span>→</span></a>
              <span class="kpi-sub">Engine: <strong>${a.sourceMode}</strong></span>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="row-between mb-4">
          <h3>Category-Wise Findings</h3>
          <div class="tabs no-print">
            ${[['all', `All (${a.counts.total})`], ['included', `Included (${a.counts.included})`], ['unclear', `Needs clarification (${a.counts.unclear})`], ['missing', `Missing (${a.counts.missing})`]].map(([id, lbl]) => `
              <button type="button" class="tab-btn ${state.resultsTab === id ? 'active' : ''}" data-rtab="${id}">${lbl}</button>`).join('')}
          </div>
        </div>
        <div class="grid-2">
          ${filtered.map((f) => {
            const bCls = f.status === 'included' ? 'badge-included' : f.status === 'missing' ? 'badge-missing' : 'badge-unclear';
            const lbl = f.status === 'included' ? 'Included' : f.status === 'missing' ? 'Missing' : 'Needs clarification';
            return `<div class="kpi">
              <div class="row-between" style="align-items:flex-start">
                <div><strong>${f.label}</strong><div class="kpi-sub">${f.labelHi}</div></div>
                <span class="badge ${bCls}">${lbl}</span>
              </div>
              <p class="kpi-sub mt-2" style="line-height:1.5">${E.escapeHtml(f.reason)}</p>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <h3 class="mb-3">❓ Questions to Ask Before Signing</h3>
        <div class="stack-sm">
          ${a.questions.map((q, i) => `
            <div class="kpi">
              <div class="row-between"><strong style="font-size:12px;color:var(--teal-dark)">Q${i + 1}. ${q.category}</strong><span class="badge badge-demo">${q.status}</span></div>
              <div class="mt-1" style="font-weight:600">${q.en}</div>
              <div class="kpi-sub mt-1">${q.hi}</div>
            </div>`).join('')}
        </div>
      </div>

      ${renderRoomSliderCard(a.estimateAmount || 80000)}
    </div>`;
  }

  function renderXRay() {
    const a = state.audit;
    const items = a.xrayItems || [];
    const minT = items.reduce((s, i) => s + i.minAmount, 0);
    const maxT = items.reduce((s, i) => s + i.maxAmount, 0);
    const barData = items.map((i) => ({ label: i.label.split(' ')[0], Low: i.minAmount, High: i.maxAmount }));
    return `<div class="container stack">
      ${pageHeader('🩺', 'Hidden Bill X-Ray', 'Possible additional expenses not confirmed in the estimate. All values are indicative planning ranges — never confirmed hospital charges.', badgeGrade('C', true), `<a href="#/family-summary" class="btn btn-primary btn-sm">📲 Share with Family</a>`)}
      <div class="alert alert-amber"><strong>Important Transparency Note:</strong> These indicative ranges are demo planning buffers for items marked <em>Missing</em> or <em>Needs clarification</em>. They do NOT represent confirmed hospital bills.</div>
      <div class="grid-3">
        <div class="card"><div class="kpi-label">Original Estimate</div><div class="kpi-val">${E.formatINR(a.estimateAmount || 80000)}</div><div class="kpi-sub">${E.escapeHtml(a.procedureName)}</div></div>
        <div class="card" style="border-color:var(--amber-border)"><div class="kpi-label" style="color:var(--amber)">Indicative Extra Range</div><div class="kpi-val" style="color:var(--amber)">${E.formatINR(minT)} – ${E.formatINR(maxT)}</div><div class="kpi-sub">Grade C planning buffer</div></div>
        <div class="card" style="background:var(--teal-light);border-color:#99d2cf"><div class="kpi-label" style="color:var(--teal-dark)">Combined Ceiling</div><div class="kpi-val" style="color:var(--teal-dark)">${E.formatINR((a.estimateAmount || 80000) + maxT)}</div><div class="kpi-sub">Upper indicative planning amount</div></div>
      </div>
      <div class="card">
        <div class="row-between mb-3"><h3>Indicative Ranges by Category</h3>${badgeGrade('C', true)}</div>
        ${renderBarChartSVG(barData, [{ key: 'Low', name: 'Low (₹)', color: '#10b981' }, { key: 'High', name: 'High (₹)', color: '#0d6e6e' }])}
      </div>
      <div class="card card-flush"><div class="table-wrap"><table>
        <thead><tr><th>Category</th><th>Status</th><th>Indicative Range</th><th>Confidence</th><th>Evidence</th></tr></thead>
        <tbody>${items.map((i) => `
          <tr>
            <td><strong>${i.label}</strong><div class="kpi-sub">${i.note}</div></td>
            <td><span class="badge badge-demo">${i.status}</span></td>
            <td><strong>${E.formatINR(i.minAmount)} – ${E.formatINR(i.maxAmount)}</strong></td>
            <td><span class="badge ${i.confidence === 'High' ? 'badge-included' : i.confidence === 'Medium' ? 'badge-unclear' : 'badge-demo'}">${i.confidence}</span></td>
            <td>${badgeGrade('C', true)}</td>
          </tr>`).join('')}</tbody>
      </table></div></div>
      ${renderRoomSliderCard(a.estimateAmount || 80000)}
    </div>`;
  }

  function renderAssistant() {
    const prompts = [
      'Mere ghutne mein 2 hafte se dard aur sujan hai',
      'Pet mein dard aur acidity ho rahi hai',
      'Seene mein dard aur saans lene mein takleef',
      'Bacche ko 2 din se bukhar aur khansi hai',
    ];
    const r = state.triageResult;
    return `<div class="container-narrow stack">
      ${pageHeader('💬', 'Hindi / Hinglish Healthcare Assistant', 'Describe symptoms in simple Hindi, Hinglish, or English to identify a relevant specialty and urgent warning signs.')}
      <div class="alert alert-rose"><strong>Medical Safety Boundary:</strong> This assistant does <strong>NOT</strong> diagnose diseases, prescribe medicines, or replace a doctor. For emergencies in India, call <strong>108 / 112</strong> immediately.</div>
      <div class="card">
        <label class="label">Describe Symptoms</label>
        <textarea id="triageInput" rows="4" class="textarea" placeholder="Example: Mere pita ji ke pet mein dard hai...">${E.escapeHtml(state.triageQuery)}</textarea>
        <div class="row mt-3">${prompts.map((p) => `<button type="button" class="chip" data-tprompt="${E.escapeHtml(p)}">${p}</button>`).join('')}</div>
        <button id="triageBtn" type="button" class="btn btn-primary mt-4">Find Relevant Specialty →</button>
      </div>
      ${r ? `
        ${r.isEmergency ? `<div class="alert alert-rose-strong">
          <h3 style="font-size:17px">⚠️ Emergency Warning Signs Detected — Seek Immediate Care</h3>
          <p class="mt-2">Matched urgent signs: <strong>${E.escapeHtml(r.redFlags.join(', '))}</strong>. Do not wait for an online consultation. Visit the nearest Emergency Room immediately.</p>
          <div class="mt-3"><span class="badge" style="background:#e11d48;color:#fff;padding:7px 14px;font-size:13px">📞 Call Ambulance: 108 / 112</span></div>
        </div>` : ''}
        <div class="card stack-sm">
          <div class="row" style="align-items:center">
            <div class="page-icon">🩺</div>
            <div><span class="label" style="color:var(--teal);margin:0">Suggested Specialty</span><h2 style="font-size:20px">${r.primarySpecialty}</h2><div class="kpi-sub">${r.primarySpecialtyHi}</div></div>
          </div>
          <div class="kpi"><span class="kpi-label">Why this specialty may be relevant</span><p class="mt-1">${r.reason}</p></div>
          ${r.secondary.length ? `<div><span class="label">Alternative Departments</span><div class="row">${r.secondary.map((s) => `<span class="badge badge-pill">${s}</span>`).join('')}</div></div>` : ''}
          <div><span class="label">Helpful Questions to Ask the Doctor</span>
            <div class="stack-sm" style="gap:8px">${r.questions.map((q, i) => `<div class="kpi" style="padding:10px 12px"><strong>${i + 1}.</strong> ${q}</div>`).join('')}</div>
          </div>
          <p class="kpi-sub">${r.disclaimer}</p>
        </div>` : ''}
    </div>`;
  }

  function renderHospitals() {
    const ranked = E.rankHospitals(state.hospitals, state.hospFilters);
    const barData = ranked.map((h) => ({ label: h.name.replace(' (DEMO)', '').split(' ')[0], cost: h.indicativeCost }));
    return `<div class="container stack">
      ${pageHeader('🏥', 'Why This Hospital? Scorecard', 'Compare hospitals by budget, distance, and facilities with transparent ranking explanations.', `<span class="badge badge-demo">DEMO HOSPITALS</span>`)}
      <div class="alert alert-amber"><strong>Transparency Notice:</strong> All listed hospitals are <strong>DEMO / unverified</strong> illustrative records. No invented star ratings or fake verified badges are used.</div>
      <div class="card grid-3">
        <div>
          <label class="label">Target Budget: <span style="color:var(--teal-dark)">${E.formatINR(state.hospFilters.maxBudget)}</span></label>
          <input id="hfBudget" type="range" min="40000" max="180000" step="5000" value="${state.hospFilters.maxBudget}" class="tier-slider" />
          <div class="row-between kpi-sub"><span>₹40k</span><span>₹1.8L</span></div>
        </div>
        <div>
          <label class="label">Max Distance: <span style="color:var(--teal-dark)">${state.hospFilters.maxDistance} km</span></label>
          <input id="hfDist" type="range" min="2" max="25" step="1" value="${state.hospFilters.maxDistance}" class="tier-slider" />
          <div class="row-between kpi-sub"><span>2 km</span><span>25 km</span></div>
        </div>
        <div>
          <label class="label">Preferred Facilities</label>
          <div class="row" style="gap:6px">${D.ALL_FACILITIES.map((f) => `<button type="button" class="chip ${state.hospFilters.facilities.includes(f) ? 'active' : ''}" data-hfac="${f}">${f}</button>`).join('')}</div>
        </div>
      </div>
      <div class="card">
        <div class="row-between mb-3"><h3>Indicative Cost Comparison (DEMO)</h3>${badgeGrade('C', true)}</div>
        ${renderBarChartSVG(barData, [{ key: 'cost', name: 'Indicative Cost', color: '#0d6e6e' }])}
      </div>
      <div class="grid-2">
        ${ranked.map((h, i) => `
          <div class="card stack-sm">
            <div class="row-between" style="align-items:flex-start">
              <div><div class="row" style="gap:6px"><span class="badge badge-pill">#${i + 1}</span><h3>${E.escapeHtml(h.name)}</h3></div><p class="kpi-sub mt-1">📍 ${E.escapeHtml(h.location)} • ${h.distanceKm} km</p></div>
              <div style="text-align:right"><div class="kpi-label">Fit</div><div style="font-size:24px;font-weight:800;color:var(--teal-dark)">${h.score}</div></div>
            </div>
            <div class="kpi row-between">
              <div><span class="kpi-label">Indicative Cost</span><div style="font-size:18px;font-weight:800">${E.formatINR(h.indicativeCost)}</div></div>
              <div style="text-align:right"><span class="badge badge-demo">${h.status}</span><div class="mt-1">${badgeGrade(h.grade, true)}</div></div>
            </div>
            <div class="row" style="gap:6px">${h.facilities.map((f) => `<span class="badge ${state.hospFilters.facilities.includes(f) ? 'badge-included' : 'badge-demo'}">${f}</span>`).join('')}</div>
            <div style="border-top:1px solid var(--border);padding-top:10px">
              <div class="label" style="color:var(--teal-dark)">Ranking Explanation</div>
              ${h.reasons.map((r) => `<div class="kpi-sub">• ${r}</div>`).join('')}
            </div>
          </div>`).join('')}
      </div>
    </div>`;
  }

  function renderSplit() {
    const res = E.calcSplitBudget(state.split);
    const barData = [{ label: 'Single Hospital', total: res.single }, { label: 'Split Plan', total: res.split }];
    return `<div class="container-narrow stack">
      ${pageHeader('⚖️', 'Split-Budget Calculator', 'Compare all services at one hospital vs procedure at one hospital and non-urgent diagnostics elsewhere.', badgeGrade('C', true))}
      <div class="alert alert-rose"><strong>Safety First:</strong> ${res.safety}</div>
      <div class="grid-12">
        <div class="card col-5 stack-sm">
          <h3>Adjust Indicative Inputs</h3>
          <div><label class="label">Procedure Estimate (₹)</label><input id="spProc" type="number" class="input" value="${state.split.proc}"/></div>
          <div><label class="label">In-Hospital Diagnostics (₹)</label><input id="spHDiag" type="number" class="input" value="${state.split.hDiag}"/></div>
          <div><label class="label">External Lab Quote (₹)</label><input id="spEDiag" type="number" class="input" value="${state.split.eDiag}"/></div>
          <div><label class="label">Extra Round-Trip Travel (km)</label><input id="spKm" type="number" class="input" value="${state.split.km}"/><p class="kpi-sub mt-1">Demo travel allowance: ₹18/km (${E.formatINR(res.travel)})</p></div>
        </div>
        <div class="col-7 stack">
          <div class="grid-3">
            <div class="card"><div class="kpi-label">All-in-One</div><div class="kpi-val" style="font-size:19px">${E.formatINR(res.single)}</div></div>
            <div class="card"><div class="kpi-label">Split Plan</div><div class="kpi-val" style="font-size:19px;color:var(--teal-dark)">${E.formatINR(res.split)}</div></div>
            <div class="card" style="background:var(--emerald-bg);border-color:#a7f3d0"><div class="kpi-label" style="color:#065f46">${res.savings >= 0 ? 'Indicative Savings' : 'Extra Cost'}</div><div class="kpi-val" style="font-size:19px;color:#065f46">${E.formatINR(Math.abs(res.savings))}</div><div class="kpi-sub">${res.pct}% diff</div></div>
          </div>
          <div class="card">
            <div class="row-between mb-3"><h3>Side-by-Side Comparison</h3>${badgeGrade('C', true)}</div>
            ${renderBarChartSVG(barData, [{ key: 'total', name: 'Total (₹)', color: '#0d6e6e' }])}
            <p class="kpi-sub mt-2">Confirm with your doctor whether external diagnostic reports are accepted before booking.</p>
          </div>
        </div>
      </div>
    </div>`;
  }

  function renderBillCompare() {
    const res = E.compareBills(state.billRows);
    const barData = res.items.map((r) => ({ label: r.category.split(' ')[0], Est: r.estimated, Final: r.final }));
    return `<div class="container stack">
      ${pageHeader('📑', 'Estimate vs Final Bill', 'Compare original estimate and final bill category-wise. Differences are explained neutrally without assuming overcharging.')}
      <div class="grid-4">
        <div class="card"><div class="kpi-label">Original Estimate</div><div class="kpi-val">${E.formatINR(res.totalEst)}</div></div>
        <div class="card"><div class="kpi-label">Final Bill</div><div class="kpi-val">${E.formatINR(res.totalFin)}</div></div>
        <div class="card" style="background:var(--amber-bg);border-color:var(--amber-border)"><div class="kpi-label" style="color:var(--amber)">Difference</div><div class="kpi-val" style="color:var(--amber)">${res.totalDiff >= 0 ? '+' : ''}${E.formatINR(res.totalDiff)}</div><div class="kpi-sub">${res.pct}% vs estimate</div></div>
        <div class="card"><div class="kpi-label">Newly Added Lines</div><div class="kpi-val" style="color:var(--teal-dark)">${res.newCount}</div></div>
      </div>
      <div class="card">
        <h3 class="mb-3">Category-Wise Comparison</h3>
        ${renderBarChartSVG(barData, [{ key: 'Est', name: 'Estimate', color: '#10b981' }, { key: 'Final', name: 'Final Bill', color: '#0d6e6e' }])}
      </div>
      <div class="card card-flush">
        <div class="row-between" style="padding:14px 18px;border-bottom:1px solid var(--border)">
          <h3>Edit Line Items</h3>
          <div class="row"><input id="newBillCat" class="input" style="width:200px;padding:7px 10px" placeholder="Add category (e.g., ICU)"/><button id="addBillRowBtn" type="button" class="btn btn-primary btn-sm">+ Add</button></div>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Category</th><th>Estimate (₹)</th><th>Final Bill (₹)</th><th>Diff</th><th>Neutral Explanation</th><th></th></tr></thead>
          <tbody>${res.items.map((r) => `
            <tr>
              <td><strong>${E.escapeHtml(r.category)}</strong> ${r.isNew ? '<span class="badge badge-unclear">NEW</span>' : ''} ${r.unclear ? '<span class="badge badge-info">WAS UNCLEAR</span>' : ''}</td>
              <td><input type="number" class="input" style="width:110px;padding:6px 8px" data-bedit="${r.id}" data-bfield="estimated" value="${r.estimated}"/></td>
              <td><input type="number" class="input" style="width:110px;padding:6px 8px" data-bedit="${r.id}" data-bfield="final" value="${r.final}"/></td>
              <td style="font-weight:700;color:${r.diff > 0 ? '#b45309' : '#047857'}">${r.diff >= 0 ? '+' : ''}${E.formatINR(r.diff)}</td>
              <td class="kpi-sub" style="max-width:260px">${r.explanation}</td>
              <td><button type="button" class="btn btn-danger-soft btn-sm" data-bdel="${r.id}">🗑</button></td>
            </tr>`).join('')}</tbody>
        </table></div>
      </div>
      <div class="alert"><strong>Neutral Review Note:</strong> Differences often come from actual stay duration, clinical changes, room upgrades, or unpriced consumables. Reviewing itemized receipts helps families ask calmly without assuming overcharging.</div>
    </div>`;
  }

  function buildFamilyText() {
    const a = state.audit;
    const missing = a.findings.filter((f) => f.status !== 'included').map((f) => `• ${f.label} (${f.status === 'missing' ? 'Missing' : 'Unclear'})`).join('\n');
    const xMin = a.xrayItems.reduce((s, i) => s + i.minAmount, 0);
    const xMax = a.xrayItems.reduce((s, i) => s + i.maxAmount, 0);
    const qs = a.questions.slice(0, 5).map((q, i) =>
      state.familyLang === 'hi' ? `${i + 1}. ${q.hi}` :
      state.familyLang === 'en' ? `${i + 1}. ${q.en}` : `${i + 1}. ${q.en}\n   (${q.hi})`
    ).join('\n');
    return [
      `🏥 *SwasthyaSetu — Family Estimate Summary*`,
      `Hospital: ${a.hospitalName}`,
      `Procedure: ${a.procedureName}`,
      `Estimate Amount: ${E.formatINR(a.estimateAmount || 0)}`,
      `Completeness Score: *${a.completenessScore}/100* (Document completeness only)`,
      ``,
      `⚠️ *Missing / Unclear Items:*`,
      missing || '• None flagged.',
      ``,
      `📊 *Indicative Additional Range (Grade C):* ${E.formatINR(xMin)} – ${E.formatINR(xMax)}`,
      `(Indicative planning range — NOT confirmed hospital charges)`,
      ``,
      `❓ *Questions to Ask Before Signing:*`,
      qs,
      ``,
      `_Generated with SwasthyaSetu — Independent AI Healthcare Navigator._`,
    ].join('\n');
  }

  function renderFamily() {
    const a = state.audit;
    const text = buildFamilyText();
    return `<div class="container-narrow stack">
      ${pageHeader('📲', 'Family WhatsApp Summary Card', 'Share a clean Hindi/English summary with your family before signing or paying an advance.', '', `
        <div class="tabs">
          ${[['bilingual', 'EN + HI'], ['en', 'English'], ['hi', 'हिन्दी']].map(([id, l]) => `<button type="button" class="tab-btn ${state.familyLang === id ? 'active' : ''}" data-flang="${id}">${l}</button>`).join('')}
        </div>`)}
      <div class="grid-12">
        <div class="col-7">
          <div class="wa-card">
            <div class="row-between pb-2 mb-3" style="border-bottom:1px solid #d1fae5">
              <div><div class="label" style="color:var(--teal);margin:0">SwasthyaSetu Family Card</div><h3>${E.escapeHtml(a.hospitalName)}</h3><div class="kpi-sub">${E.escapeHtml(a.procedureName)}</div></div>
              <div style="background:var(--teal);color:#fff;padding:8px 16px;border-radius:14px;text-align:center"><div style="font-size:10px;opacity:.85">SCORE</div><strong style="font-size:22px">${a.completenessScore}</strong></div>
            </div>
            <div class="grid-2 mb-3">
              <div class="kpi" style="background:#fff"><div class="kpi-label">Estimate</div><div style="font-size:18px;font-weight:800">${E.formatINR(a.estimateAmount || 0)}</div></div>
              <div class="kpi" style="background:var(--amber-bg);border-color:var(--amber-border)"><div class="kpi-label" style="color:var(--amber)">Missing / Unclear</div><div style="font-size:18px;font-weight:800;color:var(--amber)">${a.counts.missing + a.counts.unclear} items</div></div>
            </div>
            <pre class="wa-pre">${E.escapeHtml(text)}</pre>
          </div>
        </div>
        <div class="col-5 stack">
          <div class="card stack-sm">
            <h3>Share & Export</h3>
            <button id="waShareBtn" type="button" class="btn btn-emerald btn-lg btn-full">💬 Share on WhatsApp</button>
            <button id="copyCardBtn" type="button" class="btn btn-secondary btn-lg btn-full">📋 Copy Summary Text</button>
            <button id="dlCardBtn" type="button" class="btn btn-secondary btn-lg btn-full">⬇ Download .TXT Summary</button>
          </div>
          <div class="card kpi-sub"><strong>Privacy Check:</strong> Patient name, phone, and UHID are never added to this shareable card.</div>
        </div>
      </div>
    </div>`;
  }

  function renderPrivacy() {
    const masked = E.maskSensitiveText(state.privacySample, state.privacy);
    return `<div class="container-narrow stack">
      ${pageHeader('🔒', 'Privacy Center', 'Control sensitive info redaction before processing, test live masking, and delete stored documents anytime.')}
      <div class="card">
        <h3 class="mb-3">Redaction Controls</h3>
        <div class="grid-3">
          ${[
            ['maskName', 'Mask Patient Names', 'Redacts names prefixed with Name, Mr., Mrs.'],
            ['maskPhone', 'Mask Phone Numbers', 'Redacts 10-digit Indian & +91 mobile numbers.'],
            ['maskEmail', 'Mask Email Addresses', 'Removes email IDs before external AI.'],
            ['maskIds', 'Mask UHID / ABHA / IDs', 'Redacts 12-digit IDs, MRN, IPD & UHID.'],
            ['redactBeforeAi', 'Auto-Redact in Auditor', 'Enabled by default on every audit.'],
          ].map(([k, l, d]) => `<label class="check-card"><input type="checkbox" data-priv="${k}" ${state.privacy[k] ? 'checked' : ''}/><div><strong>${l}</strong><small>${d}</small></div></label>`).join('')}
        </div>
      </div>
      <div class="card">
        <h3 class="mb-3">Live Masking Preview</h3>
        <div class="grid-2">
          <div><label class="label">Input Text</label><textarea id="privInput" rows="7" class="textarea mono">${E.escapeHtml(state.privacySample)}</textarea></div>
          <div><label class="label">Redacted Safe Output</label><pre id="privOutput" class="textarea mono" style="height:158px;overflow:auto;background:var(--emerald-bg);border-color:#a7f3d0">${E.escapeHtml(masked)}</pre></div>
        </div>
      </div>
      <div class="card card-flush">
        <div class="row-between" style="padding:14px 18px;border-bottom:1px solid var(--border)">
          <div><h3>Stored Document Metadata (${state.docs.length})</h3><p class="kpi-sub">Never exposed publicly — stored only in your browser.</p></div>
          ${state.docs.length ? `<button id="delAllDocsBtn" type="button" class="btn btn-danger-soft btn-sm">🗑 Delete All</button>` : ''}
        </div>
        ${state.docs.length ? state.docs.map((d) => `
          <div class="row-between" style="padding:12px 18px;border-bottom:1px solid var(--border)">
            <div><strong>${E.escapeHtml(d.name)}</strong><div class="kpi-sub">${E.escapeHtml(d.hospital)} • ${d.size} • ${E.formatDate(d.uploadedAt)} • ${d.redacted ? 'Redacted' : 'Unredacted'}</div></div>
            <button type="button" class="btn btn-danger-soft btn-sm" data-deldoc="${d.id}">Delete</button>
          </div>`).join('') : `<p class="kpi-sub" style="padding:24px;text-align:center">No documents stored.</p>`}
      </div>
    </div>`;
  }

  function renderAdmin() {
    if (!state.adminAuth) {
      return `<div style="max-width:420px;margin:40px auto">
        <div class="card-elevated stack-sm">
          <div class="page-icon">🛡️</div>
          <h2>Hospital Admin Portal</h2>
          <p class="kpi-sub">Preview gate for managing hospital tariffs, evidence grades, and outlier rate flags. (Real RBAC runs on FastAPI JWT in production.)</p>
          <div><label class="label">Role</label><select id="admRole" class="select"><option value="admin">Admin (Read/Write)</option><option value="reviewer">Reviewer (Read/Flag)</option></select></div>
          <div><label class="label">Demo Passphrase (4+ chars)</label><input id="admPass" type="password" class="input" placeholder="e.g., demo1234"/></div>
          <div id="admErr" class="kpi-sub hidden" style="color:var(--rose);font-weight:700"></div>
          <button id="admLoginBtn" type="button" class="btn btn-primary btn-lg btn-full">Unlock Admin Dashboard</button>
        </div>
      </div>`;
    }

    const getOutlier = (h) => {
      if (!h.history || h.history.length < 2) return null;
      const prev = h.history[h.history.length - 2].amount;
      const curr = h.history[h.history.length - 1].amount;
      const pct = ((curr - prev) / prev) * 100;
      return Math.abs(pct) >= 20 ? pct.toFixed(1) : null;
    };

    return `<div class="container stack">
      ${pageHeader('⚙️', 'Hospital Admin Dashboard', `Signed in as demo role: ${state.adminRole.toUpperCase()}. Changes persist locally in this browser.`, '', `
        <button id="admResetBtn" class="btn btn-secondary btn-sm" type="button">↺ Reset Demo Data</button>
        <button id="admLogoutBtn" class="btn btn-danger-soft btn-sm" type="button">Lock Portal</button>`)}

      ${state.adminRole === 'admin' ? `<form id="admAddForm" class="card">
        <h3 class="mb-3">+ Add Hospital / Tariff Record</h3>
        <div class="grid-4">
          <div style="grid-column:span 2"><label class="label">Hospital Name</label><input id="newHName" required class="input" placeholder="e.g., CareWell Centre (DEMO)"/></div>
          <div><label class="label">Location</label><input id="newHLoc" required class="input" placeholder="e.g., HSR Layout"/></div>
          <div><label class="label">Indicative Cost (₹)</label><input id="newHCost" type="number" class="input" value="75000"/></div>
          <div><label class="label">Distance (km)</label><input id="newHDist" type="number" step="0.1" class="input" value="5"/></div>
          <div><label class="label">Status</label><select id="newHStatus" class="select"><option value="demo">demo</option><option value="unverified">unverified</option><option value="verified">verified</option></select></div>
          <div><label class="label">Evidence Grade</label><select id="newHGrade" class="select"><option value="C">Grade C</option><option value="B">Grade B</option><option value="A">Grade A</option></select></div>
          <div style="display:flex;align-items:flex-end"><button type="submit" class="btn btn-primary btn-full">Add Record</button></div>
        </div>
      </form>` : ''}

      <div class="card card-flush">
        <div class="row-between" style="padding:14px 18px;border-bottom:1px solid var(--border)"><h3>Managed Hospitals & Outlier Flags</h3><span class="kpi-sub">${state.hospitals.length} records</span></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Hospital</th><th>Indicative Cost</th><th>Status</th><th>Evidence</th><th>Outlier Check</th><th>Updated</th></tr></thead>
          <tbody>${state.hospitals.map((h) => {
            const out = getOutlier(h);
            return `<tr>
              <td><strong>${E.escapeHtml(h.name)}</strong><div class="kpi-sub">${E.escapeHtml(h.location)} • ${E.escapeHtml(h.source)}</div></td>
              <td><strong>${E.formatINR(h.indicativeCost)}</strong></td>
              <td><select class="select" style="width:120px;padding:5px 8px;font-size:12px" data-hstatus="${h.id}" ${state.adminRole !== 'admin' ? 'disabled' : ''}>
                <option value="demo" ${h.status === 'demo' ? 'selected' : ''}>demo</option>
                <option value="unverified" ${h.status === 'unverified' ? 'selected' : ''}>unverified</option>
                <option value="verified" ${h.status === 'verified' ? 'selected' : ''}>verified</option>
              </select></td>
              <td>${badgeGrade(h.grade)}</td>
              <td>${out ? `<span class="badge badge-unclear">⚠ ${out}% change</span>` : `<span style="font-size:12px;color:#047857;font-weight:600">Normal band</span>`}</td>
              <td class="kpi-sub">${E.formatDate(h.lastUpdated)}</td>
            </tr>`;
          }).join('')}</tbody>
        </table></div>
      </div>

      <div class="card card-flush">
        <div style="padding:14px 18px;border-bottom:1px solid var(--border)"><h3>Reference Scheme Datasets (CGHS / PM-JAY Illustrative)</h3></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Scheme</th><th>Procedure</th><th>Reference Amt</th><th>Date</th><th>Grade</th></tr></thead>
          <tbody>${D.REFERENCE_RATES.map((r) => `
            <tr>
              <td><strong>${r.scheme}</strong></td>
              <td>${r.procedure}<div class="kpi-sub">${r.note}</div></td>
              <td><strong>${E.formatINR(r.amount)}</strong></td>
              <td class="kpi-sub">${E.formatDate(r.date)}</td>
              <td>${badgeGrade(r.grade)}</td>
            </tr>`).join('')}</tbody>
        </table></div>
      </div>
    </div>`;
  }

  /* ---------------- EVENT BINDERS ---------------- */
  function bindPageEvents(route) {
    bindRoomSlider();

    if (route === '#/') {
      const drop = document.getElementById('heroDrop');
      const input = document.getElementById('heroFileInput');
      const lbl = document.getElementById('heroFileLabel');
      drop.addEventListener('click', () => input.click());
      drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag'); });
      drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
      drop.addEventListener('drop', (e) => {
        e.preventDefault(); drop.classList.remove('drag');
        if (e.dataTransfer.files[0]) { state.uploadedFile = e.dataTransfer.files[0]; lbl.textContent = state.uploadedFile.name; drop.classList.add('has-file'); }
      });
      input.addEventListener('change', () => {
        if (input.files[0]) { state.uploadedFile = input.files[0]; lbl.textContent = state.uploadedFile.name; drop.classList.add('has-file'); }
      });
      document.getElementById('heroAnalyzeBtn').addEventListener('click', async () => {
        const s = D.SAMPLE_ESTIMATES[0];
        let text = s.text;
        let fileName = 'DEMO_Sample_80k_Estimate.txt';
        if (state.uploadedFile) {
          fileName = state.uploadedFile.name;
          if (state.uploadedFile.type === 'text/plain') text = await state.uploadedFile.text();
        }
        const audit = E.runAudit({
          text, hospitalName: state.uploadedFile ? 'Uploaded Estimate Hospital' : s.hospitalName,
          procedureName: state.uploadedFile ? 'Uploaded Treatment' : s.procedureName,
          amount: state.uploadedFile ? 0 : s.amount, fileName, redactPii: state.privacy.redactBeforeAi, privacyPrefs: state.privacy,
        });
        saveAuditAndGo(audit, { name: fileName, size: state.uploadedFile ? `${(state.uploadedFile.size / 1024).toFixed(1)} KB` : 'Sample' });
      });
      document.querySelectorAll('[data-quick-sample]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = D.SAMPLE_ESTIMATES.find((x) => x.id === btn.dataset.quickSample);
          const audit = E.runAudit({ ...s, fileName: `${s.id}.txt`, redactPii: state.privacy.redactBeforeAi, privacyPrefs: state.privacy });
          saveAuditAndGo(audit, { name: s.title, size: 'Demo Sample' });
        });
      });
    }

    if (route === '#/auditor') {
      const drop = document.getElementById('audDrop');
      const fileInp = document.getElementById('audFile');
      const fileLbl = document.getElementById('audFileLabel');
      const txtEl = document.getElementById('audText');
      const redactEl = document.getElementById('audRedact');
      const prevBox = document.getElementById('audPreviewBox');
      const prevTxt = document.getElementById('audPreviewText');

      const updatePrev = () => {
        const v = txtEl.value;
        const m = E.maskSensitiveText(v, state.privacy);
        if (redactEl.checked && v && m !== v) {
          prevBox.classList.remove('hidden');
          prevTxt.textContent = m;
        } else prevBox.classList.add('hidden');
      };

      drop.addEventListener('click', () => fileInp.click());
      fileInp.addEventListener('change', async () => {
        const f = fileInp.files[0];
        if (!f) return;
        state.uploadedFile = f;
        fileLbl.textContent = `${f.name} (${(f.size / 1024).toFixed(1)} KB)`;
        drop.classList.add('has-file');
        if (f.type === 'text/plain') { txtEl.value = await f.text(); updatePrev(); }
      });

      txtEl.addEventListener('input', updatePrev);
      redactEl.addEventListener('change', updatePrev);

      document.querySelectorAll('[data-fill-sample]').forEach((b) => {
        b.addEventListener('click', () => {
          const s = D.SAMPLE_ESTIMATES.find((x) => x.id === b.dataset.fillSample);
          document.getElementById('audHosp').value = s.hospitalName;
          document.getElementById('audProc').value = s.procedureName;
          document.getElementById('audAmt').value = s.amount;
          txtEl.value = s.text;
          state.uploadedFile = null;
          fileLbl.textContent = 'Drop JPG, PNG, PDF or click to browse';
          drop.classList.remove('has-file');
          updatePrev();
        });
      });

      document.getElementById('auditForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const err = document.getElementById('audError');
        const txt = txtEl.value.trim();
        if (!txt && !state.uploadedFile) {
          err.textContent = 'Please upload an estimate slip or paste the estimate text.';
          err.classList.remove('hidden');
          return;
        }
        err.classList.add('hidden');
        const hName = document.getElementById('audHosp').value.trim() || 'Unspecified Hospital';
        const pName = document.getElementById('audProc').value.trim() || 'Treatment Estimate';
        const amt = Number(document.getElementById('audAmt').value) || 0;
        const effective = txt || `Hospital: ${hName}\nProcedure: ${pName}\nEstimated Total: Rs. ${amt || 80000}`;
        const audit = E.runAudit({
          text: effective, hospitalName: hName, procedureName: pName, amount: amt,
          fileName: state.uploadedFile ? state.uploadedFile.name : 'Pasted Text',
          redactPii: redactEl.checked, privacyPrefs: state.privacy,
        });
        saveAuditAndGo(audit, {
          name: state.uploadedFile ? state.uploadedFile.name : `${pName}_Paste.txt`,
          size: state.uploadedFile ? `${(state.uploadedFile.size / 1024).toFixed(1)} KB` : `${effective.length} chars`,
        });
      });
    }

    if (route === '#/results') {
      document.querySelectorAll('[data-rtab]').forEach((b) => {
        b.addEventListener('click', () => { state.resultsTab = b.dataset.rtab; renderRoute(); });
      });
      const dl = document.getElementById('dlReportBtn');
      if (dl) dl.addEventListener('click', () => {
        const a = state.audit;
        const lines = [
          'SWASTHYASETU — HOSPITAL ESTIMATE COMPLETENESS REPORT',
          `Hospital: ${a.hospitalName}`, `Procedure: ${a.procedureName}`,
          `Estimated Amount: ${E.formatINR(a.estimateAmount)}`,
          `Completeness Score: ${a.completenessScore}/100`, '',
          'NOTE: ' + a.scoreNote, '',
          'FINDINGS:', ...a.findings.map((f) => `- [${f.status.toUpperCase()}] ${f.label}: ${f.reason}`), '',
          'QUESTIONS (EN / HI):', ...a.questions.flatMap((q, i) => [`${i + 1}. ${q.en}`, `   Hindi: ${q.hi}`]),
        ];
        E.downloadFile(`SwasthyaSetu_Audit_${a.id}.txt`, lines.join('\n'));
        showToast('Audit report downloaded.');
      });
    }

    if (route === '#/assistant') {
      const inp = document.getElementById('triageInput');
      const run = (q) => {
        if (!q.trim()) return;
        state.triageQuery = q;
        state.triageResult = E.runTriage(q);
        renderRoute();
      };
      document.getElementById('triageBtn').addEventListener('click', () => run(inp.value));
      document.querySelectorAll('[data-tprompt]').forEach((b) => b.addEventListener('click', () => run(b.dataset.tprompt)));
    }

    if (route === '#/hospitals') {
      document.getElementById('hfBudget').addEventListener('input', (e) => { state.hospFilters.maxBudget = Number(e.target.value); renderRoute(); });
      document.getElementById('hfDist').addEventListener('input', (e) => { state.hospFilters.maxDistance = Number(e.target.value); renderRoute(); });
      document.querySelectorAll('[data-hfac]').forEach((b) => b.addEventListener('click', () => {
        const f = b.dataset.hfac;
        const list = state.hospFilters.facilities;
        state.hospFilters.facilities = list.includes(f) ? list.filter((x) => x !== f) : [...list, f];
        renderRoute();
      }));
    }

    if (route === '#/split-budget') {
      [['spProc', 'proc'], ['spHDiag', 'hDiag'], ['spEDiag', 'eDiag'], ['spKm', 'km']].forEach(([id, k]) => {
        document.getElementById(id).addEventListener('change', (e) => { state.split[k] = Number(e.target.value) || 0; renderRoute(); });
      });
    }

    if (route === '#/compare-bill') {
      document.querySelectorAll('[data-bedit]').forEach((inp) => {
        inp.addEventListener('change', () => {
          const row = state.billRows.find((r) => r.id === inp.dataset.bedit);
          if (row) row[inp.dataset.bfield] = Number(inp.value) || 0;
          renderRoute();
        });
      });
      document.querySelectorAll('[data-bdel]').forEach((b) => {
        b.addEventListener('click', () => { state.billRows = state.billRows.filter((r) => r.id !== b.dataset.bdel); renderRoute(); });
      });
      document.getElementById('addBillRowBtn').addEventListener('click', () => {
        const v = document.getElementById('newBillCat').value.trim();
        if (!v) return;
        state.billRows.push({ id: `b-${Date.now()}`, category: v, estimated: 0, final: 0, unclear: false });
        renderRoute();
      });
    }

    if (route === '#/family-summary') {
      document.querySelectorAll('[data-flang]').forEach((b) => b.addEventListener('click', () => { state.familyLang = b.dataset.flang; renderRoute(); }));
      document.getElementById('waShareBtn').addEventListener('click', () => window.open(`https://wa.me/?text=${encodeURIComponent(buildFamilyText())}`, '_blank', 'noopener'));
      document.getElementById('copyCardBtn').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(buildFamilyText()); showToast('Copied to clipboard!'); }
        catch { showToast('Please select and copy manually.'); }
      });
      document.getElementById('dlCardBtn').addEventListener('click', () => {
        E.downloadFile(`SwasthyaSetu_Family_${state.audit.id}.txt`, buildFamilyText());
        showToast('Summary downloaded.');
      });
    }

    if (route === '#/privacy') {
      document.querySelectorAll('[data-priv]').forEach((chk) => {
        chk.addEventListener('change', () => { state.privacy[chk.dataset.priv] = chk.checked; save(KEYS.privacy, state.privacy); renderRoute(); });
      });
      document.getElementById('privInput').addEventListener('input', (e) => {
        state.privacySample = e.target.value;
        document.getElementById('privOutput').textContent = E.maskSensitiveText(state.privacySample, state.privacy);
      });
      document.querySelectorAll('[data-deldoc]').forEach((b) => {
        b.addEventListener('click', () => { state.docs = state.docs.filter((d) => d.id !== b.dataset.deldoc); save(KEYS.docs, state.docs); showToast('Document deleted.'); renderRoute(); });
      });
      const delAll = document.getElementById('delAllDocsBtn');
      if (delAll) delAll.addEventListener('click', () => { state.docs = []; save(KEYS.docs, []); showToast('All stored document metadata cleared.'); renderRoute(); });
    }

    if (route === '#/admin') {
      if (!state.adminAuth) {
        document.getElementById('admLoginBtn').addEventListener('click', () => {
          const pass = document.getElementById('admPass').value.trim();
          if (pass.length < 4) {
            const e = document.getElementById('admErr');
            e.textContent = 'Enter any 4+ character demo passphrase.';
            e.classList.remove('hidden');
            return;
          }
          state.adminRole = document.getElementById('admRole').value;
          state.adminAuth = true;
          renderRoute();
        });
      } else {
        document.getElementById('admLogoutBtn').addEventListener('click', () => { state.adminAuth = false; renderRoute(); });
        document.getElementById('admResetBtn').addEventListener('click', () => {
          state.hospitals = JSON.parse(JSON.stringify(D.DEFAULT_HOSPITALS));
          save(KEYS.hospitals, state.hospitals);
          showToast('Demo dataset restored.');
          renderRoute();
        });
        const form = document.getElementById('admAddForm');
        if (form) form.addEventListener('submit', (e) => {
          e.preventDefault();
          const cost = Number(document.getElementById('newHCost').value) || 75000;
          state.hospitals.unshift({
            id: `hosp-${Date.now()}`,
            name: document.getElementById('newHName').value.trim(),
            location: document.getElementById('newHLoc').value.trim(),
            distanceKm: Number(document.getElementById('newHDist').value) || 5,
            indicativeCost: cost,
            facilities: ['24x7 Emergency', 'Pharmacy', 'In-house Lab'],
            status: document.getElementById('newHStatus').value,
            grade: document.getElementById('newHGrade').value,
            source: 'Manual Admin Entry',
            lastUpdated: new Date().toISOString().slice(0, 10),
            history: [{ date: new Date().toISOString().slice(0, 10), amount: cost }],
          });
          save(KEYS.hospitals, state.hospitals);
          showToast('Hospital added.');
          renderRoute();
        });
        document.querySelectorAll('[data-hstatus]').forEach((sel) => {
          sel.addEventListener('change', () => {
            const h = state.hospitals.find((x) => x.id === sel.dataset.hstatus);
            if (h) { h.status = sel.value; h.lastUpdated = new Date().toISOString().slice(0, 10); save(KEYS.hospitals, state.hospitals); showToast('Status updated.'); }
          });
        });
      }
    }
  }

  /* ---------------- ROUTER ---------------- */
  const ROUTES = {
    '#/': renderHome,
    '#/auditor': renderAuditor,
    '#/results': renderResults,
    '#/xray': renderXRay,
    '#/assistant': renderAssistant,
    '#/hospitals': renderHospitals,
    '#/split-budget': renderSplit,
    '#/compare-bill': renderBillCompare,
    '#/family-summary': renderFamily,
    '#/privacy': renderPrivacy,
    '#/admin': renderAdmin,
  };

  function closeDrawer() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('drawerBackdrop').classList.add('hidden');
  }

  function renderRoute() {
    const raw = location.hash || '#/';
    const route = ROUTES[raw] ? raw : '#/';
    updateChrome(route);
    document.getElementById('appMain').innerHTML = ROUTES[route]();
    bindPageEvents(route);
    closeDrawer();
  }

  // Global Listeners
  document.querySelectorAll('.lang-btn').forEach((b) => {
    b.addEventListener('click', () => { state.lang = b.dataset.lang; save(KEYS.lang, state.lang); renderRoute(); });
  });
  document.getElementById('menuToggleBtn').addEventListener('click', () => {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('drawerBackdrop').classList.remove('hidden');
  });
  document.getElementById('drawerCloseBtn').addEventListener('click', closeDrawer);
  document.getElementById('drawerBackdrop').addEventListener('click', closeDrawer);
  window.addEventListener('hashchange', renderRoute);

  // Boot
  renderRoute();
  E.checkBackend().then((ok) => {
    if (ok !== state.backendOnline) {
      state.backendOnline = ok;
      updateChrome(ROUTES[location.hash] ? location.hash : '#/');
    }
  });
})();
