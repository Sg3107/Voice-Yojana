/* Voice Yojana : voice-first scheme finder.
   Uses the browser's built-in speech APIs, so no API key is needed. */
const $ = (id) => document.getElementById(id);
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const LANGS = { hi: "hi-IN", te: "te-IN", en: "en-IN" };

const T = {
  en: {
    tagline: "Tap your language to begin", consentTitle: "Before we start",
    consent: "I will ask a few questions about you to find schemes you qualify for. Your details stay on this app's server and you can delete them any time. Do you agree?",
    agree: "I agree", listen: "Listen", tap: "Tap and speak", listening: "Listening…", speaking: "Speaking…", thinking: "Thinking…",
    type: "Or type your answer here", send: "Send", retry: "Sorry, I did not catch that. Please say it again.",
    noMic: "Voice input is not supported in this browser. Use Chrome, or type your answers.",
    resultsTitle: "Schemes for you", resultsSub: (n, name) => `${name}, you may qualify for ${n} scheme${n === 1 ? "" : "s"}.`,
    none: "No matching schemes yet. We will tell you when a new one launches.", why: "Why you may qualify",
    docs: "Documents to carry", how: "How to apply", apply: "Help me apply", back: "Back", official: "Official website",
    left: (d) => (d === 0 ? "Closes today" : `Closes in ${d} day${d === 1 ? "" : "s"}`), open: "Open: check the portal for dates",
    newBadge: "New", redo: "Start again", del: "Delete my data", deleted: "Your data has been deleted.",
    warn: "Never pay anyone to apply. Government schemes are free on the official portal. Eligibility shown here is a guide: confirm at the official office.",
    missing: (n) => `Still needed: ${n}. Get these before you go.`, allDocs: "You have everything. You are ready to apply.",
    again: "Let us try again.", confirm: (p, L) => `So, ${p.name}, ${p.age} years old, ${L.gender[p.gender]}, from ${p.state}, work: ${L.occ[p.occupation]}. Is that correct?`,
    alertText: (n, s) => `Namaste ${n}, a new scheme just launched that fits you: ${s}. Shall I help you apply?`,
    alertHint: "Say yes or no", yes: "Yes", no: "No",
    q: {
      name: "What is your name?", age: "How old are you?", gender: "Are you a man or a woman?", state: "Which state do you live in?",
      occupation: "What work do you do?", land_acres: "How many acres of land do you own? Say none if you have no land.",
      income: "Roughly how much does your family earn in a year?", widow: "Are you a widow?", disability: "Do you have a disability?"
    },
    f: { name: "Name", age: "Age", gender: "Gender", state: "State", occupation: "Work", land_acres: "Land (acres)", income: "Income / year", widow: "Widow", disability: "Disability" },
    gender: { female: "woman", male: "man" }, yn: { true: "Yes", false: "No" },
    occ: { farmer: "farmer", artisan: "artisan or tailor", vendor: "street vendor", business: "shop or business", laborer: "daily-wage worker", student: "student", homemaker: "homemaker", other: "other work" },
    reason: {
      state: (v) => `You live in ${v}`, age: (v) => `Your age (${v}) fits`, gender: (v) => (v === "female" ? "You are a woman" : "You are a man"),
      occupation: (v, L) => `You work as: ${L.occ[v]}`, income: () => "Your family income is within the limit", land: () => "You own farmland",
      widow: () => "You are a widow", disability: () => "You have a disability"
    },
  },
  hi: {
    tagline: "शुरू करने के लिए अपनी भाषा चुनें", consentTitle: "शुरू करने से पहले",
    consent: "आपके लिए सही योजनाएँ खोजने के लिए मैं आपसे कुछ सवाल पूछूँगा। आपकी जानकारी इस ऐप के सर्वर पर रहेगी और आप उसे कभी भी हटा सकते हैं। क्या आप सहमत हैं?",
    agree: "मैं सहमत हूँ", listen: "सुनें", tap: "दबाएँ और बोलें", listening: "सुन रहा हूँ…", speaking: "बोल रहा हूँ…", thinking: "सोच रहा हूँ…",
    type: "या यहाँ लिखकर जवाब दें", send: "भेजें", retry: "माफ़ कीजिए, मैं समझ नहीं पाया। कृपया दोबारा बोलें।",
    noMic: "इस ब्राउज़र में आवाज़ से इनपुट नहीं चलता। Chrome इस्तेमाल करें या जवाब लिखें।",
    resultsTitle: "आपके लिए योजनाएँ", resultsSub: (n, name) => `${name}, आप ${n} योजनाओं के पात्र हो सकते हैं।`,
    none: "अभी कोई योजना नहीं मिली। नई योजना आने पर हम आपको बताएँगे।", why: "आप पात्र क्यों हो सकते हैं",
    docs: "साथ ले जाने वाले दस्तावेज़", how: "आवेदन कैसे करें", apply: "आवेदन में मदद करें", back: "वापस", official: "आधिकारिक वेबसाइट",
    left: (d) => (d === 0 ? "आज बंद हो रही है" : `${d} दिन बचे हैं`), open: "खुली है: तारीख़ें पोर्टल पर देखें",
    newBadge: "नई", redo: "फिर से शुरू करें", del: "मेरा डेटा हटाएँ", deleted: "आपका डेटा हटा दिया गया है।",
    warn: "आवेदन के लिए किसी को पैसे न दें। सरकारी योजनाएँ आधिकारिक पोर्टल पर मुफ़्त हैं। यहाँ की पात्रता सिर्फ़ मार्गदर्शन है: सरकारी कार्यालय में पुष्टि करें।",
    missing: (n) => `अभी चाहिए: ${n}। जाने से पहले इन्हें बनवा लें।`, allDocs: "आपके पास सब कुछ है। आप आवेदन के लिए तैयार हैं।",
    again: "चलिए फिर से कोशिश करते हैं।", confirm: (p, L) => `तो, ${p.name}, ${p.age} साल, ${L.gender[p.gender]}, राज्य ${p.state}, काम: ${L.occ[p.occupation]}। क्या यह सही है?`,
    alertText: (n, s) => `नमस्ते ${n}, एक नई योजना शुरू हुई है जो आपके लिए है: ${s}। क्या मैं आवेदन में मदद करूँ?`,
    alertHint: "हाँ या नहीं बोलें", yes: "हाँ", no: "नहीं",
    q: {
      name: "आपका नाम क्या है?", age: "आपकी उम्र कितनी है?", gender: "आप पुरुष हैं या महिला?", state: "आप किस राज्य में रहते हैं?",
      occupation: "आप क्या काम करते हैं?", land_acres: "आपके पास कितने एकड़ जमीन है? नहीं है तो 'नहीं' बोलें।",
      income: "आपके परिवार की सालाना कमाई लगभग कितनी है?", widow: "क्या आप विधवा हैं?", disability: "क्या आपको कोई दिव्यांगता है?"
    },
    f: { name: "नाम", age: "उम्र", gender: "लिंग", state: "राज्य", occupation: "काम", land_acres: "जमीन (एकड़)", income: "आमदनी / साल", widow: "विधवा", disability: "दिव्यांगता" },
    gender: { female: "महिला", male: "पुरुष" }, yn: { true: "हाँ", false: "नहीं" },
    occ: { farmer: "किसान", artisan: "कारीगर या दर्जी", vendor: "रेहड़ी वाला", business: "दुकान या व्यापार", laborer: "दिहाड़ी मजदूर", student: "विद्यार्थी", homemaker: "गृहिणी", other: "अन्य काम" },
    reason: {
      state: (v) => `आप ${v} में रहते हैं`, age: (v) => `आपकी उम्र (${v}) सही है`, gender: (v) => (v === "female" ? "आप महिला हैं" : "आप पुरुष हैं"),
      occupation: (v, L) => `आपका काम: ${L.occ[v]}`, income: () => "आपके परिवार की आमदनी सीमा के अंदर है", land: () => "आपके पास खेती की जमीन है",
      widow: () => "आप विधवा हैं", disability: () => "आपको दिव्यांगता है"
    },
  },
  te: {
    tagline: "ప్రారంభించడానికి మీ భాషను ఎంచుకోండి", consentTitle: "మొదలుపెట్టే ముందు",
    consent: "మీకు సరిపోయే పథకాలను కనుగొనడానికి నేను మీ గురించి కొన్ని ప్రశ్నలు అడుగుతాను. మీ వివరాలు ఈ యాప్ సర్వర్‌లో ఉంటాయి, ఎప్పుడైనా తొలగించవచ్చు. మీరు అంగీకరిస్తున్నారా?",
    agree: "అంగీకరిస్తున్నాను", listen: "వినండి", tap: "నొక్కి మాట్లాడండి", listening: "వింటున్నాను…", speaking: "మాట్లాడుతున్నాను…", thinking: "ఆలోచిస్తున్నాను…",
    type: "లేదా ఇక్కడ టైప్ చేయండి", send: "పంపు", retry: "క్షమించండి, నాకు అర్థం కాలేదు. దయచేసి మళ్లీ చెప్పండి.",
    noMic: "ఈ బ్రౌజర్‌లో వాయిస్ ఇన్‌పుట్ పనిచేయదు. Chrome వాడండి లేదా టైప్ చేయండి.",
    resultsTitle: "మీ కోసం పథకాలు", resultsSub: (n, name) => `${name} గారూ, మీరు ${n} పథకాలకు అర్హులు కావచ్చు.`,
    none: "ఇంకా పథకాలు కనబడలేదు. కొత్తది వస్తే మీకు చెబుతాం.", why: "మీరు ఎందుకు అర్హులు కావచ్చు",
    docs: "తీసుకెళ్లాల్సిన పత్రాలు", how: "ఎలా దరఖాస్తు చేయాలి", apply: "దరఖాస్తులో సహాయం చేయి", back: "వెనక్కి", official: "అధికారిక వెబ్‌సైట్",
    left: (d) => (d === 0 ? "ఈ రోజే ముగుస్తుంది" : `${d} రోజులు మిగిలాయి`), open: "తెరిచే ఉంది: తేదీలు పోర్టల్‌లో చూడండి",
    newBadge: "కొత్త", redo: "మళ్లీ మొదలుపెట్టు", del: "నా డేటా తొలగించు", deleted: "మీ డేటా తొలగించబడింది.",
    warn: "దరఖాస్తు కోసం ఎవరికీ డబ్బు ఇవ్వకండి. ప్రభుత్వ పథకాలు అధికారిక పోర్టల్‌లో ఉచితం. ఇక్కడి అర్హత కేవలం మార్గదర్శకం: అధికారిక కార్యాలయంలో నిర్ధారించుకోండి.",
    missing: (n) => `ఇంకా కావాలి: ${n}. వెళ్లే ముందు వీటిని సిద్ధం చేసుకోండి.`, allDocs: "మీ దగ్గర అన్నీ ఉన్నాయి. దరఖాస్తుకు సిద్ధంగా ఉన్నారు.",
    again: "మళ్లీ ప్రయత్నిద్దాం.", confirm: (p, L) => `కాబట్టి, ${p.name}, ${p.age} ఏళ్లు, ${L.gender[p.gender]}, రాష్ట్రం ${p.state}, పని: ${L.occ[p.occupation]}. ఇది సరైనదేనా?`,
    alertText: (n, s) => `నమస్తే ${n} గారూ, మీకు సరిపోయే కొత్త పథకం మొదలైంది: ${s}. దరఖాస్తులో సహాయం చేయమంటారా?`,
    alertHint: "అవును లేదా కాదు అనండి", yes: "అవును", no: "కాదు",
    q: {
      name: "మీ పేరు ఏమిటి?", age: "మీ వయసు ఎంత?", gender: "మీరు పురుషుడా లేక మహిళా?", state: "మీరు ఏ రాష్ట్రంలో ఉంటారు?",
      occupation: "మీరు ఏ పని చేస్తారు?", land_acres: "మీకు ఎన్ని ఎకరాల భూమి ఉంది? లేకపోతే 'లేదు' అనండి.",
      income: "మీ కుటుంబం ఏడాదికి సుమారు ఎంత సంపాదిస్తుంది?", widow: "మీరు వితంతువా?", disability: "మీకు ఏదైనా వైకల్యం ఉందా?"
    },
    f: { name: "పేరు", age: "వయసు", gender: "లింగం", state: "రాష్ట్రం", occupation: "పని", land_acres: "భూమి (ఎకరాలు)", income: "ఆదాయం / ఏడాది", widow: "వితంతువు", disability: "వైకల్యం" },
    gender: { female: "మహిళ", male: "పురుషుడు" }, yn: { true: "అవును", false: "కాదు" },
    occ: { farmer: "రైతు", artisan: "కళాకారుడు లేదా టైలర్", vendor: "వీధి వ్యాపారి", business: "దుకాణం లేదా వ్యాపారం", laborer: "రోజువారీ కూలీ", student: "విద్యార్థి", homemaker: "గృహిణి", other: "ఇతర పని" },
    reason: {
      state: (v) => `మీరు ${v}లో ఉంటారు`, age: (v) => `మీ వయసు (${v}) సరిపోతుంది`, gender: (v) => (v === "female" ? "మీరు మహిళ" : "మీరు పురుషుడు"),
      occupation: (v, L) => `మీ పని: ${L.occ[v]}`, income: () => "మీ కుటుంబ ఆదాయం పరిమితిలో ఉంది", land: () => "మీకు వ్యవసాయ భూమి ఉంది",
      widow: () => "మీరు వితంతువు", disability: () => "మీకు వైకల్యం ఉంది"
    },
  },
};

