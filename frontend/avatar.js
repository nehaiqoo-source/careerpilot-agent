/* Asha: the agent's character. Original full-body anime-style SVG + CSS poses + optional browser voice.
   States: idle | listening | thinking | working | talking | happy | concerned */
const INK = "#2b1830", SKIN = "#f3c19d", SKIN_D = "#dd9a78";
const mirror = (s) => `<g transform="translate(420 0) scale(-1 1)">${s}</g>`;

/* Sleeved arm: outline, cloth, shade, then shirt cuff at the wrist */
const arm = (d, cuff) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="37" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${d}" fill="none" stroke="#1d9a92" stroke-width="31" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${d}" fill="none" stroke="#157a76" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" transform="translate(-9 3)"/>
  <path d="${cuff}" fill="none" stroke="${INK}" stroke-width="33"/><path d="${cuff}" fill="none" stroke="#fff4e2" stroke-width="27"/>`;
const place = (x, y, r, s, flip) => `transform="translate(${x} ${y}) rotate(${r}) scale(${flip ? -s : s} ${s})"`;
const FINGERS = "M-8-4-12-23M-3-7-4-30M4-7 5-29M10-4 13-22M-10 6-21-5";
const openHand = (x, y, r = 0, flip = false) => `<g ${place(x, y, r, 1, flip)} stroke-linecap="round">
  <path d="${FINGERS}" stroke="${INK}" stroke-width="11.500"/><rect x="-14" y="-10" width="28" height="27" rx="10" fill="${SKIN}" stroke="${INK}" stroke-width="4"/>
  <path d="${FINGERS}" stroke="${SKIN}" stroke-width="7.500"/><path d="M-6 6q6 5 12 0" fill="none" stroke="${SKIN_D}" stroke-width="2"/></g>`;
const softHand = (x, y, r = 0, flip = false) => `<g ${place(x, y, r, 1, flip)} stroke="${INK}" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round">
  <path fill="${SKIN}" d="M-12-8C-15 4-13 16-9 26-6 34 3 35 7 28 12 18 13 4 11-8Z"/><path fill="${SKIN}" d="M-11-2C-19 4-19 14-15 19-11 17-10 12-8 8"/><path fill="none" stroke-width="1.600" d="M-3 14v14M3 14v14"/></g>`;
const fist = (x, y, r = 0, flip = false) => `<g ${place(x, y, r, 1, flip)} stroke="${INK}" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round">
  <path fill="${SKIN}" d="M-14-9q0-8 8-8h13q8 0 8 8v13q0 11-10 11H-4q-10 0-10-11Z"/><path fill="none" stroke-width="1.700" d="M-6-16v12M1-16v12M8-16v12"/><path fill="${SKIN}" d="M-13 2Q-2-7 7 0q2 7-6 7-7-2-13 2"/></g>`;

const L_DOWN = arm("M166 274C150 318 144 356 145 392L149 440", "M148 434L149 446") + softHand(150, 458, 0, true);
const POSES = {
  idle: L_DOWN + arm("M254 274C288 306 310 344 303 366L272 398", "M278 392L270 400") + fist(260, 409, 50),
  talking: L_DOWN + `<g class="wave">${arm("M254 274C276 314 292 342 302 350L334 304", "M329 311L336 301")}${openHand(345, 284, 24)}</g>`,
  listening: L_DOWN + arm("M254 274C292 312 316 330 312 340L300 222", "M301 231L299.500 217") + openHand(296, 196, -14),
  thinking: arm("M166 274C142 320 136 362 158 378L232 374", "M226 374L240 374") + softHand(250, 374, -90) +
    arm("M254 274C282 314 292 350 278 366L246 262", "M249 271L245 258") + fist(239, 238, -14) +
    `<path d="M231 230L224 211" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><path d="M231 230L224 211" stroke="${SKIN}" stroke-width="7" stroke-linecap="round"/>`,
  working: arm("M166 274C142 318 134 356 148 382L160 378", "M154 381L164 376") + arm("M254 274C278 318 286 356 272 382L260 378", "M266 381L256 376") +
    `<g transform="rotate(-3 210 352)"><rect x="160" y="312" width="100" height="74" rx="9" fill="#312a55" stroke="${INK}" stroke-width="3"/><rect x="167" y="319" width="86" height="60" rx="5" fill="#453c78"/><path fill="#f5b53d" d="M210 333l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1Z"/></g>` +
    fist(164, 372, 80, true) + fist(256, 372, -80),
  happy: `<g class="cheer">${arm("M166 274C130 296 100 290 92 266L90 206", "M90 214L90 200")}${fist(90, 184, 0, true)}${arm("M254 274C290 296 320 290 328 266L330 206", "M330 214L330 200")}${fist(330, 184)}</g>`,
  concerned: arm("M166 274C138 322 136 350 154 352L186 332", "M181 335L191 329") + softHand(202, 322, -120) +
    arm("M254 274C284 318 302 340 312 346L322 290", "M321 298L323 284") + openHand(325, 266, 6),
};

const eye = `<path fill="#fff" d="M167 158C169 138 199 136 202 156 203 171 195 178 185 178 174 178 167 170 167 158Z"/>
  <g class="a-iris"><ellipse cx="186" cy="159" rx="11.500" ry="16" fill="url(#ashaIris)" stroke="#5a2a1c" stroke-width="1.500"/><ellipse cx="186" cy="158" rx="5" ry="8" fill="#32120f"/></g>
  <path fill="${INK}" d="M157 149 166 152C172 133 195 132 204 153 192 143 177 144 169 158L163 160 165 155Z"/>
  <path fill="none" stroke="${INK}" stroke-width="1.800" stroke-linecap="round" d="M176 179q9 3 17-1M172 139q12-9 25-2"/>`;
const shine = (x) => `<g class="a-iris"><ellipse cx="${x - 4}" cy="151" rx="4" ry="5" fill="#fff"/><circle cx="${x + 5}" cy="167" r="2.400" fill="#fff" opacity=".9"/></g>`;
const sideLock = `<path fill="url(#ashaHair)" stroke="${INK}" stroke-width="3" stroke-linejoin="round" d="M152 116C138 160 146 214 134 280 152 266 164 228 162 194 160 168 160 150 166 130Z"/>`;
const jhumka = `<g class="a-jhumka" stroke="${INK}" stroke-width="1.500"><circle cx="158" cy="186" r="3.500" fill="#ffd76b"/><path fill="#f5b53d" d="M151 200q7-15 14 0Z"/><path stroke="#f5b53d" stroke-width="2.500" d="M153 203v3M158 203v4M163 203v3"/></g>`;
const petals = [0, 72, 144, 216, 288].map((r) => `<ellipse cx="0" cy="-8" rx="5.500" ry="7.500" transform="rotate(${r})" fill="#ffb52e" stroke="${INK}" stroke-width="1.800"/>`).join("");

const BACK_HAIR = `<path class="a-hairback" fill="url(#ashaHair)" stroke="${INK}" stroke-width="3" stroke-linejoin="round" d="M210 50C124 46 116 124 124 200 128 276 88 330 100 448 116 440 122 430 126 418 130 440 140 452 154 458 152 440 156 426 162 412H258C264 426 268 440 266 458 280 452 290 440 294 418 298 430 304 440 320 448 332 330 292 276 296 200 304 124 296 46 210 50Z"/>`;
const HEAD = `<g class="a-head">
  <path fill="${SKIN}" stroke="${INK}" stroke-width="3" d="M154 130C150 170 164 192 184 206 198 216 206 219 210 219 214 219 222 216 236 206 256 192 270 170 266 130 262 86 158 86 154 130Z"/>
  <path fill="${SKIN_D}" opacity=".55" d="M157 122C180 146 200 130 212 112 226 130 250 134 263 122 262 88 158 88 157 122Z"/>
  <g fill="#f0786e" opacity=".4"><ellipse cx="172" cy="186" rx="11" ry="5"/><ellipse cx="248" cy="186" rx="11" ry="5"/></g>
  <g class="e-open">${eye}${mirror(eye)}${shine(186)}${shine(234)}</g>
  <g class="e-shut" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"><path d="M167 164q17-20 35 0M218 164q18-20 35 0"/></g>
  <path fill="none" stroke="#b86f55" stroke-width="2.200" stroke-linecap="round" d="M211 180l-3 6 4 1"/>
  <path class="m m-smile" fill="none" stroke="#8a3340" stroke-width="3" stroke-linecap="round" d="M199 197q11 9 22 0"/>
  <g class="m m-talk" stroke="${INK}" stroke-width="2"><path fill="#8d2f39" d="M200 194q10-3 20 0 0 17-10 17t-10-17Z"/><path fill="#f58a8a" stroke="none" d="M204 206q6-5 12 0-6 6-12 0Z"/></g>
  <g class="m m-happy" stroke="${INK}" stroke-width="2"><path fill="#8d2f39" d="M196 192q14 4 28 0-2 20-14 20t-14-20Z"/><path fill="#fff" stroke="none" d="M199 194q11 3 22 0l-1 4q-10 2-20 0Z"/><path fill="#f58a8a" stroke="none" d="M203 207q7-5 14 0-7 6-14 0Z"/></g>
  <path class="m m-think" fill="none" stroke="#8a3340" stroke-width="3" stroke-linecap="round" d="M203 200q7 2 13-2"/>
  <path class="m m-concern" fill="none" stroke="#8a3340" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M199 202q5-7 10-2t11-2"/>
  ${sideLock}${mirror(sideLock)}${jhumka}${mirror(jhumka)}
  <path fill="url(#ashaHair)" stroke="${INK}" stroke-width="3" stroke-linejoin="round" d="M146 156C126 96 158 50 212 50 266 50 294 98 274 156 274 138 268 124 260 114 260 128 256 138 250 146 248 126 240 112 226 100 222 118 206 132 184 140 192 128 195 118 195 108 184 128 170 140 158 146 152 148 148 150 146 156Z"/>
  <path fill="url(#ashaHair)" stroke="${INK}" stroke-width="3" stroke-linejoin="round" d="M208 53C198 34 214 18 236 26 222 28 217 38 224 53"/>
  <path fill="#a678bd" opacity=".75" d="M158 98C178 72 238 68 262 94L252 91 248 99 238 86 230 93 218 82 206 93 196 85 186 98 178 90 170 101Z"/>
  <g class="a-brows" fill="none" stroke="#4a2747" stroke-width="3.500" stroke-linecap="round"><path class="a-brow-l" d="M169 130q15-9 31-3"/><path class="a-brow-r" d="M220 127q16-6 31 3"/></g>
  <g transform="translate(263 102) rotate(15)">${petals}<circle r="4" fill="#e2552f" stroke="${INK}" stroke-width="1.500"/></g>
