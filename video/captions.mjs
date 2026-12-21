/* Draws the frame around the app recording and one caption per scene, as transparent PNGs. node captions.mjs outdir captions.json */
import { spawn } from "node:child_process"; import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const [out, file] = process.argv.slice(2), caps = Object.values(JSON.parse(readFileSync(file))); mkdirSync(out, { recursive: true });
const dir = mkdtempSync(join(tmpdir(), "caps-")), p = spawn(process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--force-color-profile=srgb", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const url = await new Promise((ok) => { let s = ""; p.stderr.on("data", (d) => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); });
const ws = new WebSocket(url); await new Promise((r) => ws.onopen = r); let id = 0, sessionId; const wait = new Map(); ws.onmessage = (e) => { const m = JSON.parse(e.data); wait.get(m.id)?.(m.result); };
const cmd = (method, params = {}) => new Promise((ok) => { wait.set(++id, ok); ws.send(JSON.stringify({ id, method, params, sessionId })); });
sessionId = (await cmd("Target.attachToTarget", { targetId: (await cmd("Target.createTarget", { url: "about:blank" })).targetId, flatten: true })).sessionId;
await cmd("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false }); await cmd("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
const html = `<link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=chillax@500,600&f[]=ranade@400,500,700&display=block"><style>body{margin:0}div{position:absolute;box-sizing:border-box}</style><body></body>`;
const run = async (x) => (await cmd("Runtime.evaluate", { expression: x, awaitPromise: true, returnByValue: true })).result?.value;
await run(`document.write(${JSON.stringify(html)});document.close()`); await new Promise((r) => setTimeout(r, 1500));
if (!(await run(`Promise.all([document.fonts.load("600 50px Chillax"),document.fonts.load("500 28px Ranade")]).then(a=>a.every(x=>x.length))`))) throw new Error("The fonts did not load. Check the internet connection.");
const shot = async (name, body) => { await run(`document.body.innerHTML=${JSON.stringify(body)}`); writeFileSync(join(out, name), Buffer.from((await cmd("Page.captureScreenshot", { format: "png" })).data, "base64")); };
await shot("frame.png", `<div style="left:157px;top:147px;width:1606px;height:906px;border-radius:26px;box-shadow:0 0 0 3000px #f8f4fc;border:5px solid #2b1830"></div>`);
await shot("fast.png", `<div style="right:160px;top:56px;font:500 28px/44px Ranade;color:#6d5a76">Waiting time sped up</div>`);
for (const [i, c] of caps.entries()) {
  await shot(`cap${i}.png`, `<div id="c" style="left:160px;top:38px;font:600 50px/72px Chillax;letter-spacing:-.01em;color:#2b1830;white-space:nowrap">${c}</div>`);
  const w = await run("document.getElementById('c').offsetWidth"); if (w > 1290) console.log("too wide:", w, c);
}
p.on("exit", () => { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); process.exit(0); }); p.kill();