// Document names, translated so the guidance screen stays in the user's language.
const DOCS = {
  "Aadhaar card": { hi: "आधार कार्ड", te: "ఆధార్ కార్డు" },
  "Land ownership record": { hi: "भूमि स्वामित्व रिकॉर्ड", te: "భూమి యాజమాన్య రికార్డు" },
  "Bank passbook": { hi: "बैंक पासबुक", te: "బ్యాంకు పాస్‌బుక్" },
  "Land or tenancy record": { hi: "भूमि या किरायेदारी रिकॉर्ड", te: "భూమి లేదా కౌలు రికార్డు" },
  "Sowing certificate": { hi: "बुवाई प्रमाणपत्र", te: "విత్తనాలు వేసిన ధృవపత్రం" },
  "Ration card": { hi: "राशन कार्ड", te: "రేషన్ కార్డు" },
  "Family details": { hi: "परिवार का विवरण", te: "కుటుంబ వివరాలు" },
  "Age proof": { hi: "उम्र का प्रमाण", te: "వయసు ధృవీకరణ" },
  "Mobile number linked to Aadhaar": { hi: "आधार से जुड़ा मोबाइल नंबर", te: "ఆధార్‌తో అనుసంధానమైన మొబైల్ నంబర్" },
  "Proof of trade": { hi: "व्यवसाय का प्रमाण", te: "వృత్తి ధృవీకరణ" },
  "Husband's death certificate": { hi: "पति का मृत्यु प्रमाणपत्र", te: "భర్త మరణ ధృవీకరణ పత్రం" },
  "Income certificate": { hi: "आय प्रमाणपत्र", te: "ఆదాయ ధృవీకరణ పత్రం" },
  "Disability certificate / UDID": { hi: "दिव्यांगता प्रमाणपत्र / यूडीआईडी", te: "వైకల్య ధృవపత్రం / యూడీఐడీ" },
  "PAN card (if available)": { hi: "पैन कार्ड (यदि हो)", te: "పాన్ కార్డు (ఉంటే)" },
  "Business details": { hi: "व्यवसाय का विवरण", te: "వ్యాపార వివరాలు" },
  "Bank statement": { hi: "बैंक स्टेटमेंट", te: "బ్యాంకు స్టేట్‌మెంట్" },
  "Vendor certificate or letter of recommendation": { hi: "विक्रेता प्रमाणपत्र या सिफ़ारिश पत्र", te: "వ్యాపారి ధృవపత్రం లేదా సిఫారసు లేఖ" },
  "Savings bank account": { hi: "बचत बैंक खाता", te: "పొదుపు బ్యాంకు ఖాతా" },
  "Mobile number": { hi: "मोबाइल नंबर", te: "మొబైల్ నంబర్" },
  "Passport-size photo": { hi: "पासपोर्ट साइज़ फोटो", te: "పాస్‌పోర్ట్ సైజు ఫోటో" },
};
const docName = (d) => (DOCS[d] && DOCS[d][lang]) || d;

