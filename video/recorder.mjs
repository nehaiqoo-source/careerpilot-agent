/* Records the live app with a visible cursor. Frames and their times go to $OUT. */
import { spawn } from "node:child_process"; import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
export const sleep = (t) => new Promise((r) => setTimeout(r, t));
export async function recorder(OUT, { w = 1280, h = 720, dpr = 1.25 } = {}) {
  mkdirSync(OUT, { recursive: true });
  const dir = mkdtempSync(join(tmpdir(), "rec-"));
  const p = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--hide-scrollbars", "--mute-audio", "--force-color-profile=srgb", `--window-size=${w},${h}`, `--force-device-scale-factor=${dpr}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const url = await new Promise((ok, no) => { let s = ""; p.stderr.on("data", (d) => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); p.on("exit", () => no(new Error(s))); });
  const ws = new WebSocket(url); await new Promise((r) => ws.onopen = r);
  let id = 0, sessionId, n = 0; const wait = new Map(), frames = [], marks = [], logs = [];
  const cmd = (method, params = {}) => new Promise((ok, no) => { wait.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (wait.has(m.id)) { const [ok, no] = wait.get(m.id); wait.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); }
    else if (m.method === "Page.screencastFrame") { cmd("Page.screencastFrameAck", { sessionId: m.params.sessionId }); const f = `f${String(n++).padStart(6, "0")}.jpg`; writeFileSync(join(OUT, f), Buffer.from(m.params.data, "base64")); frames.push([f, m.params.metadata.timestamp]); }
    else if (m.method === "Runtime.exceptionThrown") logs.push(m.params.exceptionDetails.exception?.description);
  };
  const { targetId } = await cmd("Target.createTarget", { url: "about:blank" });
  sessionId = (await cmd("Target.attachToTarget", { targetId, flatten: true })).sessionId;
  await cmd("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dpr, mobile: false }); await cmd("Page.enable"); await cmd("Runtime.enable");
  await cmd("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem("cp_voice","0");addEventListener("DOMContentLoaded",()=>{const c=document.createElement("div");c.style.cssText="position:fixed;left:0;top:0;width:30px;height:30px;z-index:99999;pointer-events:none;transform:translate(640px,760px)";c.innerHTML='<svg viewBox="0 0 24 24" width="30" height="30" style="overflow:visible;transition:transform .1s;transform-origin:0 0"><path d="M2 1 2 19 7 14.500 10.500 22 14 20.500 10.700 13.200 17.500 13Z" fill="#241a38" stroke="#fff" stroke-width="1.800" stroke-linejoin="round"/></svg>';document.documentElement.append(c);addEventListener("pointermove",e=>c.style.transform="translate("+e.clientX+"px,"+e.clientY+"px)",true);addEventListener("pointerdown",()=>c.firstChild.style.transform="scale(.78)",true);addEventListener("pointerup",()=>c.firstChild.style.transform="",true)})` });
  const run = async (x) => { const r = await cmd("Runtime.evaluate", { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  await cmd("Page.navigate", { url: "http://127.0.0.1:8000/" });
  let cx = 640, cy = 700;
  const mouse = (type, x, y, o = {}) => cmd("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !o.buttons ? "none" : "left", clickCount: 1, ...o });
  const move = async (x, y, ms = 650, o) => { const a = cx, b = cy, t0 = Date.now(); for (;;) { const k = Math.min(1, (Date.now() - t0) / ms), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; cx = a + (x - a) * e; cy = b + (y - b) * e + Math.sin(k * Math.PI) * -14; await mouse("mouseMoved", cx, cy, o); if (k === 1) break; await sleep(8); } };
  const box = (sel) => run(`(()=>{const n=${sel.startsWith("(") ? sel : `document.querySelector(${JSON.stringify(sel)})`};const r=n.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`);
  const click = async (sel, ms) => { const [x, y] = Array.isArray(sel) ? sel : await box(sel); await move(x, y, ms); await sleep(130); await mouse("mousePressed", cx, cy); await sleep(90); await mouse("mouseReleased", cx, cy); };
  const type = async (t, gap = 26) => { for (const c of t) { await cmd("Input.insertText", { text: c }); await sleep(gap + Math.random() * 14); } };
  const mark = (name, extra) => marks.push({ t: Date.now() / 1000, name, ...extra });
  return { cmd, run, move, click, type, mouse, mark, marks, logs, box, pos: () => [cx, cy],
    start: () => cmd("Page.startScreencast", { format: "jpeg", quality: 94, everyNthFrame: 1 }),
    stop: async () => { await cmd("Page.stopScreencast"); writeFileSync(join(OUT, "rec.json"), JSON.stringify({ frames, marks, logs })); await new Promise((r) => { p.removeAllListeners("exit"); p.on("exit", () => { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); r(); }); p.kill(); }); return frames; } };
}
