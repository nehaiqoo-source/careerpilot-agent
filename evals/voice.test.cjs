/* What speech recognition mishears, and what she reads aloud. Run: node evals/voice.test.cjs */
const fs = require("fs"), src = fs.readFileSync(__dirname + "/../frontend/voice.js", "utf8"), av = fs.readFileSync(__dirname + "/../frontend/avatar.js", "utf8");
const cut = (s, from, to) => s.slice(s.indexOf(from), s.indexOf(to, s.indexOf(from)));
const clean = new Function(cut(src, "const DIGIT", "function paint") + "return clean;")();
const plain = new Function(cut(av, "function plain", "/* Long answers") + "return plain;")();
const BEST = new Function(cut(av, "const BEST", "const SPEEDS") + "return { BEST, NOVELTY };")();
const pick = (lang, names) => names.filter((n) => !BEST.NOVELTY.test(n)).map((n) => [BEST.BEST[lang].findIndex((r) => r.test(n)), n]).map(([i, n]) => [i < 0 ? 99 : i, n]).sort((a, b) => a[0] - b[0])[0]?.[1];
const T = [
  [clean, "my see we is good for job one oh one", "my CV is good for JOB-101"], [clean, "review my c v", "review my CV"], [clean, "mera civi dekho", "mera CV dekho"],
  [clean, "I see we have an interview", "I see we have an interview"], [clean, "job number 104", "JOB-104"], [clean, "जॉब नंबर 101", "JOB-101"], [clean, "a t s score", "ATS score"], [clean, "I worked at sea", "I worked at sea"],
  [plain, "₹9.2-17.5 LPA", "9.2 to 17.5 lakhs a year"], [plain, "Your CV fits JOB-101, 90/100.", "Your C V fits job 1 0 1, 90 out of 100."], [plain, "needs 2-5 years", "needs 2 to 5 years"], [plain, "आपके सीवी का स्कोर 82 है।", "आपके सीवी का स्कोर 82 है।"],
  [(n) => pick("hi", n), ["Lekha", "Google हिन्दी"], "Google हिन्दी"], [(n) => pick("hi", n), ["Microsoft Kalpana", "Microsoft Swara Online (Natural) - Hindi (India)"], "Microsoft Swara Online (Natural) - Hindi (India)"],
  [(n) => pick("en", n), ["Albert", "Karen", "Rishi", "Samantha", "Ava (Premium)"], "Ava (Premium)"], [(n) => pick("en", n), ["Microsoft Zira", "Microsoft Heera"], "Microsoft Heera"], [(n) => pick("en", n), ["Samantha", "Veena"], "Veena"],
];
let bad = 0;
for (const [f, a, want] of T) { const got = f(a); if (got !== want) { bad++; console.log("FAIL", a, "| want", want, "| got", got); } }
console.log(T.length, "cases,", bad, "failed"); process.exit(bad ? 1 : 0);