// ---------- state ----------
let lang = "en", L = T.en, profile = {}, pid = localStorage.getItem("ss_pid"), lastAlert = 0;
let rec = null, pending = null, earlyAnswer = null, alertScheme = null, runId = 0;
let currentUtteranceCancel = null;

// ---------- helpers ----------
const api = async (path, opts = {}) => {
  const r = await fetch("/api" + path, { headers: { "content-type": "application/json" }, ...opts });
  if (!r.ok) throw new Error(path + " " + r.status);
  return r.json();
};
const post = (p, body) => api(p, { method: "POST", body: JSON.stringify(body) });
const show = (id) => {
  document.querySelectorAll(".screen").forEach((s) => (s.hidden = s.id !== id));
  window.scrollTo(0, 0);
};
const pick = (obj) => (typeof obj === "string" ? obj : (obj && (obj[lang] || obj.en)) || "");
const setOrb = (state) => {
  $("orb").className = "orb " + state;
  $("orb-state").textContent = { listening: L.listening, speaking: L.speaking, thinking: L.thinking }[state] || L.tap;
  const sw = $("sound-wave");
  if (sw) {
    if (state === "listening" || state === "speaking") {
      sw.className = "sound-wave active " + state;
    } else {
      sw.className = "sound-wave";
    }
  }
};

