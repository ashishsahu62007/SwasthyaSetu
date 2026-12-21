window.SS_DATA = {
  EVIDENCE_GRADES: {
    A: {
      grade: 'A',
      label: 'Official Verified Reference',
      desc: 'Published government/official schedule with identifiable reference and applicable date.',
      cls: 'badge-grade-a',
    },
    B: {
      grade: 'B',
      label: 'Published Benchmark',
      desc: 'Reliable published source (e.g., CGHS / PM-JAY guideline), not directly verified for a specific private hospital.',
      cls: 'badge-grade-b',
    },
    C: {
      grade: 'C',
      label: 'Demo Assumption / Indicative',
      desc: 'Illustrative multiplier or demo planning estimate. Confirm actual charges directly with the billing desk.',
      cls: 'badge-grade-c',
    },
  },

  ROOM_TIERS: [
    { id: 'general', label: 'General Ward', labelHi: 'जनरल वार्ड', multiplier: 1.0, roomPerDay: 1800, desc: 'Shared ward baseline (illustrative demo assumption).' },
    { id: 'semi-private', label: 'Semi-Private', labelHi: 'सेमी-प्राइवेट', multiplier: 1.28, roomPerDay: 3800, desc: 'Twin-sharing room; typical demo uplift on room & linked tariffs.' },
    { id: 'private', label: 'Private', labelHi: 'प्राइवेट', multiplier: 1.62, roomPerDay: 6500, desc: 'Single room; many hospitals link nursing & doctor fees to room tier.' },
    { id: 'deluxe', label: 'Deluxe', labelHi: 'डीलक्स', multiplier: 2.05, roomPerDay: 10500, desc: 'Premium suite; highest illustrative multiplier across categories.' },
  ],

  REFERENCE_RATES: [
    { scheme: 'CGHS Reference (Illustrative)', procedure: 'Laparoscopic Appendectomy', amount: 24500, date: '2024-04-01', grade: 'B', note: 'Published scheme benchmark — NOT private hospital retail price.' },
    { scheme: 'PM-JAY Reference (Illustrative)', procedure: 'Cataract Surgery (Phaco + IOL)', amount: 14000, date: '2024-01-15', grade: 'B', note: 'Scheme package guideline for general awareness.' },
    { scheme: 'CGHS Reference (Illustrative)', procedure: 'Laparoscopic Cholecystectomy', amount: 29800, date: '2024-04-01', grade: 'B', note: 'Excludes implants, complications, or room upgrades.' },
    { scheme: 'Demo Illustrative Benchmark', procedure: 'Total Knee Replacement (Unilateral)', amount: 165000, date: '2025-01-01', grade: 'C', note: 'Demo planning range only — confirm implant inclusions directly.' },
  ],

  AUDIT_CHECKLIST: [
    {
      key: 'room_charges', label: 'Room charges', labelHi: 'रूम / बेड शुल्क', weight: 14,
      keywords: ['room', 'bed', 'ward', 'semi-private', 'semi private', 'private room', 'deluxe', 'stay', 'accommodation'],
      unclearHints: ['as applicable', 'tbd', 'extra', 'actuals', 'approx'],
      qEn: 'Which exact room category and number of stay days are covered in this estimate?',
      qHi: 'इस एस्टिमेट में कौन सा रूम टाइप और कितने दिन का स्टे शामिल है?',
      ratio: [0.06, 0.14], conf: 'Medium',
    },
    {
      key: 'doctor_consultation', label: 'Doctor consultation', labelHi: 'डॉक्टर परामर्श / विज़िट', weight: 12,
      keywords: ['doctor', 'consultation', 'physician', 'consultant', 'visit fee', 'surgeon visit', 'rounding'],
      unclearHints: ['as per visit', 'extra visit', 'if needed'],
      qEn: 'Are daily specialist visits and cross-consultations included?',
      qHi: 'क्या रोज़ाना की डॉक्टर विज़िट और अन्य विशेषज्ञ परामर्श शामिल हैं?',
      ratio: [0.03, 0.08], conf: 'Medium',
    },
    {
      key: 'surgery_charges', label: 'Surgery / Procedure charges', labelHi: 'सर्जरी / प्रोसीजर शुल्क', weight: 16,
      keywords: ['surgery', 'surgeon', 'procedure', 'ot ', 'operation', 'theatre', 'anaesthesia', 'anesthesia', 'package'],
      unclearHints: ['excluding implant', 'plus taxes', 'approx'],
      qEn: 'Does the procedure line include OT, surgeon, assistant, and anaesthesia fees?',
      qHi: 'क्या सर्जरी पैकेज में OT, सर्जन, असिस्टेंट और एनेस्थीसिया शामिल हैं?',
      ratio: [0.0, 0.06], conf: 'Low',
    },
    {
      key: 'medicines', label: 'Medicines & pharmacy', labelHi: 'दवाइयां / फ़ार्मेसी', weight: 12,
      keywords: ['medicine', 'medicines', 'pharmacy', 'drug', 'drugs', 'injection', 'iv fluid', 'antibiotic'],
      unclearHints: ['extra', 'actuals', 'at actual', 'excluded', 'not included', 'separate', 'approx'],
      qEn: 'Are medicines and IV injections included in this estimate, or billed at actuals?',
      qHi: 'क्या दवाइयां और इंजेक्शन इस एस्टिमेट में शामिल हैं या अलग से जुड़ेंगे?',
      ratio: [0.08, 0.18], conf: 'High',
    },
    {
      key: 'diagnostics', label: 'Diagnostic tests & imaging', labelHi: 'जांच / पैथोलॉजी / स्कैन', weight: 12,
      keywords: ['diagnostic', 'lab', 'blood test', 'pathology', 'x-ray', 'xray', 'ct ', 'mri', 'ultrasound', 'ecg', 'investigation'],
      unclearHints: ['extra', 'if required', 'as advised', 'actuals', 'separate'],
      qEn: 'Are pre-op and post-op diagnostic tests charged separately?',
      qHi: 'क्या अतिरिक्त जांच (ब्लड टेस्ट, X-Ray, CT/MRI) का शुल्क अलग से लगेगा?',
      ratio: [0.05, 0.14], conf: 'High',
    },
    {
      key: 'consumables', label: 'Consumables & disposables', labelHi: 'कंज्यूमेबल्स / डिस्पोजेबल सामान', weight: 10,
      keywords: ['consumable', 'consumables', 'disposable', 'ppe', 'glove', 'suture', 'implant', 'kit', 'surgical items'],
      unclearHints: ['extra', 'actuals', 'separate', 'not covered', 'excluding'],
      qEn: 'Are surgical consumables, disposables, and implants included or billed extra?',
      qHi: 'क्या सर्जिकल कंज्यूमेबल्स, डिस्पोजेबल किट और इम्प्लांट का खर्च शामिल है?',
      ratio: [0.06, 0.16], conf: 'Medium',
    },
    {
      key: 'icu_contingency', label: 'ICU / emergency contingency', labelHi: 'ICU / इमरजेंसी शुल्क', weight: 8,
      keywords: ['icu', 'hdu', 'ventilator', 'critical care', 'emergency'],
      unclearHints: ['if required', 'extra', 'as applicable', 'separate'],
      qEn: 'Are ICU/HDU charges included if medically required during recovery?',
      qHi: 'अगर ज़रूरत पड़े तो क्या ICU/HDU चार्ज इस एस्टिमेट में शामिल हैं?',
      ratio: [0.0, 0.15], conf: 'Low',
    },
    {
      key: 'follow_up', label: 'Follow-up consultations', labelHi: 'फ़ॉलो-अप विज़िट', weight: 8,
      keywords: ['follow-up', 'follow up', 'followup', 'post-op', 'post operative', 'dressing', 'suture removal', 'revisit'],
      unclearHints: ['separate', 'extra', 'only 1', 'not included'],
      qEn: 'Are post-discharge follow-up consultations and dressing visits included?',
      qHi: 'डिस्चार्ज के बाद फ़ॉलो-अप कंसल्टेशन और ड्रेसिंग इसमें शामिल हैं या नहीं?',
      ratio: [0.02, 0.05], conf: 'Medium',
    },
    {
      key: 'discharge_charges', label: 'Discharge & admin charges', labelHi: 'डिस्चार्ज व एडमिन शुल्क', weight: 8,
      keywords: ['discharge', 'admission', 'registration', 'admin', 'documentation', 'summary', 'billing', 'nursing'],
      unclearHints: ['approx', 'as applicable', 'extra', 'at actual', 'tbd'],
      qEn: 'Are admission, nursing, discharge summary, and advance refund terms clearly listed?',
      qHi: 'क्या एडमिशन, नर्सिंग, डिस्चार्ज चार्ज और एडवांस रिफंड की शर्तें साफ़ लिखी हैं?',
      ratio: [0.02, 0.06], conf: 'Medium',
    },
  ],

  DEFAULT_HOSPITALS: [
    {
      id: 'hosp-demo-1', name: 'Aarogya Care Multispeciality (DEMO)', location: 'Indiranagar, Bengaluru',
      distanceKm: 3.4, indicativeCost: 78000,
      facilities: ['24x7 Emergency', 'ICU', 'In-house Lab', 'Pharmacy', 'Cashless Desk'],
      status: 'demo', grade: 'C', source: 'Demo Dataset — unverified illustrative record',
      lastUpdated: '2025-02-10',
      history: [{ date: '2024-11-01', amount: 72000 }, { date: '2025-02-10', amount: 78000 }],
    },
    {
      id: 'hosp-demo-2', name: 'JanSeva Community Hospital (DEMO)', location: 'Koramangala, Bengaluru',
      distanceKm: 6.1, indicativeCost: 62000,
      facilities: ['ICU', 'In-house Lab', 'Pharmacy', 'PM-JAY Helpdesk'],
      status: 'unverified', grade: 'C', source: 'Demo Dataset — pending verification',
      lastUpdated: '2025-02-05',
      history: [{ date: '2024-12-01', amount: 59000 }, { date: '2025-02-05', amount: 62000 }],
    },
    {
      id: 'hosp-demo-3', name: 'Metro Horizon Institute (DEMO)', location: 'Whitefield, Bengaluru',
      distanceKm: 11.8, indicativeCost: 112000,
      facilities: ['24x7 Emergency', 'ICU', 'NICU', 'MRI / CT', 'In-house Lab', 'Pharmacy', 'Cashless Desk'],
      status: 'demo', grade: 'C', source: 'Demo Dataset — illustrative tertiary care example',
      lastUpdated: '2025-02-18',
      history: [{ date: '2024-10-15', amount: 88000 }, { date: '2025-02-18', amount: 112000 }],
    },
    {
      id: 'hosp-demo-4', name: 'Navjeevan General Centre (DEMO)', location: 'Jayanagar, Bengaluru',
      distanceKm: 5.0, indicativeCost: 54000,
      facilities: ['24x7 Emergency', 'Pharmacy', 'PM-JAY Helpdesk'],
      status: 'unverified', grade: 'C', source: 'Demo Dataset — illustrative budget example',
      lastUpdated: '2025-01-28',
      history: [{ date: '2024-11-20', amount: 52000 }, { date: '2025-01-28', amount: 54000 }],
    },
  ],

  ALL_FACILITIES: ['24x7 Emergency', 'ICU', 'NICU', 'MRI / CT', 'In-house Lab', 'Pharmacy', 'Cashless Desk', 'PM-JAY Helpdesk'],

  SAMPLE_ESTIMATES: [
    {
      id: 'sample-partial',
      title: '₹80,000 Surgery (Partial)',
      hospitalName: 'Aarogya Care Multispeciality (DEMO)',
      procedureName: 'Laparoscopic Surgery',
      amount: 80000,
      text: `Hospital Estimate Slip (DEMO)
Patient Name: Rajesh Verma
Phone: 9876543210
UHID: DEMO-44291
Hospital: Aarogya Care Multispeciality
Procedure: Laparoscopic Surgery Package
Estimated Total: Rs. 80,000
Room Charges (Semi-Private, 2 days): Rs. 12,000 - Included
Doctor Consultation: Rs. 6,000 - Included
Surgery & OT Charges: Rs. 52,000 - Included
Medicines: Extra at actuals
Discharge Charges: Approx / as applicable
Advance Required: Rs. 25,000`,
    },
    {
      id: 'sample-complete',
      title: '₹1,25,000 Detailed Package',
      hospitalName: 'Metro Horizon Institute (DEMO)',
      procedureName: 'Orthopaedic Surgery Package',
      amount: 125000,
      text: `Hospital Estimate Slip (DEMO)
Patient Name: Sunita Sharma
Phone: 9123456789
Hospital: Metro Horizon Institute
Procedure: Orthopaedic Surgery Package
Estimated Total: Rs. 125,000
Room Charges (Private, 3 days): Rs. 24,000 - Included
Doctor Consultation & Specialist Visits: Rs. 12,000 - Included
Surgery, OT & Anaesthesia Charges: Rs. 58,000 - Included
Medicines & Pharmacy: Rs. 11,000 - Included
Diagnostic Tests & X-Ray: Rs. 7,000 - Included
Consumables & Disposables: Rs. 8,000 - Included
Follow-up Visit (1 post-op dressing): Included
Discharge & Admission Admin: Rs. 5,000 - Included
ICU contingency: Not included, charged separately if required`,
    },
    {
      id: 'sample-minimal',
      title: '₹45,000 Brief Estimate Slip',
      hospitalName: 'Navjeevan General Centre (DEMO)',
      procedureName: 'General Admission / Procedure',
      amount: 45000,
      text: `Hospital Rough Estimate (DEMO)
Patient Name: Amit Kumar
Phone: 9988776655
Procedure: General Admission / Procedure
Total Approx: Rs. 45,000
Room / Bed Charges: Included
Surgery Charges: Approx
Advance Deposit: Rs. 15,000`,
    },
  ],

  EMERGENCY_KEYWORDS: [
    'chest pain', 'seene mein dard', 'chhati mein dard', 'सीने में दर्द',
    'saans lene mein takleef', 'breathless', 'shortness of breath', 'सांस लेने में तकलीफ',
    'unconscious', 'behosh', 'बेहोश', 'heavy bleeding', 'bhaari khoon', 'ज्यादा खून',
    'stroke', 'face droop', 'ek taraf kamzori', 'लकवा', 'seizure', 'daura', 'दौरा',
  ],

  TRIAGE_RULES: [
    {
      specialty: 'Cardiology / Emergency Evaluation',
      specialtyHi: 'हृदय रोग विशेषज्ञ (Cardiology)',
      keywords: ['chest', 'seene', 'chhati', 'सीने', 'heart', 'dil', 'palpitation', 'dhadkan', 'bp', 'blood pressure'],
      reason: 'Symptoms involving the chest, heart rhythm, or blood pressure are best evaluated promptly by a physician or cardiologist.',
      questions: ['When did the discomfort start, and does it worsen with exertion?', 'Which initial tests (ECG / blood work) are advised first?'],
    },
    {
      specialty: 'Orthopaedics',
      specialtyHi: 'हड्डी एवं जोड़ विशेषज्ञ (Orthopaedics)',
      keywords: ['knee', 'ghutna', 'घुटने', 'joint', 'jod', 'back pain', 'kamar', 'कमर', 'fracture', 'haddi', 'shoulder'],
      reason: 'Joint, bone, spine, or injury-related concerns are typically handled by an Orthopaedic specialist.',
      questions: ['Is imaging (X-Ray / MRI) needed before deciding on treatment options?', 'Are physiotherapy sessions included in any care plan?'],
    },
    {
      specialty: 'Gastroenterology / General Surgery',
      specialtyHi: 'पेट रोग विशेषज्ञ (Gastroenterology)',
      keywords: ['stomach', 'pet', 'पेट', 'acidity', 'gas', 'ulcer', 'vomiting', 'ulti', 'gallbladder', 'appendix', 'liver', 'jaundice'],
      reason: 'Digestive pain, persistent nausea, acidity, or gallbladder/appendix concerns are typically assessed by Gastroenterology or General Surgery.',
      questions: ['Is an ultrasound or endoscopy expected prior to any procedure?', 'Are post-procedure medicines and diet follow-up included?'],
    },
    {
      specialty: 'ENT (Ear, Nose & Throat)',
      specialtyHi: 'कान, नाक, गला विशेषज्ञ (ENT)',
      keywords: ['ear', 'kaan', 'कान', 'throat', 'gala', 'गले', 'tonsil', 'sinus', 'nose', 'naak'],
      reason: 'Ear, throat, tonsil, sinus, and voice concerns are usually navigated to an ENT specialist.',
      questions: ['Is outpatient management possible, or is day-care evaluation advised?'],
    },
    {
      specialty: 'Ophthalmology',
      specialtyHi: 'नेत्र रोग विशेषज्ञ (Ophthalmology)',
      keywords: ['eye', 'aankh', 'आंख', 'vision', 'blur', 'dhundhla', 'cataract', 'motiyabind'],
      reason: 'Vision changes, eye irritation, or cataract concerns belong with an Ophthalmologist.',
      questions: ['If a lens/implant is discussed, is the implant brand and cost itemized clearly?'],
    },
    {
      specialty: 'Paediatrics',
      specialtyHi: 'शिशु रोग विशेषज्ञ (Paediatrics)',
      keywords: ['child', 'bachcha', 'baccha', 'बच्चा', 'baby', 'infant', 'newborn'],
      reason: 'Infants, children, and adolescents should be assessed by a Paediatrician.',
      questions: ['What home warning signs mean we should return promptly?'],
    },
    {
      specialty: 'General Medicine (Internal Medicine)',
      specialtyHi: 'सामान्य चिकित्सक (General Physician)',
      keywords: ['fever', 'bukhar', 'बुखार', 'cough', 'khansi', 'खांसी', 'cold', 'weakness', 'headache', 'diabetes', 'sugar', 'thyroid'],
      reason: 'General symptoms like fever, fatigue, cough, or routine follow-ups are best started with a General Physician.',
      questions: ['Which basic tests (if any) are essential first?', 'What warning signs mean I should seek urgent care?'],
    },
  ],

  I18N: {
    en: {
      brand: 'SwasthyaSetu', tagline: 'AI Healthcare Navigator',
      heroTitle: 'Hospital Estimate Samajhna Ab Hua Aasaan.',
      heroSub: "Upload your hospital estimate. Understand what's included, what's missing, and what you should ask before signing.",
      ctaPrimary: 'Check My Estimate', ctaSecondary: 'Explore Features',
      disclaimer: 'Completeness Score reflects document completeness only — NOT hospital quality, treatment quality, or price fairness.',
      nav: {
        home: 'Home', auditor: 'Estimate Auditor', results: 'Audit Results', xray: 'Hidden Bill X-Ray',
        assistant: 'Health Assistant', hospitals: 'Hospital Compare', split: 'Split-Budget',
        compare: 'Estimate vs Bill', family: 'Family Summary', privacy: 'Privacy Center', admin: 'Admin Panel',
      },
    },
    hi: {
      brand: 'स्वास्थ्यसेतु', tagline: 'AI हेल्थकेयर नेविगेटर',
      heroTitle: 'Hospital Estimate Samajhna Ab Hua Aasaan.',
      heroSub: 'अपना अस्पताल एस्टिमेट अपलोड करें। जानें क्या शामिल है, क्या छूटा है और साइन करने से पहले कौन से सवाल पूछें।',
      ctaPrimary: 'मेरा एस्टिमेट जांचें', ctaSecondary: 'सभी फ़ीचर्स देखें',
      disclaimer: 'कम्प्लीटनेस स्कोर केवल दस्तावेज़ की पूर्णता बताता है — अस्पताल की गुणवत्ता, इलाज या शुल्क की निष्पक्षता नहीं।',
      nav: {
        home: 'होम', auditor: 'एस्टिमेट ऑडिटर', results: 'ऑडिट रिज़ल्ट', xray: 'हिडन बिल एक्स-रे',
        assistant: 'हेल्थ असिस्टेंट', hospitals: 'अस्पताल तुलना', split: 'स्प्लिट बजट',
        compare: 'एस्टिमेट बनाम बिल', family: 'फैमिली समरी', privacy: 'प्राइवेसी सेंटर', admin: 'एडमिन पैनल',
      },
    },
    hinglish: {
      brand: 'SwasthyaSetu', tagline: 'AI Healthcare Navigator',
      heroTitle: 'Hospital Estimate Samajhna Ab Hua Aasaan.',
      heroSub: 'Apna hospital estimate upload karein. Samjhein kya included hai, kya missing hai, aur sign karne se pehle kya sawal poochne chahiye.',
      ctaPrimary: 'Check My Estimate', ctaSecondary: 'Explore Features',
      disclaimer: 'Completeness Score sirf document completeness batata hai — hospital quality, treatment quality, ya price fairness nahi.',
      nav: {
        home: 'Home', auditor: 'Estimate Auditor', results: 'Audit Results', xray: 'Hidden Bill X-Ray',
        assistant: 'Health Assistant', hospitals: 'Hospital Compare', split: 'Split-Budget',
        compare: 'Estimate vs Bill', family: 'Family Summary', privacy: 'Privacy Center', admin: 'Admin Panel',
      },
    },
  },
};