</g>`;

const jacket = `<path fill="#1d9a92" stroke="${INK}" stroke-width="3" stroke-linejoin="round" d="M190 244 154 256C142 290 160 338 158 376L150 432 194 440C200 380 192 316 198 284Z"/>
  <path fill="#157a76" d="M157 300C164 340 166 380 160 431L152 430 160 376C161 350 156 320 157 300Z"/>
  <path fill="#157a76" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round" d="M189 242 168 252 178 276 168 284 196 328 198 284Z"/><path stroke="#f5b53d" stroke-width="4" d="M152 426 193 434"/>`;
const ASHA_FULL = `
<svg class="asha-svg" viewBox="20 10 380 815" role="img" aria-label="Asha, the AI career guide">
  <ellipse cx="210" cy="800" rx="112" ry="13" fill="#b86a00" opacity=".55"/>
  <g class="a-upper">${BACK_HAIR}</g>
  <g transform="translate(0 75) scale(1 .81)">
  <path fill="#312a55" stroke="${INK}" stroke-width="3" stroke-linejoin="round" d="M172 396C156 424 146 452 148 486 150 580 160 690 164 846H204C204 730 206 630 210 530 214 630 216 730 216 846H256C260 690 270 580 272 486 274 452 264 424 248 396Z"/>
  <path fill="#231d40" d="M196 480C204 520 206 560 204 620L200 844H190C194 720 196 600 196 480ZM258 480C260 600 250 720 244 844H254C258 690 268 580 270 486Z"/>
  <path fill="none" stroke="#5a4f92" stroke-width="2.500" stroke-linecap="round" d="M172 500C174 620 178 740 180 838M234 500C234 620 232 740 232 838"/>
  <g stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path id="b" fill="#7a3f34" d="M162 838H206L207 884Q208 894 198 894H150Q140 894 142 884C146 872 162 872 162 838Z"/><path fill="#7a3f34" d="M258 838H214L213 884Q212 894 222 894H270Q280 894 278 884C274 872 258 872 258 838Z"/></g>
  <path stroke="#f5b53d" stroke-width="4" d="M164 848H205M215 848H256"/><path stroke="#4c231f" stroke-width="5" d="M144 891H206M214 891H276"/>
  </g>
  <g class="a-upper">
    <path fill="#fff4e2" stroke="${INK}" stroke-width="3" d="M176 250C178 300 170 350 168 414H252C250 350 242 300 244 250L228 238H192Z"/>
    <path fill="none" stroke="#dcc9ae" stroke-width="2.500" d="M210 300V410M180 396h60"/><path fill="#4c231f" stroke="${INK}" stroke-width="2" d="M167 402H253V416H167Z"/><rect x="201" y="400" width="18" height="18" rx="3" fill="#f5b53d" stroke="${INK}" stroke-width="2"/>
    <path fill="${SKIN}" stroke="${INK}" stroke-width="3" d="M194 200V240Q210 262 226 240V200Z"/><path fill="${SKIN_D}" d="M196 210Q210 232 224 210V224Q210 244 196 226Z"/>
    ${jacket}${mirror(jacket)}
    <g class="a-tail"><path fill="#f5a62d" stroke="${INK}" stroke-width="3" stroke-linejoin="round" d="M222 258C240 300 230 330 246 374L216 382C218 336 208 306 206 266Z"/><path fill="none" stroke="#e2552f" stroke-width="3" stroke-linecap="round" d="M220 360l22-5M221 368l23-5"/></g>
    <g stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path fill="#ffbe45" d="M184 232C198 254 222 254 236 232L250 246C236 282 184 282 170 246Z"/></g>
    <path fill="none" stroke="#e2552f" stroke-width="3" stroke-linecap="round" d="M178 248C196 272 224 272 242 248"/>
    ${HEAD}
    ${Object.entries(POSES).map(([k, v]) => `<g class="pose p-${k}">${v}</g>`).join("")}
    <g class="fx fx-thinking" fill="#5a3163"><circle cx="300" cy="98" r="6"/><circle cx="322" cy="76" r="9"/><circle cx="352" cy="48" r="13"/></g>
    <g class="fx fx-listening" fill="none" stroke="#0f716b" stroke-width="5" stroke-linecap="round"><path d="M330 170q14 18 0 38"/><path d="M345 158q24 30 0 62"/><path d="M360 146q34 42 0 86"/></g>
    <path class="fx fx-concerned" fill="#8fd6ff" stroke="${INK}" stroke-width="2.500" d="M296 88q15 23 0 29-15-6 0-29Z"/>
    <g class="fx fx-happy" fill="#fff"><path d="M68 96l6 17 17 6-17 6-6 17-6-17-17-6 17-6ZM352 76l7 20 20 7-20 7-7 20-7-20-20-7 20-7ZM118 44l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z"/></g>
  </g>
</svg>`.replace(' id="b"', "");
const ASHA_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <linearGradient id="ashaHair" gradientUnits="userSpaceOnUse" x1="0" y1="50" x2="0" y2="450"><stop offset="0" stop-color="#5a3163"/><stop offset=".55" stop-color="#6b3a72"/><stop offset="1" stop-color="#e0697f"/></linearGradient>
  <linearGradient id="ashaIris" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a341c"/><stop offset=".6" stop-color="#d9822b"/><stop offset="1" stop-color="#ffd27a"/></linearGradient></defs></svg>`;