function stopSpeaking() {
  if (currentUtteranceCancel) {
    currentUtteranceCancel();
  } else if ("speechSynthesis" in window) {
    try { speechSynthesis.cancel(); } catch (e) { }
  }
}

function abortOnboarding() {
  runId++;
  pending = null;
  earlyAnswer = null;
  stopSpeaking();
  try { rec && rec.abort(); } catch (e) { }
  setOrb("idle");
}

// ---------- speech ----------
function speak(text) {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window)) return resolve();
    stopSpeaking();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANGS[lang];
    const v = speechSynthesis.getVoices().find((x) => x.lang.replace("_", "-").startsWith(LANGS[lang].slice(0, 2)));
    if (v) u.voice = v;
    let doneCalled = false;
    const done = () => {
      if (doneCalled) return;
      doneCalled = true;
      clearTimeout(t);
      currentUtteranceCancel = null;
      resolve();
    };
    currentUtteranceCancel = () => {
      try { speechSynthesis.cancel(); } catch (e) { }
      done();
    };
    const t = setTimeout(done, Math.max(2500, text.length * 90)); // safety if the device has no voice for this language
    u.onend = done; u.onerror = done;
    setOrb("speaking");
    speechSynthesis.speak(u);
  });
}

function startListening() {
  if (!SR) {
    setOrb("idle");
    return;
  }
  try { rec && rec.abort(); } catch (e) { }
  try {
    rec = new SR();
    rec.lang = LANGS[lang];
    rec.interimResults = false;
    rec.onresult = (e) => finishAnswer(e.results[0][0].transcript);
    rec.onerror = () => setOrb("idle");
    rec.onend = () => { if ($("orb").classList.contains("listening")) setOrb("idle"); };
    setOrb("listening");
    rec.start();
  } catch (e) {
    setOrb("idle");
  }
}

