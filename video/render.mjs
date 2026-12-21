/* Renders the film with headless Chrome. Stills: node render.mjs still 1.5 6 ...   Whole film: node render.mjs film
   The ending: PAGE=end.html SECONDS=22 node render.mjs film
   Output goes to $OUT (default ./out). */
import { spawn } from "node:child_process"; import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { pathToFileURL } from "node:url";
const FPS = 60, SECONDS = +(process.env.SECONDS || 20), PAGE = process.env.PAGE || "film.html", OUT = process.env.OUT || "out", JOBS = 4; mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
async function browser() {
  const dir = mkdtempSync(join(tmpdir(), "film-"));
  const p = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--hide-scrollbars", "--force-color-profile=srgb", "--window-size=1920,1080", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const url = await new Promise((ok, no) => { let s = ""; p.stderr.on("data", (d) => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); p.on("exit", () => no(new Error(s))); });
  const ws = new WebSocket(url); await new Promise((r) => ws.onopen = r);
  let id = 0; const wait = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (wait.has(m.id)) { const [ok, no] = wait.get(m.id); wait.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); } };
  let sessionId; const cmd = (method, params = {}) => new Promise((ok, no) => { wait.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  const { targetId } = await cmd("Target.createTarget", { url: "about:blank" });
  sessionId = (await cmd("Target.attachToTarget", { targetId, flatten: true })).sessionId;
  await cmd("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  const run = async (x) => { const r = await cmd("Runtime.evaluate", { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  await cmd("Page.enable"); await cmd("Page.navigate", { url: pathToFileURL(new URL(PAGE, import.meta.url).pathname.replaceAll("%20", " ")).href });
  for (let i = 0; i < 100 && !(await run("!!window.ready && document.readyState === 'complete'")); i++) await new Promise((r) => setTimeout(r, 100));
  if (!(await run("ready"))) throw new Error("The fonts did not load. Check the internet connection.");
  const shot = async (t) => { await run(`seek(${t})`); return Buffer.from((await cmd("Page.captureScreenshot", { format: "jpeg", quality: 96, optimizeForSpeed: true })).data, "base64"); };
  return { shot, close: () => new Promise((r) => { p.removeAllListeners("exit"); p.on("exit", () => { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); r(); }); p.kill(); }) };
}
const [mode, ...times] = process.argv.slice(2);
if (mode === "still") { const b = await browser(); for (const t of times) writeFileSync(join(OUT, `still-${t}.jpg`), await b.shot(+t)); await b.close(); }
else {
  const total = FPS * SECONDS, each = total / JOBS;
  await Promise.all([...Array(JOBS)].map(async (_, j) => {
    const b = await browser();
    const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", "scale=in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709",
      "-c:v", "libx264", "-crf", "16", "-preset", "fast", "-threads", "2", join(OUT, `part${j}.mp4`)], { stdio: ["pipe", "inherit", "inherit"] });
    for (let f = j * each; f < (j + 1) * each; f++) if (!ff.stdin.write(await b.shot(f / FPS))) await new Promise((r) => ff.stdin.once("drain", r));
    ff.stdin.end(); await new Promise((ok, no) => ff.on("exit", (c) => c ? no(new Error("ffmpeg " + c)) : ok())); await b.close();
  }));
  writeFileSync(join(OUT, "parts.txt"), [...Array(JOBS)].map((_, j) => `file part${j}.mp4\n`).join(""));
}
