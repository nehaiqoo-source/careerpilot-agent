/* Asha, alive: reactions to the chat, playful touch, and idle acts. Loads after avatar.js; needs asha-live.css.
   - reactionFor(): pure and deterministic, no model call. Tool results first, the person's words second.
   - AshaLive: draws ONE expression at a time into slots inside the same SVG, so eyes or mouths can never overlap.
   App states (listening, thinking, working, talking) always win over play. Everything here is decoration. */

/* ============================== 1. Which reaction fits ============================== */
const reactionFor = (() => {
  const LINES = {
    starry: ["That's a strong match", "Ye to zabardast match hai", "यह तो शानदार मेल है"],
    glad: ["This looks good", "Ye achha lag raha hai", "यह अच्छा लग रहा है"],
    encourage: ["We can work on this", "Hum ispe kaam karenge", "हम इस पर काम करेंगे"],
    proud: ["I'm proud of that answer", "Bahut badhiya jawab", "बहुत बढ़िया जवाब"],
    support: ["It's okay, we'll practise", "Koi baat nahi, sath me karenge", "कोई बात नहीं, साथ में करेंगे"],
    cheer: ["Yes! So happy for you", "Wah! Bahut khushi hui", "वाह! बहुत खुशी हुई"],
    shy: ["Aww, you're welcome", "Are, aapka swagat hai", "अरे, आपका स्वागत है"],
    caring: ["It's okay, I'm with you", "Ghabraiye mat, main hoon na", "घबराइए मत, मैं हूँ ना"],
    sad: ["I'm sorry. That hurts", "Sun ke bura laga", "सुनकर बुरा लगा"],
    laugh: ["Haha, good one", "Haha, mazedaar", "हाहा, मज़ेदार"],
    concerned: ["Let me be careful here", "Main dhyan se dekhti hoon", "मैं ध्यान से देखती हूँ"],
  };
  const SPECIAL = { // a better line than the face's usual one
    approved: ["Added to your tracker", "Tracker me jod diya", "ट्रैकर में जोड़ दिया"],
    error: ["Something went wrong", "Kuch gadbad ho gayi", "कुछ गड़बड़ हो गई"],
    nothing: ["Nothing yet, we'll keep looking", "Abhi nahi mila, aur dekhenge", "अभी नहीं मिला, और देखेंगे"],
    calm: ["Good, let's do this", "Badhiya, chaliye karte hain", "बढ़िया, चलिए करते हैं"],
    hello: ["Hello! Good to see you", "Namaste! Achha laga", "नमस्ते! अच्छा लगा"],
    nextOne: ["There is hope in here", "Yahan umeed hai", "यहाँ उम्मीद है"],
    solid: ["Good, and it can be better", "Achha hai, aur behtar hoga", "अच्छा है, और बेहतर होगा"],
    sorry: ["Sorry about that", "Iske liye maaf kijiye", "इसके लिए माफ़ कीजिए"],
  };

  const NO = "(?:nahi|nahin|nhi|nai|na|not|never|नहीं|नही|ना)";
  /* Bad outcomes that contain their own "not": checked before negation is looked at */
  const LOST = new RegExp([
    `\\b(?:naukri|job|offer|interview|selection|select|selected|shortlist|shortlisted|call)\\s+(?:abhi\\s+|tak\\s+|bhi\\s+|hi\\s+|letter\\s+)*${NO}\\s+(?:mil|hu|ho|aa|lag)`,
    "\\b(?:not|never|wasn't|weren't|isn't)\\s+(?:been\\s+|get\\s+|got\\s+)?(?:selected|shortlisted|hired)\\b",
    "\\b(?:didn't|did not|couldn't|could not|don't|can't|cannot|haven't|never)\\s+(?:get|got|gotten|find|found|land|clear|cleared|crack|cracked|pass)\\s+(?:\\S+\\s+){0,3}(?:job|jobs|offer|offers|interview|interviews|role|round|selected|work)\\b",
    "\\bno (?:offers?|interview calls?|calls?|jobs?|reply|replies|response)\\b", "(?:haven't|didn't|never) (?:heard|hear) back", "\\bghosted\\b",
    "(?:नौकरी|जॉब|ऑफर|सेलेक्शन|सिलेक्शन|चयन|सेलेक्ट|सिलेक्ट)\\s+(?:भी\\s+|अभी\\s+|तक\\s+|ही\\s+)*(?:नहीं|नही)\\s+(?:मिल|हु|हो)",
  ].join("|"));
  const HURT = /\breject(?:ed|ion|ions)?\b|\bri?ject\b|\bni+ka+l\s+(?:di?ya|dia|diye)\b|\bfired me\b|\b(?:got|was|been|am|getting|get) (?:fired|sacked|terminated)\b|\blaid off\b|\blay ?offs?\b|\blost my job\b|\b(?:naukri|job)\s+(?:chali|chhoot|chhut|chut|choot)\b|\bfail(?:ed)?\s+(?:(?:my|the|an|in|another|every|all|of|last|final)\s+)*(?:interview|exam|round|test)|\bfail ho ga|\b(?:interview|round|exam)\s+(?:\S+\s+)?(?:went (?:bad|badly|terribl\w+|wrong|horribl\w+)|kharab|bekar|fail)|\bdepress(?:ed|ing)\b|\bsad\b|\bupset\b|\bheartbroken\b|\budaas\b|\budas\b|\bdukhi\b|\bcrying\b|\bcried\b|\bro raha\b|\bro rahi\b|\bhopeless\b|\bgiv(?:e|ing) up\b|\bhaar ga|\bhar gay[ai]\b|\bdemotivat\w+|\bburn(?:t|ed) out\b|\b(?:thak|toot|tut)\s+(?:ga|gyi|gya|chuk)\w*|\bhimmat\s+(?:toot|tut|haar|nahi)\w*|\b(?:mujhse|mujhe|mere se|humse)\s+(?:ab\s+)?(?:nahi|nhi|nahin)\s+(?:hoga|ho pa\w+|ho payega|hone wala)|मुझसे\s+(?:नहीं|नही)\s+हो|थक\s+ग|हिम्मत\s+(?:टूट|हार)|\bworthless\b|\bi am useless\b|\bi'm useless\b|रिजेक्ट|निकाल\s+दिया|नौकरी\s+(?:चली|छूट)|फेल\s+हो|दुखी|उदास|रो\s+रह|हार\s+ग|निराश|[\u{1F62D}\u{1F622}\u{1F494}\u{1F61E}]/gu;
  const FEAR = /\bnervous\b|\banxious\b|\banxiety\b|\bscared\b|\bafraid\b|\bscary\b|\bworr(?:y|ied|ying)\b|(?<!\b(?:less|low|no|handle|handling)[- ])\bstress(?:ed|ful)?\b(?![- ]?test)|\btension\b|\bpanic(?:king)?\b|\boverwhelmed\b|\bfreak(?:ing|ed) out\b|\bkya hoga mera\b|\bconfidence\s+(?:nahi|nhi|kam|low|gaya)\b|\bterrified\b|\bdar+\b|\bghabra\w*|\bghabhra\w*|\bpareshan\w*|\bchinta\b|डर|घबरा|चिंता|चिन्ता|टेंशन|टेन्शन|नर्वस|परेशान|तनाव|[\u{1F630}\u{1F628}\u{1F61F}\u{1F625}]/gu;
  const CROSS = /\bthanks for nothing\b|\byou(?:'re| are)? (?:\S+ )?(?:useless|wrong|bad|terrible|stupid|dumb)\b|\bbakwas\b|\bbekar ho\b|\bgalat (?:hai|bata|bola|jawab)|\b(?:wrong|bad) answer\b|\bnot (?:helpful|funny|a joke)\b|\bdoesn't (?:work|help)\b|बकवास|गलत\s+(?:है|बता|जवाब)/gu;
  const WON = /(?<!you )\b(?:got|received|landed|bagged)\s+(?!any\b|some\b)(?:\S+\s+){0,2}(?:job|offer)\b(?! (?:description|post|link|search|interview|alert))|\bi(?: have|'ve got) (?:an?|the) (?:job )?offer\b(?! letter format)|\bgot (?:selected|hired|shortlisted|promoted)\b|\bi(?:'m| am| was) (?:selected|hired|shortlisted|promoted)\b|\b(?:cleared|cracked|aced|passed)\s+(?:\S+\s+){0,2}(?:interview|round|exam|test)\b|\binterview (?:went|gaya|was) (?:\S+ )?(?:well|great|good|awesome|badhiya|achha|accha|acha)\b|\b(?:select|selection|shortlist|selected)\s+ho\s+ga|\b(?:naukri|job|offer)\s+(?:letter\s+)?mil\s+(?:ga|gyi|gya)|(?:नौकरी|जॉब|ऑफर)\s+(?:लेटर\s+)?मिल\s+ग|(?:सेलेक्ट|सिलेक्ट|सेलेक्शन|सिलेक्शन|चयन)\s+हो\s+ग|[\u{1F389}\u{1F973}]/gu;
  const THANKS = /\bthank(?:s| you| u|you)\b|\bthnx\b|\bthx\b|\btysm\b|\bshukri?ya+\b|\bdhanya?wad\b|\bdhanya?va+d\b|\byou(?:'re| are) (?:\S+ )?(?:great|amazing|awesome|the best|cute|sweet|lovely|helpful|kind)\b|\b(?:love|like) you\b|\b(?:aap|tum) (?:\S+ )?(?:achhi|acchi|achi|best|pyaari|pyari|cute|sweet)\b|धन्यवाद|शुक्रिया|थैंक|थैंक्यू|[\u{1F64F}\u{2764}\u{1F970}]/gu;
  const JOKE = /\b(?:a?ha){2,}h?\b|\b(?:he){2,}\b|\blo+l\b|\blmao\b|\brofl\b|\bjokes?\b|\bfunny\b|\bmaza+k\b|\bmaja+k\b|\bchutkul[ae]\b|\bhasao\b|हाहा|हा\s+हा|मज़ाक|मजाक|चुटकुल|[\u{1F602}\u{1F923}]/gu;
  const HELLO = /^\s*(?:hi+|hello+|hey+|hlo|namaste|namaskar|good (?:morning|evening|afternoon)|नमस्ते|नमस्कार|हैलो|हेलो)(?=\s|$)/gu;
  /* "what if they reject me" is a worry, not news */
  const MAYBE = /\b(?:if|hope|might|will (?:i|they)|avoid|want|kahin|kahi|agar|how (?:do|to|can))\b|अगर|कहीं/u;

  const norm = (t) => String(t || "").normalize("NFC").toLowerCase().replace(/[\u2018\u2019`]/g, "'").replace(/\b(did|does|do|is|was|were|have|has|could|would|should|ca|wo)nt\b/g, "$1n't").replace(/[ \t]+/g, " ");
  const clauses = (t) => t.split(/[.!?।,;:\n]+|\s(?:but|because|coz|cause|kyunki|kyuki|kyonki|lekin|magar|though|however|and|aur|लेकिन|मगर|क्योंकि|और)\s/u).map((c) => c.trim()).filter(Boolean);
  const words = (s) => s.split(/\s+/).filter(Boolean);
  const NEG_EN = /^(?:not|never|without|hardly|\S+n't|cannot|nahi|nahin|nhi|na|mat|bina|नहीं|नही|मत|बिना|ना)$/u;
  const NEG_HI = /^(?:nahi|nahin|nhi|mat|नहीं|नही|मत)$/u;
  const PRON = /^(?:i|i'm|im|main|mai|mujhe|mujhko|hum|मैं|मुझे|मुझको)$/u;
  function negated(clause, at, len) {
    const before = words(clause.slice(0, at)), after = words(clause.slice(at + len));
    if (/^(?:no|zero)$/.test(before.at(-1) || "")) return true; // "no tension"
    if (before.includes("never") && /^(?:so|this|more|such)$/.test(before.at(-1))) return false; // "never been so nervous"
    if (/\bno longer (?:\S+ )?$/.test(clause.slice(0, at))) return true;
    for (let back = 1; back <= 3 && back <= before.length; back++) {
      const i = before.length - back;
      if (!NEG_EN.test(before[i])) continue;
      if (/^(?:only|just|sirf)$/.test(before[i + 1] || "")) return false; // "not just nervous"
      if (i === 0 && NEG_HI.test(before[0]) && PRON.test(before[1] || "")) return false; // "nahi main nervous hoon"
      return true;
    }
    return after.slice(0, 2).some((w) => NEG_HI.test(w)); // Hindi puts it after: "dar nahi lag raha"
  }
  /* yes / no / null for one family of words */
  function scan(text, re) {
    let no = false;
    for (const c of clauses(text)) for (const m of c.matchAll(re)) { if (negated(c, m.index, m[0].length)) no = true; else return "yes"; }
    return no ? "no" : null;
  }

  /* What the person's words ask for: {face, hurt, special} or null */
  function fromText(raw) {
    const t = norm(raw);
    if (!t.trim()) return null;
    const won = scan(t, WON), hurt = scan(t, HURT), fear = scan(t, FEAR);
    if (hurt && MAYBE.test(t)) return { face: "caring", hurt: true };
    if (LOST.test(t) || hurt === "yes" || won === "no") return { face: "sad", hurt: true };
    if (fear === "yes") return { face: "caring", hurt: true };
    if (t.match(CROSS)) return { face: "concerned", special: "sorry" };
    if (won === "yes") return { face: "cheer" };
    if (hurt === "no" || fear === "no") return { face: "glad", special: "calm" };
    if (scan(t, THANKS) === "yes" && !/\bno,? (?:thanks|thank you)\b/.test(t)) return { face: "shy" };
    if (scan(t, JOKE) === "yes") return { face: "laugh" };
    if (t.match(HELLO)) return { face: "glad", special: "hello" };
    return null;
  }

  /* What the tools found. Each gives {face, good, special} or null */
  function fromResult({ name, result: r } = {}) {
    if (!r) return null;
    if (r.error) return { face: "concerned", special: "error", good: false };
    const low = (face, special) => ({ face, special, good: false }), high = (face, special) => ({ face, special, good: true });
    switch (name) {
      case "match_cv_to_job": return r.match_score == null ? null : r.match_score >= 75 ? high("starry") : r.match_score >= 55 ? high("glad", "solid") : low("encourage");
      case "score_interview_answer": return r.overall == null ? null : r.overall >= 4 ? high("proud") : r.overall >= 3 ? high("glad", "solid") : low("support");
      case "analyze_cv": return r.cv_health_score == null ? null : r.cv_health_score >= 75 ? high("glad") : low("encourage");
      case "search_jobs": return !(r.jobs || []).length ? low("support", "nothing") : r.jobs.some((j) => j.skill_fit_pct >= 75) ? high("glad") : null;
      case "salary_benchmark": return r.found === false ? low("support", "nothing") : null;
      case "check_cv_rewrite": return r.ok === false ? low("concerned") : null;
      case "propose_application": return r.claim_check?.ok === false ? low("concerned") : high("glad");
      default: return null;
    }
  }
  function fromResults(list) {
    let all = (list || []).map(fromResult).filter(Boolean);
    if (!all.length) return null;
    // the CV is often read only to answer something else
    const specific = (list || []).filter((x) => x.name !== "analyze_cv").map(fromResult).filter(Boolean);
    if (specific.length) all = specific;
    const bad = all.filter((x) => !x.good), good = all.filter((x) => x.good);
    if (bad.length && good.length) return { face: "encourage", good: false }; // mixed news: the kinder look
    return bad.find((x) => x.face !== "concerned") || bad[0] || good.at(-1);
  }

  const HINGLISH = /\b(?:hai|hain|hoon|hu|ho|mera|meri|mujhe|nahi|nahin|kya|kar|karo|raha|rahi|gaya|gayi|diya|mil|liye|bahut|aap|lag|mein|main|se|ko|ka|ki|shukriya|dhanyavaad|dhanyawad)\b/i;
  const lang = (t) => (/[\u0900-\u097F]/.test(t) ? 2 : HINGLISH.test(t) ? 1 : 0);

  /* {userText, toolResults: [{name, result}], replyMeta: {error, grounded, revised, approved, interview}} -> {face, line, hurt} or null */
  return function reactionFor({ userText = "", toolResults = [], replyMeta = {} } = {}) {
    const n = words(String(userText)).length;
    // pasted CVs, job posts and interview answers are content, not how the person feels
    const content = n > 60 || (replyMeta.interview && n >= 12) || toolResults.some((r) => r.name === "score_interview_answer");
    const text = content ? null : fromText(userText);
    const tools = fromResults(toolResults);
    const out = (face, special, hurt = false) => ({ face, line: (SPECIAL[special] || LINES[face])[lang(String(userText))], hurt });

    if (replyMeta.approved) return out("cheer", "approved");
    if (text?.hurt) return tools?.good ? out("encourage", "nextOne", true) : out(text.face, null, true); // never sparkle at bad news
    if (replyMeta.error) return out("concerned", "error");
    if (replyMeta.grounded === false) return out("concerned");
    if (tools && !tools.good) return out(tools.face, tools.special);
    if (text?.face === "concerned") return out("concerned", text.special);
    if (text?.face === "cheer") return out("cheer");
    if (tools) return out(tools.face, tools.special);
    return text ? out(text.face, text.special) : null;
  };
})();

/* ============================== 2. The living character ============================== */
const AshaLive = typeof document === "undefined" ? null : (() => {
  const root = document.getElementById("asha"), svg = root?.querySelector(".asha-svg");
  const head = svg?.querySelector(".a-head"), back = svg?.querySelector(".a-hairback");
  if (!head || !back) return null;
  const NS = "http://www.w3.org/2000/svg";
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const g = (cls) => { const n = document.createElementNS(NS, "g"); n.setAttribute("class", cls); return n; };

  /* ---------- 2a. expressions, drawn like the originals ---------- */
  const both = (s) => s + mirror(s), LIP = "#8a3340", ROSE = "#b92d4b", GOLD = "#ffb52e", TEAR = "#8fd6ff";
  const line = (d, w = 3, c = INK) => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
  const shape = (d, f, w = 2, c = INK) => `<path fill="${f}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" d="${d}"/>`;
  const WHITE = `<path fill="#fff" d="M167 158C169 138 199 136 202 156 203 171 195 178 185 178 174 178 167 170 167 158Z"/>`;
  const LASH = `<path fill="${INK}" d="M157 149 166 152C172 133 195 132 204 153 192 143 177 144 169 158L163 160 165 155Z"/>${line("M176 179q9 3 17-1M172 139q12-9 25-2", 1.8)}`;
  const iris = (x, y, rx = 11.5, ry = 16) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#ashaIris)" stroke="#5a2a1c" stroke-width="1.5"/><ellipse cx="${x}" cy="${y - 1}" rx="${rx * .43}" ry="${ry * .5}" fill="#32120f"/>`;
  const glint = (x, y, s = 1) => `<ellipse cx="${x - 4 * s}" cy="${y - 8 * s}" rx="${4 * s}" ry="${5 * s}" fill="#fff"/><circle cx="${x + 5 * s}" cy="${y + 8 * s}" r="${2.4 * s}" fill="#fff" opacity=".9"/>`;
  const star = (x, y, r, f = GOLD, w = 2) => shape("M" + [...Array(10)].map((_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .48 : r; return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join("L") + "Z", f, w);
  const spark = (x, y, r) => `<path fill="#fff" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round" d="M${x} ${y - r}L${x + r * .28} ${y - r * .28} ${x + r} ${y} ${x + r * .28} ${y + r * .28} ${x} ${y + r} ${x - r * .28} ${y + r * .28} ${x - r} ${y} ${x - r * .28} ${y - r * .28}Z"/>`;
  const heart = (x, y, s) => `<path fill="${ROSE}" stroke="${INK}" stroke-width="${2.5 / s}" stroke-linejoin="round" transform="translate(${x} ${y}) scale(${s})" d="M0 9C-14-1-9-12-3-11-1-11 0-8 0-7 0-8 1-11 3-11 9-12 14-1 0 9Z"/>`;
  const drop = (x, y, s) => `<path fill="${TEAR}" stroke="${INK}" stroke-width="${2 / s}" transform="translate(${x} ${y}) scale(${s})" d="M0-12q9 14 0 18-9-4 0-18Z"/>`;
  const spiral = (x, y) => { let d = ""; for (let i = 0; i <= 26; i++) { const a = i * .62, r = 1 + i * .5; d += `${i ? "L" : "M"}${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a) * 1.12).toFixed(1)}`; } return line(d, 2.6); };

  const E = {
    open: both(WHITE + `<g class="a-iris">${iris(186, 159)}</g>` + LASH) + shine(186) + shine(234),
    // sad and caring eyes: a little lower, with bigger highlights
    soft: both(WHITE + `<g class="a-iris">${iris(186, 161, 12.5, 16)}</g>` + LASH) + `<g class="a-iris">${glint(186, 160, 1.35)}</g><g class="a-iris">${glint(234, 160, 1.35)}</g>`,
    down: both(WHITE + iris(187, 167, 11, 12) + LASH) + glint(186, 166, .9) + glint(234, 166, .9),
    cross: both(WHITE + iris(194, 162, 8.5, 12) + LASH) + glint(194, 161, .8) + glint(226, 161, .8),
    wide: both(`<path fill="#fff" stroke="${INK}" stroke-width="3" d="M166 157C166 130 204 130 204 157 204 186 166 186 166 157Z"/>${iris(185, 158, 6, 8)}${line("M164 148l-7-4M168 140l-6-6", 3)}`),
    star: both(WHITE + `<ellipse cx="186" cy="159" rx="14" ry="17" fill="#7a341c"/>` + star(186, 160, 13.5, "#ffe08a", 1.6) + LASH),
    shut: both(line("M167 164q17-20 35 0", 4)),
    rest: both(line("M167 160q18 14 35 0", 4) + line("M170 165l-5 5M177 169l-3 6", 2.4)),
    squeeze: both(line("M170 148 196 160 170 171", 4.5)),
    half: both(shape("M166 159H203Q202 178 185 178 168 178 166 159Z", "#fff", 0, "none") + `<path fill="url(#ashaIris)" stroke="#5a2a1c" stroke-width="1.5" d="M174.500 159H197.500Q197 175 186 175 175 175 174.500 159Z"/><path fill="#32120f" d="M181 159H191Q190 167 186 167 182 167 181 159Z"/>` + line("M159 155 167 158H204", 5) + line("M176 179q9 3 17-1", 1.8)),
    side: both("") + [0, 50].map((x) => `<g transform="translate(${x ? 420 : 0} 0) scale(${x ? -1 : 1} 1)">${WHITE}${iris(x ? 194 : 178, 157, 10.5, 15)}${LASH}</g>`).join("") + glint(178, 157, .9) + glint(226, 157, .9),
    wink: WHITE + iris(186, 159) + LASH + shine(186) + mirror(line("M167 164q17-18 35 0", 4.5) + line("M166 164l-7-3", 3)),
    ouch: line("M170 148 196 160 170 171", 4.5) + mirror(WHITE + iris(186, 160, 8, 11) + LASH) + glint(234, 160, .7),
    dizzy: both(`<path fill="#fff" stroke="${INK}" stroke-width="3" d="M166 158C166 133 204 133 204 158 204 184 166 184 166 158Z"/>`) + spiral(185, 158) + mirror(spiral(185, 158)),
  };
  E.teary = E.soft + both(`<path fill="${TEAR}" stroke="#fff" stroke-width="1" d="M169 170Q185 178 201 170 200 182 185 182 171 182 169 170Z" opacity=".95"/>`) + `<g class="x-drip">${drop(170, 194, .7)}</g><g class="x-drip x-late">${drop(250, 194, .7)}</g>`;
  const TONGUE = (d) => `<path fill="#f58a8a" d="${d}"/>`;
  const M = {
    smile: line("M199 197q11 9 22 0", 3, LIP),
    soft: line("M202 199q8 6 16 0", 3, LIP), cat: line("M195 195q7 9 15 1 8 8 15-1", 3, LIP),
    open: shape("M199 194q11 3 22 0-1 15-11 15t-11-15Z", "#8d2f39") + TONGUE("M203 205q7-5 14 0-6 5-14 0Z"),
    laugh: shape("M192 190q18 5 36 0 0 25-18 25t-18-25Z", "#8d2f39") + `<path fill="#fff" d="M195 192q15 4 30 0l-1 5q-14 3-28 0Z"/>` + TONGUE("M200 209q10-8 20 0-9 7-20 0Z"),
    o: shape("M204 202C204 194 216 194 216 202 216 211 204 211 204 202Z", "#8d2f39"),
    tiny: shape("M206.500 201C206.500 196 213.500 196 213.500 201 213.500 206 206.500 206 206.500 201Z", "#8d2f39"),
    yawn: `<g class="x-yawn">${shape("M198 200C198 184 222 184 222 200 222 218 198 218 198 200Z", "#8d2f39", 2.5)}${TONGUE("M202 209q8-7 16 0-7 8-16 0Z")}</g>`,
    tongue: line("M196 194q14 8 28 0", 3, LIP) + shape("M204 198V206Q204 215 211 215 218 215 218 206V197Q211 200 204 198Z", "#f58a8a", 2) + line("M211 201v7", 1.5, "#c9545f"),
    pout: line("M205 202q5-6 10 0", 3, LIP) + line("M207 206q3 1.500 6 0", 1.6, LIP),
    wavy: line("M196 201q4-6 8 0t8 0 8 0 6-2", 3, LIP),
    frown: line("M200 204q10-8 20 0", 3, LIP),
    sad: line("M202 204q8-6 16 0", 3, LIP) + line("M206 209q4 1.500 8 0", 1.6, "#c07a62"),
    tremble: `<g class="x-tremble">${line("M199 204q4-6 8-1t7-1 8 2", 3, LIP)}</g>`,
    grit: shape("M197 195Q210 191 223 195 225 200 222 206 210 209 198 206 195 200 197 195Z", "#fff") + line("M198 200.500H222M204 194v12.500M210 193.500v14M216 194v12.500", 1.4),
    sneeze: shape("M194 192Q210 186 226 192 227 214 210 215 193 214 194 192Z", "#8d2f39") + TONGUE("M200 209q10-7 20 0-9 7-20 0Z"),
    gummy: shape("M198 186C204 180 208 190 214 184 222 178 226 188 232 189 238 193 229 197 231 203 233 210 222 208 219 213 214 221 208 212 202 214 194 217 195 208 189 206 182 202 192 198 190 193 190 187 195 189 198 186Z", "#ff9fb6") + shape("M205 200C205 195 215 195 215 200 215 206 205 206 205 200Z", "#8d2f39", 1.5) + line("M197 192q2-3 5-3", 2.4, "#fff"),
  };
  const B = {
    soft: both(line("M169 130q15-9 31-3", 3.5, "#4a2747")), up: both(line("M169 125q15-10 31-4", 3.5, "#4a2747")),
    worry: both(line("M170 133Q183 130 198 120", 3.5, "#4a2747")), cross: both(line("M170 122Q186 124 200 134", 4, "#4a2747")),
    flat: both(line("M170 130q15-3 30 0", 3.5, "#4a2747")), odd: line("M169 132q15-5 31 0", 3.5, "#4a2747") + mirror(line("M169 121q15-11 31-3", 3.5, "#4a2747")),
  };
  const BLUSH = `<g fill="#ee5f6b" opacity=".55"><ellipse cx="173" cy="187" rx="14" ry="7"/><ellipse cx="247" cy="187" rx="14" ry="7"/></g>${line("M165 189l4-6M172 190l4-6M179 189l3-5M241 189l3-5M247 190l4-6M254 189l4-6", 1.8, "#c9434f")}`;
  const NOTE = (x, y, s, c = "") => `<g class="x-note ${c}"><g transform="translate(${x} ${y}) scale(${s})"><path fill="none" stroke="${INK}" stroke-width="3.500" stroke-linecap="round" d="M5 10V-14q8 2 10 10"/><ellipse cx="0" cy="11" rx="6" ry="4.500" fill="${INK}"/></g></g>`;
  const Z = (x, y, s, c = "") => `<g class="x-note ${c}"><path fill="none" stroke="${INK}" stroke-width="${5 / s}" stroke-linecap="round" stroke-linejoin="round" transform="translate(${x} ${y}) scale(${s})" d="M-7-8H7L-7 8H7"/></g>`;
  const X = {
    sparks: `<g class="x-pop">${spark(112, 104, 13)}${spark(320, 78, 16)}${spark(340, 130, 9)}</g>`,
    heart: `<g class="x-float">${heart(318, 96, 1.5)}</g>`, hearts: `<g class="x-float">${heart(316, 92, 1.2)}${heart(104, 120, .9)}</g>`,
    sweat: drop(316, 104, 1.5),
    vein: `<g class="x-pop">${line("M292 62q8 8 4 18M310 60q-5 10 5 16M288 92q10-4 16 5M320 88q-11 0-11 11", 5, ROSE)}</g>`,
    confetti: `<g class="x-pop">${star(106, 92, 13)}${star(326, 70, 15)}${[[92, 140, ROSE], [128, 62, "#0f716b"], [342, 118, "#5a2a6e"], [300, 44, "#0f716b"], [348, 160, ROSE]].map(([x, y, c], i) => `<rect x="${x}" y="${y}" width="9" height="15" rx="2" fill="${c}" stroke="${INK}" stroke-width="1.800" transform="rotate(${i * 37} ${x} ${y})"/>`).join("")}</g>`,
    haha: line("M122 150l-14-8M120 168h-16M298 150l14-8M300 168h16", 4.5),
    orbit: `<g class="x-orbit">${[0, 1, 2].map((i) => `<g style="animation-delay:${-i * .6}s">${star(210, 44, 11)}</g>`).join("")}</g>`,
    ouch: line("M142 134l-13-10M138 150l-16-3M152 121l-5-14", 4.5, "#fff"),
    spray: `<g class="x-pop"><path fill="#fff" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round" d="M178 262C160 264 156 244 172 240 172 226 192 224 197 234 206 224 222 226 225 236 240 228 252 240 246 250 254 262 238 270 228 264 218 274 200 274 194 264 188 268 180 268 178 262Z"/>${drop(150, 238, .7)}${drop(270, 242, .7)}</g>`,
    puffs: line("M130 186l-13-3M131 200l-12 5M290 186l13-3M289 200l12 5", 4),
    zzz: Z(318, 112, 1) + Z(334, 82, 1.4, "x-late") + Z(354, 44, 1.9, "x-later"),
    snot: `<g class="x-snore"><circle cx="217" cy="196" r="13" fill="#c9ecff" stroke="${INK}" stroke-width="2" opacity=".92"/><path fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round" d="M209 192q2-6 7-7"/></g>`,
    notes: NOTE(318, 178, .9) + NOTE(332, 138, 1.1, "x-late") + NOTE(350, 92, 1.3, "x-later"),
    gum: `<g class="x-gum"><circle cx="210" cy="212" r="30" fill="#ff9fb6" stroke="${INK}" stroke-width="2.500"/><path fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" d="M190 204q3-11 13-15"/></g>`,
    popped: `<g class="x-pop">${line("M170 216l-16 8M176 232l-10 14M250 216l16 8M244 232l10 14M210 236v16", 4.5, ROSE)}</g>`,
    fly: `<g class="x-fly"><g transform="scale(1.35)"><g class="x-wings"><ellipse cx="-5" cy="-7" rx="4" ry="8" transform="rotate(-28)" fill="#e6f5ff" stroke="${INK}" stroke-width="1.500"/><ellipse cx="5" cy="-7" rx="4" ry="8" transform="rotate(28)" fill="#e6f5ff" stroke="${INK}" stroke-width="1.500"/></g><ellipse cx="0" cy="0" rx="5" ry="6.500" fill="${INK}"/></g></g>`,
  };
  /* face: eyes, mouth, brows, extras. tilt = small head tilt in degrees, nod = moves the head down */
  const FACES = {
    // reactions
    starry: { e: "star", m: "laugh", b: "up", x: "sparks", under: BLUSH }, glad: { e: "open", m: "open", b: "up", tilt: 2 },
    encourage: { e: "open", m: "open", b: "worry", x: "heart", tilt: -3 }, proud: { e: "shut", m: "cat", b: "up", x: "sparks", under: BLUSH, tilt: -4, nod: -3 },
    support: { e: "soft", m: "soft", b: "worry", tilt: 3 }, cheer: { e: "shut", m: "laugh", b: "up", x: "confetti", under: BLUSH },
    shy: { e: "down", m: "soft", b: "worry", x: "hearts", under: BLUSH, tilt: 6, nod: 4 }, caring: { e: "soft", m: "soft", b: "worry", x: "heart", tilt: 4 },
    sad: { e: "down", m: "sad", b: "worry", tilt: 4, nod: 4 }, laugh: { e: "shut", m: "laugh", b: "up", x: "haha" }, concerned: { e: "open", m: "frown", b: "worry", x: "sweat" },
    // touch
    wink: { e: "wink", m: "open", b: "odd", tilt: 3 }, cross: { e: "cross", m: "tiny", b: "up" }, peek: { e: "open", m: "smile", b: "up", gaze: [0, -5] }, blush: { e: "open", m: "soft", b: "soft", under: BLUSH },
    annoyed: { e: "half", m: "frown", b: "cross", x: "vein" }, ouch: { e: "ouch", m: "grit", b: "worry", x: "ouch" }, itch: { e: "rest", m: "yawn", b: "worry", nod: -5 }, sneeze: { e: "squeeze", m: "sneeze", b: "cross", x: "spray", nod: 9 },
    tongue: { e: "wink", m: "tongue", b: "odd", tilt: -3 }, puffed: { e: "half", m: "pout", b: "cross", x: "puffs", under: BLUSH, puff: 1 }, giggle: { e: "shut", m: "laugh", b: "up", x: "haha", under: BLUSH }, wow: { e: "star", m: "open", b: "up", x: "sparks" },
    stretch: { e: "wide", m: "wavy", b: "up" }, boing: { e: "squeeze", m: "grit", b: "up" }, grumpy: { e: "half", m: "pout", b: "cross", x: "vein", puff: .7 }, teary: { e: "teary", m: "tremble", b: "worry" },
    windy: { e: "squeeze", m: "wavy", b: "worry" }, dizzy: { e: "dizzy", m: "wavy", b: "worry", x: "orbit" },
    // pulled a little, then too far
    surprised: { e: "wide", m: "o", b: "up" }, strain: { e: "squeeze", m: "grit", b: "worry", x: "sweat" },
    // waking up, and looking forward to a CV
    asleep: { e: "rest", m: "soft", b: "soft", nod: 6, tilt: 3 }, waking: { e: "half", m: "soft", b: "up", nod: 2 }, eager: { e: "open", m: "open", b: "up", nod: -2 },
    shiftyL: { e: "open", m: "wavy", b: "odd", gaze: [-4.2, 0] }, shiftyR: { e: "open", m: "wavy", b: "odd", gaze: [4.2, 0] },
    // idle acts
    yawn: { e: "rest", m: "yawn", b: "up", nod: -6 }, gum: { e: "open", m: "tiny", b: "flat", x: "gum", gaze: [0, 4] }, popped: { e: "wide", m: "gummy", b: "up", x: "popped" },
    flyA: { e: "open", m: "smile", b: "up", x: "fly" }, flyB: { e: "cross", m: "tiny", b: "odd", x: "fly" }, doze: { e: "rest", m: "tiny", b: "soft", x: "zzz", x2: "snot", tilt: 5, nod: 7 }, whistle: { e: "side", m: "tiny", b: "up", x: "notes", tilt: -4 },
  };

  /* what the body does with a face: hop = a push up (minus) or down, drop = shoulders sink, bob = shakes with laughter */
  const BODY = {
    starry: { hop: -150 }, cheer: { hop: -190, bob: 3 }, wow: { hop: -130 }, glad: { hop: -80 }, proud: { hop: -70 }, eager: { hop: -60 }, encourage: { hop: -60 },
    laugh: { bob: 3.5 }, giggle: { bob: 3.5 }, sneeze: { hop: 210 }, popped: { hop: -150 }, surprised: { hop: -70 }, ouch: { hop: 90 },
    sad: { drop: 6 }, teary: { drop: 5 }, caring: { drop: 2 }, concerned: { drop: 2 }, doze: { drop: 7 }, asleep: { drop: 7 }, waking: { drop: 3 },
  };

  /* ---------- 2b. slots in the drawing ---------- */
  const lean = g("x-lean"), feat = g("x-feat"), hairLean = g("x-lean"), under = g("x-slot"), eyes = g("x-slot x-eyes"), mouth = g("x-slot x-mouth"), brows = g("x-slot x-brows"), fx = g("x-slot x-fx");
  back.before(hairLean); hairLean.append(back);
  head.before(lean);
  lean.innerHTML = `<path fill="${SKIN_D}" stroke="${INK}" stroke-width="3" d="M194 226V150H226V226"/>`; // neck, seen only when the face is pulled away
  lean.append(head);
  const firstEye = head.querySelector(".e-open"), lastMouth = [...head.querySelectorAll(".m")].at(-1);
  firstEye.before(feat);
  for (let n = feat.nextSibling; n;) { const next = n.nextSibling; feat.append(n); if (n === lastMouth) break; n = next; }
  feat.prepend(under); feat.append(eyes, mouth);
  const baseBrows = head.querySelector(".a-brows"); baseBrows.after(brows);
  lean.after(fx);
  const ghost = g("x-slot x-ghost"); fx.after(ghost);
  const uppers = [...svg.querySelectorAll(".a-upper")], poses = [...svg.querySelectorAll(".pose")], tail = svg.querySelector(".a-tail"), rings = [...head.querySelectorAll(".a-jhumka")];
  root.classList.add("x-live");
  const say = document.createElement("div"); // her playful lines: seen, not read out by screen readers
  say.className = "asha-line x-say"; say.setAttribute("aria-hidden", "true"); say.hidden = true;
  root.querySelector(".asha-line").after(say);

  /* her own copy of the hair colour, so the small portraits in the chat keep theirs */
  const HAIR = [["#5a3163", "#6b3a72", "#e0697f", "#a678bd"], ["#0f716b", "#1d9a92", "#ffd27a", "#7fd6cc"], ["#8c1c37", "#b92d4b", "#ffb52e", "#f08aa0"], ["#a85a00", "#e8960a", "#fff0a8", "#ffe08a"], ["#2b3a8c", "#4a64c8", "#b7a4ff", "#9db4ff"]];
  let hairAt = 0;
  const grad = document.getElementById("ashaHair").cloneNode(true); grad.id = "ashaHairLive"; grad.setAttribute("class", "x-hair");
  document.getElementById("ashaHair").after(grad);
  const tuft = head.querySelector('[fill="#a678bd"]'); tuft?.setAttribute("class", "x-tuft");
  [back, ...head.querySelectorAll('[fill="url(#ashaHair)"]')].forEach((n) => { n.setAttribute("fill", "url(#ashaHairLive)"); n.dataset.hair = "1"; });
  function hair(i) {
    hairAt = i % HAIR.length;
    [...grad.children].forEach((s, k) => { s.style.stopColor = HAIR[hairAt][k]; });
    if (tuft) tuft.style.fill = HAIR[hairAt][3];
  }

  /* ---------- 2c. soft body: a small spring grid bends every path of the head. Vector all the way, so no WebGL is needed ---------- */
  const COLS = 14, ROWS = 20, X0 = 60, Y0 = -10, CELL = 24, NN = COLS * ROWS, STEP = 1 / 240, REACH = 92;
  const ux = new Float32Array(NN), uy = new Float32Array(NN), vx = new Float32Array(NN), vy = new Float32Array(NN), hx = new Float32Array(NN), hy = new Float32Array(NN),
    px = new Float32Array(NN), py = new Float32Array(NN), hold = new Float32Array(NN).fill(1), grip = new Float32Array(NN);
  for (let k = 0; k < NN; k++) { // the neck hardly moves
    const x = X0 + (k % COLS) * CELL, y = Y0 + (k / COLS | 0) * CELL;
    hold[k] = 1 + 9 * Math.exp(-((x - 210) ** 2 + (y - 250) ** 2) / 1400);
  }
  let grab = null, wind = 0, windV = 0, windTo = 0, puff = 0;
  let yaw = 0, pitch = 0, swing = 0; // head turn in radians, and how far the hair trails behind it

  function step() {
    const K = 190, LINK = 1500, DAMP = 6.5;
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const k = j * COLS + i, l = i ? k - 1 : k, r = i < COLS - 1 ? k + 1 : k, u = j ? k - COLS : k, d = j < ROWS - 1 ? k + COLS : k;
      let ax = K * hold[k] * (hx[k] * puff - ux[k]) + LINK * ((ux[l] + ux[r] + ux[u] + ux[d]) / 4 - ux[k]) - DAMP * vx[k];
      let ay = K * hold[k] * (hy[k] * puff - uy[k]) + LINK * ((uy[l] + uy[r] + uy[u] + uy[d]) / 4 - uy[k]) - DAMP * vy[k];
      if (grab && grip[k] > .01) { const w = grip[k]; ax += w * (9000 * (grab.x - ux[k]) - 130 * vx[k]); ay += w * (9000 * (grab.y - uy[k]) - 130 * vy[k]); }
      px[k] = ax; py[k] = ay;
    }
    for (let k = 0; k < NN; k++) { vx[k] += px[k] * STEP; vy[k] += py[k] * STEP; ux[k] += vx[k] * STEP; uy[k] += vy[k] * STEP; }
  }
  /* Positions used for drawing. Rows and columns always stay in order, so the drawing can't fold over itself */
  function order() {
    const gap = CELL * .12;
    for (let k = 0; k < NN; k++) { px[k] = (k % COLS) * CELL + ux[k]; py[k] = (k / COLS | 0) * CELL + uy[k]; }
    for (let j = 0; j < ROWS; j++) {
      for (let i = COLS >> 1; i < COLS; i++) { const k = j * COLS + i; if (px[k] < px[k - 1] + gap) px[k] = px[k - 1] + gap; }
      for (let i = (COLS >> 1) - 1; i >= 0; i--) { const k = j * COLS + i; if (px[k] > px[k + 1] - gap) px[k] = px[k + 1] - gap; }
    }
    for (let i = 0; i < COLS; i++) for (let j = 1; j < ROWS; j++) { const k = j * COLS + i; if (py[k] < py[k - COLS] + gap) py[k] = py[k - COLS] + gap; }
    for (let k = 0; k < NN; k++) { px[k] -= (k % COLS) * CELL; py[k] -= (k / COLS | 0) * CELL; }
  }
  function kick(x, y, r, dx, dy) { // a push that travels through the jelly
    if (still.matches) return;
    for (let k = 0; k < NN; k++) { const w = Math.exp(-((X0 + (k % COLS) * CELL - x) ** 2 + (Y0 + (k / COLS | 0) * CELL - y) ** 2) / (2 * r * r)); vx[k] += dx * w; vy[k] += dy * w; }
    wake();
  }
  for (let k = 0; k < NN; k++) for (const [cx, s] of [[170, -1], [250, 1]]) { // puffed cheeks push outwards
    const x = X0 + (k % COLS) * CELL, y = Y0 + (k / COLS | 0) * CELL, w = Math.exp(-((x - cx - s * 4) ** 2 + (y - 190) ** 2) / 900);
    hx[k] += s * 20 * w; hy[k] += 5 * w;
  }

  /* Any path, circle or ellipse -> cubic curves in head coordinates */
  function curves(d) {
    const out = []; let x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, qx = 0, qy = 0, prev = "";
    const cubic = (a, b, c, e, X, Y) => {
      const n = Math.min(6, Math.max(1, Math.ceil(Math.hypot(X - x, Y - y) / 22)));
      let p = [x, y, a, b, c, e, X, Y];
      for (let i = n; i > 1; i--) { // split long curves so a small pull can bend them
        const t = 1 / i, m = (u, v) => u + (v - u) * t, ab = [m(p[0], p[2]), m(p[1], p[3])], bc = [m(p[2], p[4]), m(p[3], p[5])], cd = [m(p[4], p[6]), m(p[5], p[7])];
        const q = [m(ab[0], bc[0]), m(ab[1], bc[1])], r = [m(bc[0], cd[0]), m(bc[1], cd[1])], s = [m(q[0], r[0]), m(q[1], r[1])];
        out.push(["C", ...ab, ...q, ...s]); p = [...s, ...r, ...cd, p[6], p[7]];
      }
      out.push(["C", p[2], p[3], p[4], p[5], p[6], p[7]]); x = X; y = Y;
    };
    for (const [, c, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
      const a = (rest.match(/[-+]?(?:\d*\.\d+|\d+)/g) || []).map(Number), C = c.toUpperCase(), rel = c !== C;
      const need = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, Z: 0 }[C];
      if (need === undefined) return null; // arcs are not used in the head
      if (C === "Z") { if (Math.hypot(x - sx, y - sy) > .1) cubic(x + (sx - x) / 3, y + (sy - y) / 3, x + (sx - x) * 2 / 3, y + (sy - y) * 2 / 3, sx, sy); out.push(["Z"]); prev = "Z"; continue; }
      for (let i = 0; i + need <= a.length; i += need) {
        const ox = rel ? x : 0, oy = rel ? y : 0, v = a.slice(i, i + need), X = (j) => v[j] + ox, Y = (j) => v[j] + oy;
        if (C === "M" && !i) { x = sx = X(0); y = sy = Y(1); out.push(["M", x, y]); }
        else if (C === "M" || C === "L" || C === "H" || C === "V") {
          const tx = C === "V" ? x : X(0), ty = C === "H" ? y : C === "V" ? Y(0) : Y(1);
          cubic(x + (tx - x) / 3, y + (ty - y) / 3, x + (tx - x) * 2 / 3, y + (ty - y) * 2 / 3, tx, ty);
        } else if (C === "C") { cx = X(2); cy = Y(3); cubic(X(0), Y(1), cx, cy, X(4), Y(5)); }
        else if (C === "S") { const r = /[CS]/.test(prev), a1 = r ? 2 * x - cx : x, b1 = r ? 2 * y - cy : y; cx = X(0); cy = Y(1); cubic(a1, b1, cx, cy, X(2), Y(3)); }
        else { // Q and T
          if (C === "T") { const r = /[QT]/.test(prev); [qx, qy] = r ? [2 * x - qx, 2 * y - qy] : [x, y]; } else { qx = X(0); qy = Y(1); }
          const ex = C === "T" ? X(0) : X(2), ey = C === "T" ? Y(1) : Y(3);
          cubic(x + (qx - x) * 2 / 3, y + (qy - y) * 2 / 3, ex + (qx - ex) * 2 / 3, ey + (qy - ey) * 2 / 3, ex, ey);
        }
        prev = C;
      }
    }
    return out;
  }
  function soft(box) { // collects every shape in a group as something that can bend
    const list = [];
    for (let n of box.querySelectorAll("path, ellipse, circle")) {
      if (n.tagName !== "path") {
        const v = (a) => +n.getAttribute(a) || 0, c = n.tagName === "circle", rx = v(c ? "r" : "rx"), ry = v(c ? "r" : "ry"), x = v("cx"), y = v("cy"), k = .5523;
        const p = document.createElementNS(NS, "path");
        for (const a of n.attributes) if (!/^(cx|cy|r|rx|ry)$/.test(a.name)) p.setAttribute(a.name, a.value);
        p.setAttribute("d", `M${x - rx} ${y}C${x - rx} ${y - k * ry} ${x - k * rx} ${y - ry} ${x} ${y - ry}C${x + k * rx} ${y - ry} ${x + rx} ${y - k * ry} ${x + rx} ${y}C${x + rx} ${y + k * ry} ${x + k * rx} ${y + ry} ${x} ${y + ry}C${x - k * rx} ${y + ry} ${x - rx} ${y + k * ry} ${x - rx} ${y}Z`);
        n.replaceWith(p); n = p;
      }
      const d = n.getAttribute("d"), cmds = curves(d); if (!cmds) continue;
      let m = new DOMMatrix();
      for (let q = n; q && q !== lean && q !== hairLean; q = q.parentNode) for (const t of [...q.transform.baseVal].reverse()) { const z = t.matrix; m = new DOMMatrix([z.a, z.b, z.c, z.d, z.e, z.f]).multiply(m); }
      const local = [], world = [], kinds = [];
      for (const [c, ...a] of cmds) { kinds.push(c); for (let i = 0; i < a.length; i += 2) { local.push(a[i], a[i + 1]); world.push(m.a * a[i] + m.c * a[i + 1] + m.e, m.b * a[i] + m.d * a[i + 1] + m.f); } }
      const inv = m.inverse(), isHair = n === back ? 2 : n.dataset.hair ? 1 : 0;
      // how far each point sits in front of the neck, as if the head were a ball. The back hair sits behind it and turns the other way
      const depth = [], side = !!n.closest(".a-jhumka") || /^M152 116/.test(d), tuft = /^M208 53/.test(d);
      for (let i = 0; i < world.length; i += 2) { const x = world[i] - 210, y = (world[i + 1] - 165) * .6, R = isHair ? 76 : 66; depth.push(n === back ? -24 : side ? 22 : Math.sqrt(Math.max(0, R * R - x * x - y * y))); }
      list.push({ n, d, kinds, local, world, inv, depth, tuft, bent: false, hair: isHair });
    }
    return list;
  }
  function bend(list, t) {
    for (const s of list) {
      let out = "", p = 0, moved = false;
      for (const c of s.kinds) {
        out += c;
        for (let q = c === "C" ? 3 : c === "M" ? 1 : 0; q; q--, p += 2) {
          const X = s.world[p], Y = s.world[p + 1], fx_ = clamp((X - X0) / CELL, 0, COLS - 1.001), fy = clamp((Y - Y0) / CELL, 0, ROWS - 1.001), i = fx_ | 0, j = fy | 0, a = fx_ - i, b = fy - j, k = j * COLS + i;
          let dx = (px[k] * (1 - a) + px[k + 1] * a) * (1 - b) + (px[k + COLS] * (1 - a) + px[k + COLS + 1] * a) * b;
          let dy = (py[k] * (1 - a) + py[k + 1] * a) * (1 - b) + (py[k + COLS] * (1 - a) + py[k + COLS + 1] * a) * b;
          if (yaw || pitch) { const z = s.depth[p >> 1]; dx += yaw * z - yaw * yaw * .5 * (X - 210); dy += pitch * z; }
          if (s.tuft) { const up = clamp((56 - Y) / 34, 0, 1.2); dx += swing * .55 * up; }
          else if (s.hair && swing) { const tip = s.hair === 2 ? clamp((Y - 130) / 310, 0, 1) : clamp((Y - 130) / 150, 0, 1) * .4; dx += swing * tip * tip; }
          if (s.hair && wind) { // hair flies more at the tips
            const tip = s.hair === 2 ? clamp((Y - 120) / 300, 0, 1) : clamp((Y - 110) / 190, 0, 1) * .6, w = wind * (tip * tip + tip) / 2 * (1 + .22 * Math.sin(t * 17 + Y * .035));
            dx += w; dy -= Math.abs(w) * .45;
          }
          if (dx > .04 || dx < -.04 || dy > .04 || dy < -.04) moved = true;
          out += `${(s.local[p] + s.inv.a * dx + s.inv.c * dy).toFixed(1)} ${(s.local[p + 1] + s.inv.b * dx + s.inv.d * dy).toFixed(1)} `;
        }
      }
      if (moved) { s.n.setAttribute("d", out); s.bent = true; } else if (s.bent) { s.n.setAttribute("d", s.d); s.bent = false; }
    }
  }
  const hairBody = soft(hairLean), body = soft(head);
  let slotBody = [];

  /* ---------- 2d. one expression at a time ---------- */
  const PLAY = 1, TOUCH = 2, REACT = 3; // a lower one never replaces a higher one
  let cur = null, timer = 0, sayTimer = 0, irises = [];
  const state = () => root.dataset.state;
  const free = () => state() === "idle" && !(cur && cur.rank === REACT);
  const findIris = () => { irises = [...svg.querySelectorAll(".a-iris")].map((n) => [n, !!n.parentNode.closest('[transform*="scale(-1"]')]); };
  function paint() {
    const f = cur && FACES[cur.face], s = state();
    root.classList.toggle("x-on", !!f);
    root.classList.toggle("x-talk", !!f && s === "talking"); // her talking mouth keeps moving under the new eyes
    if (f) root.dataset.face = cur.face; else delete root.dataset.face;
    under.innerHTML = f?.under || ""; eyes.innerHTML = f ? E[f.e] : ""; brows.innerHTML = f ? B[f.b] : "";
    mouth.innerHTML = f && s !== "talking" ? M[f.m] : "";
    fx.innerHTML = f && s !== "happy" && s !== "concerned" ? (X[f.x] || "") + (X[f.x2] || "") : "";
    slotBody = f ? [under, eyes, mouth, brows].flatMap(soft) : [];
    if (f && BODY[cur.face]?.hop && !still.matches) bodyV += BODY[cur.face].hop;
    findIris(); wake();
  }
  function tell(text, ms) {
    clearTimeout(sayTimer);
    say.textContent = text || ""; say.hidden = !text; root.classList.toggle("x-saying", !!text);
    if (text) sayTimer = setTimeout(() => tell(""), ms);
  }
  function show(face, ms, rank = PLAY, text = "") {
    if (cur && cur.rank > rank) return false;
    clearTimeout(timer);
    const same = cur?.face === face; cur = { face, rank };
    if (!same) paint();
    if (text) tell(text, Math.max(ms, 1400));
    if (ms < Infinity) timer = setTimeout(clear, ms);
    return true;
  }
  function clear() { clearTimeout(timer); clearTimeout(chain); timer = 0; if (cur) { cur = null; paint(); } }
  let chain = 0;
  function play(steps, rank) { // [face, ms, text, also] one after another
    clearTimeout(chain);
    const next = () => {
      const s = steps.shift(); if (!s) return;
      if (!show(s[0], s[1] + 60, rank, s[2])) return;
      s[3]?.();
      if (steps.length) chain = setTimeout(next, s[1]);
    };
    next();
  }

  /* ---------- 2e. eyes, head, and the frame loop (sleeps when nothing moves) ---------- */
  let mouse = null, typing = 0, gx = 0, gy = 0, tilt = 0, tiltV = 0, nod = 0, nodV = 0, flyT = 0;
  let reading = 0, glance = null, yawV = 0, pitchV = 0, bodyY = 0, bodyV = 0, bend0 = 0, bendV = 0;
  /* loose things trail behind the head and swing past it: a weight on a spring, pulled along by whatever it hangs from */
  const loose = (k, d) => ({ p: 0, v: 0, k, d, off: 0 });
  const hairW = loose(46, 5), ringW = loose(150, 5), tailW = loose(60, 5), armW = loose(80, 8);
  const trail = (w, to, dt) => { w.v += ((to - w.p) * w.k - w.v * w.d) * dt; w.p += w.v * dt; w.off = w.p - to; return Math.abs(w.off) + Math.abs(w.v) * .1; };
  let raf = 0, last = 0, left = 0, frames = [];
  function lookAt(x, y) { const m = lean.getScreenCTM(); if (!m) return [0, 0]; const k = Math.hypot(m.a, m.b) || 1, dx = (x - (m.a * 210 + m.c * 160 + m.e)) / k, dy = (y - (m.b * 210 + m.d * 160 + m.f)) / k, d = Math.hypot(dx, dy) || 1, r = Math.min(1, d / 150); return [dx / d * r, dy / d * r]; }
  function gazeTarget(now) {
    const s = state(), f = cur && FACES[cur.face];
    if (f?.gaze) return f.gaze;
    if (cur?.face === "flyA") return flyPos(now).map((v, i) => clamp((v - (i ? 160 : 210)) / 14, -4, 4));
    if (s === "working") return [0, 4];
    if (s === "thinking") return [3, -3.5];
    if (still.matches || s === "happy") return [0, 0];
    let t = [0, 0];
    if (now < typing) { const r = document.getElementById("input").getBoundingClientRect(); t = lookAt(r.left + r.width / 3, r.top + r.height / 2); }
    else if (now < reading) { const r = document.getElementById("messages").getBoundingClientRect(); t = lookAt(r.left + r.width / 2, r.top + r.height * .6); }
    else if (glance && now < glance.until) return glance.at;
    else if (mouse) t = lookAt(mouse.x, mouse.y);
    return [t[0] * 4.2, t[1] * 4];
  }
  const flyPos = (now) => { const t = Math.min(1, (now - flyT) / 2600), e = 1 - t; return [209 + Math.cos(t * 13) * 125 * e, 176 + Math.sin(t * 17) * 62 * e - 50 * e]; };
  function frame(now) {
    raf = 0;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    const t0 = performance.now(), calm = still.matches, f = cur && FACES[cur.face], [tx, ty] = gazeTarget(now), ease = calm ? 1 : 1 - Math.exp(-dt * 13);
    gx += (tx - gx) * ease; gy += (ty - gy) * ease;
    for (const [n, flip] of irises) n.style.transform = `translate(${(flip ? -gx : gx).toFixed(2)}px, ${gy.toFixed(2)}px)`;
    let alive = Math.abs(tx - gx) + Math.abs(ty - gy) > .03;

    if (!calm) {
      const follow = !f || f.gaze === undefined, wantTilt = (f?.tilt || 0) + (follow ? gx * .55 : 0) + (grab ? grab.x * .06 : 0), wantNod = (f?.nod || 0) + (follow ? gy * .5 : 0) + (grab ? grab.y * .05 : 0);
      tiltV += ((wantTilt - tilt) * 90 - tiltV * 12) * dt; tilt += tiltV * dt; nodV += ((wantNod - nod) * 90 - nodV * 12) * dt; nod += nodV * dt;
      // the eyes go first, then the head turns, then the shoulders, then everything loose
      const sure = f ? .75 : 1, b = cur && BODY[cur.face], t1 = now / 1000;
      yawV += ((gx / 4.2 * .13 * sure - yaw) * 62 - yawV * 10.5) * dt; yaw += yawV * dt;
      pitchV += ((gy / 4 * .075 * sure - pitch) * 62 - pitchV * 10.5) * dt; pitch += pitchV * dt;
      const wantBend = yaw * 11 + (grab ? clamp(grab.x * .03, -2.5, 2.5) : 0), wantY = (b?.drop || 0) - (b?.bob ? Math.abs(Math.sin(t1 * 11)) * b.bob : 0) + (grab ? clamp(grab.y * .05, -4, 4) : 0);
      bendV += ((wantBend - bend0) * 48 - bendV * 8) * dt; bend0 += bendV * dt;
      bodyV += ((wantY - bodyY) * 170 - bodyV * 12) * dt; bodyY = clamp(bodyY + bodyV * dt, -10, 11);
      for (const u of uppers) { u.style.rotate = bend0.toFixed(2) + "deg"; u.style.translate = `0 ${bodyY.toFixed(2)}px`; }
      const headX = yaw * 60 + tilt * 1.6 + bend0 * 4, chestX = bend0 * 3 + yaw * 12;
      let loosely = trail(hairW, headX, dt) + trail(ringW, headX, dt) + trail(tailW, chestX, dt) + trail(armW, chestX, dt);
      swing = clamp(hairW.off * 2.6, -30, 30);
      const ring = clamp(ringW.off * 4 + wind * .25, -30, 30); rings.forEach((n, i) => { n.style.rotate = `${((i ? 1 : -1) * ring).toFixed(2)}deg`; });
      if (tail) tail.style.rotate = clamp(-tailW.off * 2.2 - wind * .1, -14, 14).toFixed(2) + "deg";
      for (const n of poses) n.style.rotate = clamp(-armW.off * .7, -2.5, 2.5).toFixed(2) + "deg";
      loosely += Math.abs(yawV) * 8 + Math.abs(pitchV) * 8 + Math.abs(wantBend - bend0) + Math.abs(bendV) * .2 + Math.abs(wantY - bodyY) + Math.abs(bodyV) * .1;
      if (tug) loosely += 1, tugging(now);
      const lt = `rotate(${tilt.toFixed(2)} 210 235) translate(0 ${nod.toFixed(2)})`;
      lean.setAttribute("transform", lt); hairLean.setAttribute("transform", `rotate(${(tilt * .6).toFixed(2)} 210 235) translate(0 ${(nod * .6).toFixed(2)})`);
      // the hair: pushed by the cursor, swings back by itself
      windTo *= Math.exp(-dt * 3.5); windV += ((windTo - wind) * 70 - windV * 7) * dt; wind += windV * dt;
      const wantPuff = f?.puff || 0; puff += (wantPuff - puff) * (1 - Math.exp(-dt * 14));
      if (Math.abs(wantPuff - puff) < .004) puff = wantPuff;
      left = Math.min(left + dt, .05);
      while (left >= STEP) { step(); left -= STEP; }
      let e = 0; for (let k = 0; k < NN; k++) e += Math.abs(ux[k] - hx[k] * puff) + Math.abs(uy[k] - hy[k] * puff) + (Math.abs(vx[k]) + Math.abs(vy[k])) * .08;
      const jelly = grab || e > 3, windy = Math.abs(wind) + Math.abs(windV) * .1 + Math.abs(windTo) > .15;
      if (!windy) wind = windV = windTo = 0;
      if (!jelly && !puff) { ux.fill(0); uy.fill(0); vx.fill(0); vy.fill(0); }
      order(); const t = now / 1000;
      bend(hairBody, t); bend(body, t); bend(slotBody, t);
      if (cur && (cur.face === "flyA" || cur.face === "flyB")) { const n = fx.querySelector(".x-fly"), [x, y] = flyPos(now); n?.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`); alive = true; }
      alive = alive || loosely > .06 || jelly || windy || wantPuff !== puff || Math.abs(wantTilt - tilt) + Math.abs(tiltV) + Math.abs(wantNod - nod) + Math.abs(nodV) > .05;
    }
    frames.push(performance.now() - t0); if (frames.length > 600) frames.shift();
    if (alive && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  document.addEventListener("visibilitychange", () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; letGo(); } else { left = 0; wake(); } });
  let blinked = 0;
  function blinkOnce(again) {
    if (document.hidden || still.matches || grab || root.classList.contains("x-blink") || (cur && !/^(open|soft|down|star|side|cross)$/.test(FACES[cur.face].e))) return; // closed or drawn eyes have nothing to blink
    blinked = performance.now(); root.classList.add("x-blink");
    setTimeout(() => { root.classList.remove("x-blink"); if (again) setTimeout(blinkOnce, 70); }, 190);
  }
  (function blink() { setTimeout(() => { if (performance.now() - blinked > 1200) blinkOnce(Math.random() < .18); blink(); }, rand(2200, 5600)); })();
  /* small signs of life: she nods while she listens, stresses words while she talks, and glances around when the cursor rests */
  let moved = 0;
  (function beat() {
    const s = state();
    setTimeout(() => {
      const now = performance.now(), s = state();
      if (!document.hidden && !still.matches && !grab) {
        if (s === "listening") { nodV += 75; wake(); }
        else if (s === "talking") { nodV += rand(35, 70); tiltV += rand(-22, 22); wake(); }
        else if (s === "idle" && !cur && now - moved > 3500 && now > typing && now > reading) {
          glance = { at: [rand(-3.6, 3.6), rand(-1.8, 2.4)], until: now + rand(700, 1700) }; if (Math.abs(glance.at[0] - gx) > 3) blinkOnce();
          setTimeout(wake, glance.until - now + 20); wake();
        }
      }
      beat();
    }, s === "talking" ? rand(900, 2200) : s === "listening" ? rand(2200, 3800) : rand(3000, 6500));
  })();

  /* ---------- 2f. touch ---------- */
  const ZONES = [["nose", 210, 184, 11], ["mouth", 210, 200, 13], ["chin", 210, 217, 11], ["eye", 185, 159, 19], ["eye", 235, 159, 19], ["cheek", 168, 190, 14], ["cheek", 252, 190, 14], ["forehead", 210, 122, 26]];
  const local = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(lean.getScreenCTM().inverse()); return [p.x, p.y]; };
  function zone(e) {
    const t = e.target; if (!(t instanceof Element) || !(lean.contains(t) || hairLean.contains(t))) return null;
    const [x, y] = local(e); let best = null, d = 1.25;
    for (const [name, zx, zy, r] of ZONES) { const q = Math.hypot(x - zx, y - zy) / r; if (q < d) { d = q; best = name; } }
    return best || "hair";
  }
  let gentle = false; // after bad news she doesn't joke around
  const TAPS = {
    forehead: () => { kick(210, 120, 40, 0, 260); play([["annoyed", 1500, "Hey, my forehead"]], TOUCH); },
    eye: (x) => { kick(x, 160, 24, x < 210 ? 220 : -220, 120); play([["ouch", 1300, "Ouch, my eye"]], TOUCH); },
    nose: () => play([["itch", 750, "Ah... ah..."], ["sneeze", 650, "Achoo!", () => { kick(210, 190, 60, 0, 900); windTo = rand(-1, 1) > 0 ? 60 : -60; }], ["glad", 900, "Excuse me"]], TOUCH),
    mouth: () => play([["tongue", 1400, "Bleh"]], TOUCH),
    cheek: () => play([["puffed", 1500, "Hmph"], ["giggle", 800]], TOUCH),
    chin: () => { play([["giggle", 1500, "That tickles"]], TOUCH); for (let i = 0; i < 5; i++) setTimeout(() => cur?.face === "giggle" && kick(210, 205, 45, 0, i % 2 ? -190 : 190), i * 150); },
    hair: () => { hair(hairAt + 1); kick(210, 80, 50, 0, 240); play([["wow", 1300, hairAt ? "New hair colour" : "Back to my own"]], TOUCH); },
  };
  const HOVER = { nose: ["cross", 1500], eye: ["wink", 900], cheek: ["blush", 1400], forehead: ["peek", 1200] };
  let hoverZone = null, hoverTimer = 0, pulls = 0, pullTimer = 0, down = null;

  svg.addEventListener("pointerdown", (e) => {
    const z = zone(e); if (!z || e.button || !e.isPrimary || !free()) return;
    stopAct(); const [x, y] = local(e);
    down = { id: e.pointerId, z, x, y, cx: e.clientX, cy: e.clientY, at: performance.now() };
    clearTimeout(hoverTimer);
  });
  window.addEventListener("pointermove", (e) => {
    if (!down || e.pointerId !== down.id) return;
    if (!grab) {
      if (Math.hypot(e.clientX - down.cx, e.clientY - down.cy) < 7 || still.matches || !free()) return;
      if (e.pointerType === "touch" && Math.abs(e.clientY - down.cy) > Math.abs(e.clientX - down.cx)) { down = null; return; } // up and down is for scrolling
      grab = { x: 0, y: 0 }; root.classList.add("x-grab"); try { svg.setPointerCapture(e.pointerId); } catch {}
      for (let k = 0; k < NN; k++) grip[k] = Math.exp(-((X0 + (k % COLS) * CELL - down.x) ** 2 + (Y0 + (k / COLS | 0) * CELL - down.y) ** 2) / (2 * 27 * 27));
      pulls++; clearTimeout(pullTimer);
      show(gentle ? "support" : pulls >= 5 ? "teary" : pulls >= 3 ? "grumpy" : "surprised", Infinity, TOUCH);
    }
    const m = lean.getScreenCTM(), k = Math.hypot(m.a, m.b), dx = (e.clientX - down.cx) / k, dy = (e.clientY - down.cy) / k, d = Math.hypot(dx, dy) || 1, r = REACH * (1 - Math.exp(-d / REACH)) / d;
    grab.x = dx * r; grab.y = dy * r; wake();
    if (!gentle && pulls < 3) { // the further, the less she likes it
      const far = Math.hypot(grab.x, grab.y), at = cur?.face, next = far > (at === "strain" ? 56 : 64) ? "strain" : far > (at === "surprised" ? 28 : 22) ? "stretch" : "surprised";
      if (next !== at) show(next, Infinity, TOUCH);
    }
  });
  function letGo() {
    down = null; endTug(); if (!grab) return;
    grab = null; root.classList.remove("x-grab"); wake();
    if (gentle) play([["support", 1200]], TOUCH);
    else if (pulls >= 5) play([["teary", 2600, "That hurt a little"], ["support", 1300, "I'm okay now"]], TOUCH);
    else if (pulls >= 3) play([["grumpy", 2000, "Okay, that's enough"]], TOUCH);
    else play([["boing", 420], ["giggle", 900, "Boing"]], TOUCH);
    pullTimer = setTimeout(() => { pulls = 0; }, 7000);
  }
  function up(e) {
    if (!down || e.pointerId !== down.id) return;
    const d = down, tap = !grab && e.type === "pointerup" && performance.now() - d.at < 600;
    letGo();
    if (!tap || !free()) return;
    if (gentle) show("caring", 1400, TOUCH); else TAPS[d.z](d.x);
  }
  window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);

  /* hover, gaze and the shaken cursor */
  let shake = [], dirX = 0, side = 1, lastMove = null;
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    mouse = { x: e.clientX, y: e.clientY }; glance = null; moved = performance.now(); if (!still.matches) wake();
    const over = root.contains(e.target), now = performance.now();
    if (over && !down && lastMove && !still.matches && free() && !gentle) {
      const speed = (e.clientX - lastMove.x) / Math.max(4, now - lastMove.t); // px per ms
      if (Math.abs(speed) > .9) {
        const dir = Math.sign(speed); if (Math.abs(windTo) < 8) side = dir; // one gust, one side: back and forth would cancel out
        windTo = side * Math.min(120, Math.abs(windTo) + Math.abs(speed) * 16);
        if (dir !== dirX) { dirX = dir; shake = [...shake.filter((t) => now - t < 1600), now]; }
        if (shake.length >= 8) { shake = []; play([["dizzy", 2800, "Everything is spinning"], ["glad", 700]], TOUCH); }
        else if (shake.length >= 3 && (!cur || cur.rank < TOUCH)) show("windy", 500, PLAY);
      }
    }
    const z = over && !down ? zone(e) : null;
    if (z && z !== "hair" && lastMove && !gentle && free()) { const [x, y] = local(e), c = (v) => clamp(v * 7, -70, 70); kick(x, y, 16, c(e.clientX - lastMove.x), c(e.clientY - lastMove.y)); } // skin moves a little under the cursor
    lastMove = { x: e.clientX, y: e.clientY, t: now };
    if (z !== hoverZone) {
      hoverZone = z; clearTimeout(hoverTimer);
      if (cur?.hover) clear();
      if (HOVER[z] && !gentle) hoverTimer = setTimeout(() => { if (free() && !cur && show(...HOVER[z], PLAY)) cur.hover = true; }, 140);
    }
  }, { passive: true });

  /* she reads along when the chat moves, and perks up over the buttons that give her a CV */
  document.getElementById("messages")?.addEventListener("scroll", () => { reading = performance.now() + 900; setTimeout(wake, 930); wake(); }, { passive: true });
  for (const b of document.querySelectorAll("#intro-attach, #cv-sample, #attach")) {
    b.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch" && free() && !gentle && show("eager", 2200, PLAY)) cur.hover = true; });
    b.addEventListener("pointerleave", () => { if (cur?.hover) clear(); });
  }

  /* ---------- 2g. idle acts: only after a quiet while, gone at the first touch of anything ---------- */
  /* a hand from nowhere tugs her cheek */
  let tug = null;
  const FIST = "M24 44C10 48-8 42-12 30-20 26-20 16-12 14-16 4-4-4 4 2 8-6 22-6 26 4 36 8 38 30 24 44Z", OPEN = "M22 46C6 46-8 34-10 22L-14 8C-15 0-6-2-3 5L0 12-2-8C-2-16 9-16 10-8L13 4 18-4C24-9 31-3 28 5L32 18C34 32 32 42 22 46Z";
  const hand = (shut) => `<g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path fill="#5a2a6e" d="M34 22 92 40 84 72 24 46Z"/><path fill="#fff4e2" d="M24 16 42 22 32 52 14 44Z"/><path fill="#fff" d="${shut ? FIST : OPEN}"/><path fill="none" stroke-width="2" d="${shut ? "M-12 14Q0 12 8 18M4 2Q12 6 16 14M-12 30Q-2 24 6 28" : "M0 12 3 20M13 4 14 14"}"/></g>`;
  function tugging(now) {
    const t = (now - tug.t0) / 1000, m = (a, b, k) => a + (b - a) * (k = clamp(k, 0, 1), k * k * (3 - 2 * k)), [cx, cy] = [256, 190];
    let x, y;
    if (t < .8) { x = m(420, cx, t / .8); y = m(250, cy, t / .8); }
    else if (t < 2.3) { const p = m(0, 1, (t - .8) / .45), w = t > 1.25 ? Math.sin((t - 1.25) * 12) * 7 : 0; x = cx + (52 + w) * p; y = cy - 8 * p; }
    else { x = m(cx + 52, 440, (t - 2.3) / .5); y = m(cy - 8, 110, (t - 2.3) / .5); }
    if (t > .8 && t < 2.3) {
      if (!tug.on) { tug.on = true; for (let k = 0; k < NN; k++) grip[k] = Math.exp(-((X0 + (k % COLS) * CELL - cx) ** 2 + (Y0 + (k / COLS | 0) * CELL - cy) ** 2) / (2 * 25 * 25)); grab = { x: 0, y: 0 }; }
      grab.x = x - cx; grab.y = y - cy;
    } else if (tug.on) { tug.on = false; grab = null; }
    if (tug.drawn !== tug.on) { tug.drawn = tug.on; ghost.innerHTML = hand(tug.on); } ghost.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    if (t > 2.85) endTug();
  }
  function endTug() { if (!tug) return; if (tug.on) grab = null; tug = null; ghost.innerHTML = ""; wake(); }

  const ACTS = {
    shifty: () => play([["shiftyL", 620], ["shiftyR", 720], ["shiftyL", 460], ["peek", 600]], PLAY),
    tug: () => { tug = { t0: performance.now(), on: false }; play([["shiftyR", 800], ["stretch", 450], ["strain", 1050], ["boing", 420], ["annoyed", 1100, "Who was that?"]], PLAY); },
    yawn: () => play([["yawn", 2400], ["support", 600]], PLAY),
    gum: () => play([["gum", 2700], ["popped", 1100, "", () => kick(210, 200, 50, 0, -420)], ["tongue", 700]], PLAY),
    fly: () => { flyT = performance.now(); play([["flyA", 2600], ["flyB", 1700], ["itch", 600], ["sneeze", 600, "", () => kick(210, 190, 60, 0, 800)], ["glad", 700]], PLAY); },
    whistle: () => play([["whistle", 4200]], PLAY),
    doze: () => show("doze", Infinity, PLAY),
  };
  let idleTimer = 0, acting = false, queue = [];
  function rest(min, max) { clearTimeout(idleTimer); idleTimer = setTimeout(act, rand(min, max)); }
  function act() {
    const voice = typeof Voice !== "undefined" && Voice.isOn();
    if (document.hidden || still.matches || gentle || voice || cur || state() !== "idle") return rest(30000, 45000);
    if (!queue.length) queue = ["gum", "fly", "whistle", "shifty", "tug"].sort(() => Math.random() - .5).concat("yawn", "doze");
    acting = true; const name = queue.shift(); ACTS[name]();
    if (name !== "doze") rest(22000, 34000);
  }
  function stopAct() {
    endTug();
    if (acting) { acting = false; queue = []; if (cur?.rank === PLAY) { clear(); tell(""); } }
    rest(30000, 45000);
  }
  ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "input"].forEach((n) => window.addEventListener(n, stopAct, { passive: true, capture: true }));
  document.getElementById("input")?.addEventListener("input", () => { typing = performance.now() + 2500; mouse = null; wake(); });

  /* ---------- 2h. the app's states win ---------- */
  let was = state(), shownAt = 0, waiting = 0;
  new MutationObserver(() => {
    const s = state(); if (s === was) return;
    const before = was; was = s; stopAct();
    if (s !== "idle") { letGo(); clearTimeout(hoverTimer); if (cur && cur.rank < REACT) { clear(); tell(""); } }
    if (s === "listening") { clear(); tell(""); }
    if (cur?.rank === REACT && s === "idle" && before !== "idle") { clearTimeout(timer); timer = setTimeout(clear, 2600); }
    if (cur) paint(); else { findIris(); wake(); }
  }).observe(root, { attributes: true, attributeFilter: ["data-state"] });

  /* ---------- 2i. what the app calls ---------- */
  let interview = false;
  const unreact = () => { clearTimeout(waiting); waiting = 0; if (cur?.rank === REACT) clear(); tell(""); };
  function sent(text) { // the person pressed send
    unreact(); clear();
    const r = reactionFor({ userText: text, replyMeta: { interview } });
    gentle = !!r?.hurt; shownAt = r ? performance.now() : 0;
    if (r) show(r.face, 1700, REACT, r.line);
  }
  function answered(info) { // the answer, an approval or an error landed
    const r = reactionFor(info); clearTimeout(waiting);
    const go = () => { if (!r) return unreact(); clear(); if (info.replyMeta?.approved) gentle = false; show(r.face, state() === "idle" ? 4000 : 90000, REACT, r.line); tell(r.line, 3200); };
    const wait = shownAt ? 1000 - (performance.now() - shownAt) : 0; // let the first reaction be seen
    shownAt = 0;
    if (wait > 0) waiting = setTimeout(go, wait); else go();
  }

  const api = { sent, answered, calm: () => { unreact(); gentle = false; }, setInterview: (v) => { interview = v; },
    // for tests and demos
    show: (f, ms = Infinity) => { clear(); return f ? show(f, ms, TOUCH) : true; }, act: (n) => { clear(); acting = true; ACTS[n](); }, faces: Object.keys(FACES), hair, frames: () => frames.splice(0) };
  findIris(); rest(30000, 45000); wake();
  if (!still.matches && state() === "idle") play([["asleep", 650], ["waking", 260], ["peek", 420]], PLAY); // the page opens, and so do her eyes
  window.AshaLive = api;
  return api;
})();
if (typeof module !== "undefined") module.exports = { reactionFor };