function getAnswer() {
  if (earlyAnswer !== null) {
    const ans = earlyAnswer;
    earlyAnswer = null;
    return Promise.resolve(ans);
  }
  return new Promise((resolve) => { pending = resolve; startListening(); });
}

function finishAnswer(text) {
  if (!text || !text.trim()) return;
  const trimmed = text.trim();
  stopSpeaking();
  try { rec && rec.abort(); } catch (e) { }
  $("heard").textContent = "“" + trimmed + "”";
  $("typed").value = "";
  if (pending) {
    const done = pending; pending = null;
    done(trimmed);
  } else {
    earlyAnswer = trimmed;
  }
}

// ---------- language and consent ----------
function applyLang(code) {
  lang = code; L = T[code];
  document.documentElement.lang = code;
  const brandLocal = $("brand-local");
  if (brandLocal) brandLocal.textContent = { en: "", hi: "वॉइस योजना", te: "వాయిస్ యోజన" }[code];
  $("tagline").textContent = L.tagline;
  $("consent-title").textContent = L.consentTitle;
  $("consent-text").textContent = L.consent;
  $("consent-yes").textContent = L.agree;
  $("consent-listen").textContent = L.listen;
  $("typed").placeholder = L.type;
  $("typed-send").textContent = L.send;
  $("guide-back").textContent = "← " + L.back;
  $("btn-redo").textContent = L.redo;
  $("btn-delete").textContent = L.del;
  $("alert-yes").textContent = L.yes;
  $("alert-no").textContent = L.no;
  $("alert-hint").textContent = L.alertHint;
}

document.querySelectorAll(".lang").forEach((b) =>
  b.addEventListener("click", () => {
    abortOnboarding();
    applyLang(b.dataset.lang);
    show("screen-consent");
    speak(L.consent);
  })
);
$("consent-listen").onclick = () => speak(L.consent);
$("consent-yes").onclick = () => { stopSpeaking(); startOnboarding(); };
$("brand").onclick = (e) => {
  e.preventDefault();
  abortOnboarding();
  location.hash = "";
  show(pid ? "screen-results" : "screen-lang");
  if (pid) loadResults();
};

// ---------- onboarding ----------
const questions = () => {
  const qs = ["name", "age", "gender", "state", "occupation"];
  if (profile.occupation === "farmer") qs.push("land_acres");
  qs.push("income");
  if (profile.gender === "female") qs.push("widow");
  qs.push("disability");
  return qs;
};

