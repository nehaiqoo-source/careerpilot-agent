import { recorder, sleep } from "./recorder.mjs"; import { writeFileSync } from "node:fs";
const out = process.cwd() + "/" + process.argv[2], r = await recorder(out), { run, move, click, mark } = r;
for (let i = 0; i < 60 && !(await run("!!window.AshaLive&&!!SID&&document.fonts.status==='loaded'")); i++) await sleep(100);
console.log("SID", await run("SID"));
const last = "([...document.querySelectorAll('#messages .msg.agent, #messages .agent')].at(-1))";
const log = [];
const done = async (name) => { mark("wait"); const t0 = Date.now(), n = await run("document.querySelectorAll('#messages .meta').length"); for (;;) { if (await run("document.querySelectorAll('#messages .meta').length") > n) break; if (Date.now() - t0 > 60000 || (!(await run("busy")) && Date.now() - t0 > 1500)) { log.push("NO ANSWER " + name); break; } await sleep(40); } mark("answer_in"); };
const free = async () => { for (let i = 0; i < 500 && (await run("busy")); i++) await sleep(40); };
const text = () => run("[...document.querySelectorAll('#messages > *')].at(-1).innerText");
const scrollTo = async (sel, pad = 70, ms = 900) => { // a real wheel, eased
  const d = await run(`(()=>{const m=document.getElementById('messages'),n=${sel};if(!n)return 0;return Math.round(n.getBoundingClientRect().top-m.getBoundingClientRect().top-${pad})})()`);
  const [x, y] = r.pos(); let at = 0; const t0 = Date.now(); for (;;) { const k = Math.min(1, (Date.now() - t0) / ms), e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, to = Math.round(d * e); if (to !== at) await r.cmd("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY: to - at }); at = to; if (k === 1) break; await sleep(14); } };
const ask = async (t, name, gap) => { mark("scene", { scene: name }); await click("#input", 600); await r.type(t, gap); if (t.length > 90) { await move(1240, 330, 500); await scrollTo("[...document.querySelectorAll('#messages > *')].at(-1)", 60, 500); await sleep(900); } await sleep(250); await click("#send", 420); await done(name); move(860, 330, 900); };
const CO = "attify"; // the company whose opening the demo follows
const N = (s) => `[...document.querySelectorAll('#messages > *')].at(-1).querySelector('${s}')`;
await r.start();
mark("scene", { scene: "open" }); await sleep(1500); await move(1010, 250, 900); await click("#cv-sample", 900); 
await done("cv"); move(860, 330, 900); await sleep(2600); await scrollTo(N(".rc"), 60); await sleep(3600); await free(); log.push(await text());
await ask("Rewrite my weakest CV bullet without inventing numbers", "rewrite"); await sleep(6500); await free(); log.push(await text());
await ask("Find remote Python Django jobs that fit my CV", "jobs"); await sleep(3800); await scrollTo(N(".rc.jobs"), 40); await sleep(1800); await free(); log.push(await text());
const JOB = `([...[...document.querySelectorAll('#messages > *')].at(-1).querySelectorAll('.job')].find(n=>/${CO}/i.test(n.innerText)))`;
if (!(await run(`!!${JOB}`))) { console.log("NO JOB", log.at(-1)); process.exit(1); }
await scrollTo(JOB, 120, 900); await sleep(1500);
mark("scene", { scene: "match" }); await click(`(${JOB}.querySelector('.ask'))`, 900); await done("match"); move(860, 330, 900); await sleep(3000); await scrollTo(N(".rc"), 30); await sleep(2600); await click(`(${N(".rc details summary")})`, 800); await sleep(500); await scrollTo(N(".rc details"), 60, 700); await sleep(3800); await free(); log.push(await text());
await ask("How much does Google pay a fresher in Hyderabad?", "google"); await sleep(4200); await free(); await sleep(700);
mark("scene", { scene: "steps" }); await click("#panel-btn", 800); await sleep(900); await move(1120, 420, 700);
const d = await run("(()=>{const p=document.getElementById('panel'),n=[...p.querySelectorAll('.turn')].find(x=>/Google pay/.test(x.innerText));return n?Math.round(n.getBoundingClientRect().top-p.getBoundingClientRect().top-70):0})()");
for (let i = 0; i < 40; i++) { await r.cmd("Input.dispatchMouseEvent", { type: "mouseWheel", x: 1120, y: 420, deltaX: 0, deltaY: d / 40 }); await sleep(16); }
await sleep(4600); log.push(await text(), "PANEL " + await run("document.getElementById('panel').innerText")); await click("#panel-btn", 700); await sleep(500);
await ask(`Start a mock interview for the ${CO} job`, "interview"); await sleep(3200); await free(); const q = await text(); log.push(q);
const A = /generator/i.test(q) ? "A generator yields one value at a time instead of building the whole list in memory. At CartNest I used one to read a large sales export in batches, so the report job stopped running out of memory." : process.argv[3] || "I profiled the slow endpoint, found repeated queries, and fixed them with select_related and a Redis cache. Latency dropped from 900 ms to 350 ms.";
await ask(A, "answer", 8); await sleep(3000); await scrollTo(N(".rc"), 150); await sleep(3600); await free(); log.push(await text());
await ask(`Apply to the ${CO} job with a short cover note`, "apply"); await sleep(1200); await move(1240, 330, 500); await scrollTo(N(".approval"), 40); await sleep(4200); await free(); log.push(await text());
mark("scene", { scene: "approve" }); await click(`(${N(".approval .ok")})`, 900); mark("approved"); await sleep(2600); { const [a, b] = await r.box(`(${N(".approval .job-link")})`); await move(a, b, 900); } await sleep(4600); // she can only be pulled once the cheer is over
mark("scene", { scene: "cheek" }); const [x, y] = await run("(()=>{const p=new DOMPoint(168,190).matrixTransform(document.querySelector('.x-lean:not(:has(.a-hairback))').getScreenCTM());return[p.x,p.y]})()");
await move(x, y, 900); await sleep(250); await r.mouse("mousePressed", x, y); await move(x - 105, y + 12, 1100, { buttons: 1 }); await sleep(500); const [a, b] = r.pos(); await r.mouse("mouseReleased", a, b); await sleep(300); await move(a + 260, b + 170, 800); await sleep(1500);
mark("end"); const f = await r.stop(); writeFileSync(out + "/log.txt", log.join("\n\n=====\n\n")); console.log(f.length, "frames", (f.at(-1)[1] - f[0][1]).toFixed(1), "s", r.logs, log.filter((l) => l.startsWith("NO "))); process.exit(0);