/* Small static portrait next to each message */
const ASHA_SVG = `<svg class="asha-mini" viewBox="112 24 196 196" aria-hidden="true"><rect x="112" y="24" width="196" height="196" fill="#ffc861"/>${BACK_HAIR}${HEAD}</svg>`;

const Asha = (() => {
  const TOOL_LINES = {
    analyze_cv: "Reading your CV line by line", update_profile: "Noting that down", search_jobs: "Looking through the job board",
    match_cv_to_job: "Comparing your CV with the job", check_cv_rewrite: "Checking I didn't invent anything",
    salary_benchmark: "Looking up the salary data", get_interview_questions: "Picking interview questions",
    score_interview_answer: "Scoring your answer", propose_application: "Preparing your application", list_applications: "Opening your tracker",
  };
  const LINES = { idle: "Ready when you are", thinking: "Let me think", talking: "Here's what I found", happy: "Done!", concerned: "Let me check that again" };
  const canSpeak = "speechSynthesis" in window;
  let voiceOn = canSpeak && localStorage.getItem("cp_voice") !== "0"; // she talks by default
  let timer = null, run = 0, changed = 0, last = "", done = () => {}, current = null;
  const el = () => document.getElementById("asha");

  function set(state, line) {
    clearTimeout(timer);
    const n = el(); if (!n) return;
    if (n.dataset.state !== state) changed = Date.now();
    n.dataset.state = state;
    n.querySelector(".asha-line").textContent = line || LINES[state] || "";
  }
  function hold(state, ms, line) { set(state, line); timer = setTimeout(() => set("idle"), ms); }

  /* Markdown -> speakable text */
  function plain(t) {
    return t.replace(/^>\s?/gm, "").replace(/\[([^\]]+)\]\(https?:[^)]+\)/g, "$1").replace(/[*`#|]/g, "").replace(/\s*\(?ACT-\w+\)?/g, "").replace(/_/g, " ")
      .replace(/\p{Extended_Pictographic}|\uFE0F/gu, "").replace(/₹\s?([\d.]+)(?:\s?-\s?([\d.]+))?/g, (_, a, b) => b ? `${a} to ${b}` : a)
      .replace(/(\d)\s?-\s?(?=\d)/g, "$1 to ").replace(/\bLPA\b/g, "lakhs a year").replace(/\bCVs\b/g, "C Vs").replace(/\bCV\b/g, "C V")
      .replace(/\bJOB-(\d+)\b/g, (_, d) => "job " + [...d].join(" ")).replace(/\s*[·→]\s*/g, ", ").replace(/(\d)\/(\d)/g, "$1 out of $2").replace(/^\s*[-•]\s*/gm, "").trim();
  }
  /* Long answers stay on screen; she says the start, plus a closing question if there is one */
  function spoken(words) {
    const parts = words.split(/\n+|(?<=[.!?।])\s+/).map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));
    const out = []; let n = 0;
    while (parts.length && n < 320) { n += parts[0].length; out.push(parts.shift()); }
    const q = parts.findLast((p) => p.includes("?"));
    if (q) out.push(q); else if (parts.length) out.push("The rest is on your screen.");
    return out;
  }
  /* Clearest first. Natural-sounding voices beat the old robotic ones, then an Indian accent, then any clear woman's voice. */
  const BEST = {
    hi: [/swara.*natural/i, /google/i, /lekha.*(premium|enhanced)/i, /swara|lekha|kalpana/i, /female/i],
    en: [/(neerja|ananya|aashi|kavya).*natural/i, /(veena|isha|sangeeta|tara).*(premium|enhanced)/i, /neerja|heera|veena|isha|sangeeta|tara|aditi|raveena/i,
      /(ava|zoe|allison|samantha|serena).*(premium|enhanced)/i, /(aria|jenny).*natural/i, /samantha|google us english/i, /google uk english female|zira|female/i],
  };
  const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|grand(ma|pa)|eddy|flo\b|reed|rocko|sandy|shelley/i;
  const SPEEDS = { slow: .8, normal: .92, fast: 1.06 };
  const code = (lang) => lang.slice(0, 2);
  const tag = (v) => v.lang.replace("_", "-");
  function voicesFor(lang) {
    const rank = (v) => { const i = BEST[code(lang)].findIndex((re) => re.test(v.name)); return i < 0 ? 99 : i; };
    return speechSynthesis.getVoices().filter((v) => code(tag(v)) === code(lang) && !NOVELTY.test(v.name))
      .sort((a, b) => rank(a) - rank(b) || (tag(b) === lang) - (tag(a) === lang));
  }
  function pickVoice(lang) {
    const all = voicesFor(lang), mine = localStorage.getItem("cp_voice_" + code(lang));
    return all.find((v) => v.voiceURI === mine) || all[0] || null;
  }
  const rate = () => SPEEDS[localStorage.getItem("cp_speed")] || SPEEDS.normal;
  function stop() { run++; if (canSpeak) speechSynthesis.cancel(); }

  /* Let the previous pose be seen for a moment, even when a tool answers instantly */
  function say(text, speech) {
    if (speech) text = speech; // a short spoken version, when the agent supplies one
    stop(); clearTimeout(timer); last = text;
    timer = setTimeout(() => speak(text), Math.max(0, 900 - (Date.now() - changed)));
  }
  function speak(text) {
    const words = plain(text);
    if (!voiceOn) { hold("talking", Math.min(6000, 1200 + words.length * 12)); return; }
    const me = run;
    // Devanagari or Hinglish -> Hindi voice; otherwise English
    const hinglish = (words.match(/\b(hai|hain|hoon|aap|aapka|aapki|aapke|mein|nahi|kya|kar|karo|liye|raha|rahi|sakti|chahiye|aur)\b/gi) || []).length;
    const lang = /[\u0900-\u097F]/.test(words) || hinglish >= 3 ? "hi-IN" : "en-IN";
    const parts = spoken(words);
    let offline = false;
    const next = () => {
      if (me !== run) return;
      const p = parts.shift();
      if (!p) { set("idle"); return done(); }
      const u = new SpeechSynthesisUtterance(p);
      u.lang = lang;
      const v = offline ? voicesFor(lang).find((x) => x.localService) : pickVoice(lang); if (v) { u.voice = v; u.lang = tag(v); }
      u.rate = rate();
      // some browsers drop onend, so a watchdog moves on
      let moved = false;
      const go = () => { if (!moved) { moved = true; clearTimeout(dog); setTimeout(next, parts.length ? 220 : 0); } }; // a breath between sentences
      const dog = setTimeout(() => { if (me === run) speechSynthesis.cancel(); go(); }, 5000 + p.length * 170);
      u.onend = go;
      u.onerror = (e) => {
        // an internet voice with no connection: say the same sentence with a voice on this device
        if (!offline && v && !v.localService && me === run && !moved && /network|synthesis|unavailable/.test(e.error)) { offline = true; parts.unshift(p); }
        go();
      };
      current = u; // keep a reference, or Chrome may garbage-collect it mid-sentence
      set("talking");
      speechSynthesis.speak(u);
    };
    next();
  }

  function renderVoiceBtn() {
    const b = document.getElementById("voice");
    if (!canSpeak) { b.hidden = true; return; }
    b.innerHTML = voiceOn ? icon("sound") + "Voice on" : icon("mute") + "Voice off";
    b.setAttribute("aria-pressed", String(voiceOn));
  }
  function voice(v) {
    voiceOn = v && canSpeak;
    localStorage.setItem("cp_voice", voiceOn ? "1" : "0");
    renderVoiceBtn();
  }
  /* Pick her voice and speed, and hear it straight away */
  const SAMPLE = { hi: "नमस्ते, मैं आशा हूँ। आपकी सीवी, जॉब और इंटरव्यू में मदद करूँगी। क्या मेरी आवाज़ साफ़ आ रही है?", en: "Hi, I'm Asha. I can help with your CV, jobs and interviews. Is my voice clear?" };
  function voiceSettings() {
    const box = document.getElementById("voice-box"), open = document.getElementById("voice-set");
    open.hidden = false;
    const LANG = { hi: "hi-IN", en: "en-IN" };
    const accent = { "en-IN": "Indian", "en-US": "American", "en-GB": "British", "en-AU": "Australian", "en-IE": "Irish", "en-ZA": "South African" };
    const fill = () => {
      for (const k of ["hi", "en"]) {
        const now = pickVoice(LANG[k]), list = voicesFor(LANG[k]);
        const sel = box.querySelector(`[name="${k}"]`);
        sel.innerHTML = list.map((v) => `<option value="${esc(v.voiceURI)}"${v === now ? " selected" : ""}>${esc(v.name.replace(/^Microsoft /, "").replace(/ Online \(Natural\).*| - .*$/, ""))}${accent[tag(v)] ? `, ${accent[tag(v)]}` : ""}${v.localService ? "" : " (online)"}</option>`).join("") || "<option>No voice on this device</option>";
        sel.disabled = !list.length;
        box.querySelector(`[data-hear="${k}"]`).disabled = !list.length;
      }
      const s = SPEEDS[localStorage.getItem("cp_speed")] ? localStorage.getItem("cp_speed") : "normal";
      box.querySelector(`[name="speed"][value="${s}"]`).checked = true;
    };
    const hear = (k) => { if (!voiceOn) voice(true); say(SAMPLE[k]); };
    let lastLang = "hi";
    speechSynthesis.addEventListener?.("voiceschanged", () => { if (box.open) fill(); });
    open.addEventListener("click", () => { fill(); box.showModal(); });
    box.addEventListener("change", (e) => {
      if (e.target.name === "speed") localStorage.setItem("cp_speed", e.target.value);
      else { lastLang = e.target.name; localStorage.setItem("cp_voice_" + lastLang, e.target.value); }
      hear(lastLang);
    });
    box.addEventListener("click", (e) => {
      const b = e.target.closest("[data-hear]");
      if (b) hear(lastLang = b.dataset.hear);
      else if (e.target === box) box.close();
    });
    box.addEventListener("close", () => { if (last === SAMPLE.hi || last === SAMPLE.en) { stop(); clearTimeout(timer); set("idle"); last = ""; } });
  }
  function init() {
    document.body.insertAdjacentHTML("afterbegin", ASHA_DEFS);
    document.querySelectorAll("[data-asha]").forEach((n) => { n.innerHTML = n.dataset.asha === "full" ? ASHA_FULL : ASHA_SVG; });
    const petals = (n, rx, ry, y, c) => Array.from({ length: n }, (_, i) => `<ellipse class="${c}" cx="0" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${360 * i / n})"/>`).join("");
    document.querySelector(".bloom").innerHTML = petals(14, 17, 34, -62, "p1") + petals(10, 16, 28, -32, "p2");
    if (canSpeak) { speechSynthesis.getVoices(); voiceSettings(); } // the first call starts loading the voice list
    renderVoiceBtn();
    document.getElementById("voice").addEventListener("click", () => {
      voice(!voiceOn);
      if (voiceOn) say("Hi, I'm Asha. I'll read my answers aloud."); else { stop(); set("idle"); }
    });
    set("idle");
  }
  return { init, pickVoice, voicesFor, spoken, plain, voice, repeat: () => say(last || "I haven't said anything yet."), onDone: (f) => { done = f; }, set, hold, say, stop, tool: (name) => set("working", TOOL_LINES[name] || "Working on it") };
})();
Asha.init();