function renderProfile() {
  const ICONS = {
    name: "👤", age: "🎂", gender: "⚧", state: "📍", occupation: "💼",
    land_acres: "🌾", income: "💵", widow: "🕊️", disability: "♿"
  };
  const rows = Object.keys(L.f).filter((k) => profile[k] !== undefined).map((k) => {
    let v = profile[k];
    if (k === "gender") v = L.gender[v]; else if (k === "occupation") v = L.occ[v];
    else if (k === "widow" || k === "disability") v = L.yn[v];
    else if (k === "income") v = "₹" + Number(v).toLocaleString("en-IN");
    return `<div class="profile-chip"><span class="chip-label">${ICONS[k] || "•"} ${L.f[k]}</span><span class="chip-val">${v}</span></div>`;
  });
  $("profile-card").innerHTML = rows.join("");
}

function updateProgress(curr, total) {
  const bar = $("talk-progress");
  const txt = $("talk-progress-text");
  if (bar && txt) {
    const pct = Math.min(100, Math.round((curr / Math.max(total, 1)) * 100));
    bar.style.width = pct + "%";
    txt.textContent = {
      en: `Question ${curr} of ${total}`,
      hi: `सवाल ${curr} / ${total}`,
      te: `ప్రశ్న ${curr} / ${total}`
    }[lang] || `Question ${curr} of ${total}`;
  }
}

async function startOnboarding() {
  abortOnboarding();
  const my = runId;
  profile = {}; renderProfile(); show("screen-talk");
  $("mic-warning").hidden = !!SR; $("mic-warning").textContent = L.noMic;
  setOrb("idle");
  updateProgress(1, 7);
  // Ask in order. The list is recomputed each step because answers change which questions apply.
  const asked = new Set();
  while (true) {
    const allQ = questions();
    const next = allQ.find((k) => !asked.has(k));
    if (!next) break;
    asked.add(next);
    updateProgress(asked.size, allQ.length);
    if (next !== "land_acres" && profile.occupation !== "farmer") profile.land_acres = 0;
    let ok = false;
    while (!ok) {
      if (my !== runId) return;
      $("question").textContent = L.q[next]; $("heard").textContent = "";
      await speak(L.q[next]);
      if (my !== runId) return;
      const text = await getAnswer();
      if (my !== runId) return;
      setOrb("thinking");
      try {
        const r = await post("/parse", { field: next, text });
        if (my !== runId) return;
        if (r.ok) { profile[next] = r.value; ok = true; renderProfile(); }
        else { $("question").textContent = L.retry; await speak(L.retry); }
      } catch (err) {
        if (my !== runId) return;
        $("question").textContent = L.retry;
        await speak(L.retry);
      }
    }
  }
  if (profile.gender !== "female") profile.widow = false;
  // Confirm by voice before saving anything.
  const q = L.confirm(profile, L);
  $("question").textContent = q; $("heard").textContent = "";
  await speak(q);
  if (my !== runId) return;
  const ans = await getAnswer();
  if (my !== runId) return;
  try {
    const yn = await post("/parse", { field: "confirm", text: ans });
    if (my !== runId) return;
    if (yn.ok && yn.value === false) { await speak(L.again); return startOnboarding(); }
  } catch (err) { }
  if (my !== runId) return;
  await saveProfile();
}

async function saveProfile() {
  try {
    const res = await post("/profiles", { ...profile, language: lang });
    pid = res.id;
  } catch (e) {
    console.warn("Could not save profile to backend:", e);
    pid = pid || "local-" + Date.now();
  }
  localStorage.setItem("ss_pid", pid);
  localStorage.setItem("ss_profile", JSON.stringify(profile));
  lastAlert = 0;
  profile = { ...profile, id: pid };
  await loadResults();
}

$("orb").onclick = () => {
  stopSpeaking();
  if (!SR) {
    $("typed").focus();
    return;
  }
  if (pending) {
    if ($("orb").classList.contains("listening")) {
      try { rec && rec.abort(); } catch (e) { }
      setOrb("idle");
    } else {
      startListening();
    }
  }
};
$("typed-send").onclick = () => finishAnswer($("typed").value);
$("typed").addEventListener("keydown", (e) => e.key === "Enter" && finishAnswer($("typed").value));

// ---------- results ----------
let current = [];
async function loadResults(quiet = false) {
  if (!pid && !profile.name) {
    const cached = localStorage.getItem("ss_profile");
    if (cached) {
      try { profile = JSON.parse(cached); pid = profile.id || localStorage.getItem("ss_pid"); } catch (e) {}
    }
  }
  if (!pid && !profile.name) return show("screen-lang");

  if (pid) {
    try {
      const saved = await api("/profiles/" + pid);
      profile = saved;
      if (!lastAlert) lastAlert = saved.alerts.length;
    } catch (e) {
      if (profile.name) {
        try { await post("/profiles", { ...profile, language: lang }); } catch (err) {}
      }
    }
  }

  try {
    current = await api("/profiles/" + pid + "/matches");
  } catch (e) {
    try {
      current = await post("/matches", { ...profile, language: lang });
    } catch (err) {
      current = [];
    }
  }

  $("results-title").textContent = L.resultsTitle;
  $("results-sub").textContent = current.length ? L.resultsSub(current.length, profile.name || "") : L.none;
  $("cards").innerHTML = "";
  current.forEach((s, i) => $("cards").appendChild(card(s, i)));
  show("screen-results");
  if (current.length && !quiet) speak($("results-sub").textContent);
}

function card(s, i) {
  const el = document.createElement("article");
  el.className = "card" + (s.is_new ? " new" : "");
  const reasons = s.reasons.map((r) => `<li>${L.reason[r.key] ? L.reason[r.key](r.value, L) : ""}</li>`).join("");
  const dl = s.days_left === null ? `<span class="deadline-pill open">🗓️ ${L.open}</span>` : `<span class="deadline-pill">⏳ ${L.left(s.days_left)}</span>`;
  el.innerHTML = `
    <div class="card-top">
      <div>
        <h3>${pick(s.name)}${s.is_new ? `<span class="badge" style="margin-left:0.5rem;">${L.newBadge}</span>` : ""}</h3>
      </div>
      <div>${dl}</div>
    </div>
    <div class="benefit-badge">🎁 <strong>Benefit:</strong> ${pick(s.benefit)}</div>
    <div class="why-section">
      <div class="why">${L.why}</div>
      <ul class="why-list">${reasons}</ul>
    </div>
    <div class="row" style="margin: 0.8rem 0 0;">
      <button class="btn small primary-btn" data-a="apply">${L.apply} →</button>
      <button class="btn small ghost" data-a="listen">🔊 ${L.listen}</button>
    </div>`;
  el.querySelector('[data-a="listen"]').onclick = () =>
    speak(`${pick(s.name)}. ${pick(s.benefit)} ${L.why}: ${s.reasons.map((r) => L.reason[r.key] ? L.reason[r.key](r.value, L) : "").join(". ")}`);
  el.querySelector('[data-a="apply"]').onclick = () => openGuide(s);
  return el;
}

$("btn-redo").onclick = () => { stopSpeaking(); startOnboarding(); };
$("btn-delete").onclick = async () => {
  abortOnboarding();
  if (pid) {
    try { await api("/profiles/" + pid, { method: "DELETE" }); } catch (e) { }
  }
  localStorage.removeItem("ss_pid"); pid = null; profile = {};
  await speak(L.deleted); show("screen-lang");
};

// ---------- guidance ----------
function openGuide(s) {
  show("screen-guide");
  $("guide-title").textContent = pick(s.name);
  $("guide-how").textContent = L.how + ": " + pick(s.how_to_apply);
  $("guide-docs-title").textContent = L.docs;
  $("guide-warn").textContent = L.warn;
  $("guide-link").textContent = L.official + " ↗"; $("guide-link").href = s.official_link;
  $("guide-listen").textContent = "🔊 " + L.listen;
  $("guide-docs").innerHTML = s.documents.map((d, i) => `<li><label><input type="checkbox" data-d="${i}"> <span>${docName(d)}</span></label></li>`).join("");
  const refresh = () => {
    const total = s.documents.length;
    const have = document.querySelectorAll('#guide-docs input:checked').length;
    const need = s.documents.filter((_, i) => !document.querySelector(`[data-d="${i}"]`).checked);
    $("guide-missing").textContent = need.length ? L.missing(need.map(docName).join(", ")) : L.allDocs;
    const meter = $("docs-meter-bar");
    const countTxt = $("docs-count-text");
    if (meter && countTxt) {
      const pct = total ? Math.round((have / total) * 100) : 100;
      meter.style.width = pct + "%";
      countTxt.textContent = `${have} of ${total} documents checked (${pct}%)`;
    }
  };
  $("guide-docs").onchange = refresh; refresh();
  $("guide-listen").onclick = () => speak(`${pick(s.name)}. ${L.how}: ${pick(s.how_to_apply)}. ${L.docs}: ${s.documents.map(docName).join(", ")}. ${L.warn}`);
  $("guide-back").onclick = () => { stopSpeaking(); show("screen-results"); };
  $("guide-listen").click();
}

// ---------- proactive alerts ----------
async function pollAlerts() {
  if (!pid || alertScheme) return;
  try {
    const list = await api(`/alerts/${pid}?after=${lastAlert}`);
    if (!list.length) return;
    lastAlert = list[list.length - 1].index;
    const a = list[list.length - 1];
    alertScheme = a.scheme_id;
    $("alert-text").textContent = L.alertText(profile.name || "", a.scheme_name);
    $("alert").hidden = false;

    // Attach click listeners immediately so buttons work even while speaking
    let alertDone;
    const alertPromise = new Promise((r) => { alertDone = r; });
    $("alert-yes").onclick = () => { stopSpeaking(); alertDone("yes"); };
    $("alert-no").onclick = () => { stopSpeaking(); alertDone("no"); };

    await speak($("alert-text").textContent);
    const ans = await Promise.race([getAnswer(), alertPromise]);
    $("alert").hidden = true; pending = null;
    try { rec && rec.abort(); } catch (e) { }
    const yn = await post("/parse", { field: "confirm", text: ans });
    const id = alertScheme; alertScheme = null;
    if (yn.value === true) {
      await loadResults();
      const s = current.find((x) => x.id === id);
      if (s) openGuide(s);
    }
  } catch (e) {
    alertScheme = null;
    $("alert").hidden = true;
  }
}
setInterval(pollAlerts, 3000);

// ---------- demo mode ----------
$("btn-demo").onclick = async () => {
  abortOnboarding();
  profile = { name: "Lakshmi", age: 40, gender: "female", state: "Telangana", occupation: "artisan", income: 120000, land_acres: 0, widow: false, disability: false };
  try {
    await saveProfile();
  } catch (e) {
    console.error("Demo profile save failed", e);
  }
};

// ---------- admin ----------
const csv = (v) => v.split(",").map((x) => x.trim()).filter(Boolean);
function route() {
  if (location.hash === "#admin") {
    abortOnboarding();
    show("screen-admin");
    api("/status").then((s) => ($("llm-status").textContent = s.llm_enabled ? "AI extraction is on." : "AI key not set. Rule extraction uses basic pattern parsing.")).catch(() => { });
  } else if (!$("screen-admin").hidden) show(pid ? "screen-results" : "screen-lang");
}
window.addEventListener("hashchange", route);

$("ad-extract").onclick = async () => {
  try {
    $("ad-note").textContent = "Extracting rules…";
    const r = await post("/extract", { text: $("ad-text").value });
    const x = r.rules;
    $("ad-gender").value = x.gender || ""; $("ad-agemin").value = x.age_min ?? ""; $("ad-agemax").value = x.age_max ?? "";
    $("ad-income").value = x.income_max ?? ""; $("ad-occ").value = (x.occupations || []).join(", "); $("ad-states").value = (x.states || []).join(", ");
    $("ad-note").textContent = (r.note || "Rules extracted.") + " Review them before adding.";
  } catch (e) {
    $("ad-note").textContent = "Could not extract rules. Check server connection.";
  }
};

$("ad-add").onclick = async () => {
  try {
    const rules = {};
    if ($("ad-gender").value) rules.gender = $("ad-gender").value;
    if ($("ad-agemin").value) rules.age_min = +$("ad-agemin").value;
    if ($("ad-agemax").value) rules.age_max = +$("ad-agemax").value;
    if ($("ad-income").value) rules.income_max = +$("ad-income").value;
    if ($("ad-occ").value) rules.occupations = csv($("ad-occ").value);
    if ($("ad-states").value) rules.states = csv($("ad-states").value);
    if (!$("ad-name").value) return ($("ad-result").textContent = "Enter a scheme name first.");
    const r = await post("/schemes", { name: $("ad-name").value, benefit: $("ad-benefit").value || $("ad-name").value, rules, deadline: $("ad-deadline").value || null });
    $("ad-result").textContent = `Added. ${r.notified} saved user${r.notified === 1 ? "" : "s"} will hear an alert within a few seconds.`;
  } catch (e) {
    $("ad-result").textContent = "Failed to add scheme. Check server connection.";
  }
};
$("ad-reset").onclick = async () => {
  try {
    await post("/reset", {});
    $("ad-result").textContent = "Demo reset: new schemes and alerts removed.";
    lastAlert = 0;
  } catch (e) {
    $("ad-result").textContent = "Reset failed. Check server connection.";
  }
};

// ---------- boot ----------
(async function boot() {
  applyLang("en");
  if (pid) {
    try {
      const saved = await api("/profiles/" + pid);
      applyLang(saved.language || "en");
      lastAlert = saved.alerts.length;
      if (location.hash !== "#admin") { speechSynthesis.cancel(); await loadResults(true); }
    } catch (e) { localStorage.removeItem("ss_pid"); pid = null; }
  }
  route();
})();
