/* Draws any frame of the film from its time in seconds. Cuts: 0, 4.5, 8.5, 12, 14.5, 17, end 20. */
const END = 20, CUT = [0, 4.5, 8.5, 12, 14.5, 17, END];
const $ = (id) => document.getElementById(id);
const clamp = (x) => Math.max(0, Math.min(1, x));
const at = (t, a, d) => clamp((t - a) / d);
const out = (x) => 1 - (1 - x) ** 4;
const inn = (x) => x ** 3;
const both = (x) => x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2;
const pop = (x) => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;
const put = (n, css) => Object.assign(n.style, css);
const rise = (n, t, a, dy = 40, d = .4) => { const e = out(at(t, a, d)); put(n, { opacity: at(t, a, .16), transform: `translateY(${dy * (1 - e)}px)` }); };

/* flowers */
const bloom = (tones) => tones.map((c, k) => `<g fill="${c}" transform="rotate(${k * 18}) scale(${1 - k * .24})">${[...Array(10)].map((_, i) => `<ellipse cy="-62" rx="24" ry="38" transform="rotate(${i * 36})"/>`).join("")}<circle r="62"/></g>`).join("");
$("bg2").innerHTML = $("bg6").innerHTML = bloom(["#ffc861", "#ffd27d", "#ffda8e"]);

/* Asha, posed by time */
function girl(n, t, state) {
  n.dataset.state = state;
  const q = (s) => n.querySelector(s), s = Math.sin;
  n.querySelectorAll(".a-upper").forEach((u) => u.style.transform = `translateY(${2 * s(t * 1.75)}px)`);
  put(q(".a-hairback"), { transform: `rotate(${.9 * s(t * 1.3)}deg)` });
  put(q(".a-head"), { transform: `rotate(${1.6 * s(t * 2.8)}deg)` });
  put(q(".wave"), { transform: `rotate(${5 * s(t * 5.5)}deg)` });
  put(q(".m-talk"), { transform: `scaleY(${.45 + .55 * Math.abs(s(t * 10.5))})` });
  const b = Math.abs((t % 2.3) - 1.4); put(q(".e-open"), { transform: `scaleY(${b < .07 ? .12 + b * 12 : 1})` });
}
$("g2").innerHTML = $("g6").innerHTML = ASHA_FULL;

/* scene 1 words */
$("cvtext").innerHTML = "Integrated a payment gateway, boosting revenue by ".split(/(?<= )/).map((w) => `<span>${w}</span>`).join("");
const words = [...$("cvtext").children];

/* real cards from the app */
const card = (name, result) => Cards.render([{ name, result }]);
$("c3").innerHTML = card("match_cv_to_job", DATA.match);
$("c4").innerHTML = card("salary_benchmark", DATA.salary);
$("c3").querySelector("details").remove();
$("c4").querySelector(".src").remove();
$("c5").innerHTML = `<div class="approval" style="margin:0"><h3 class="approval-h">Ready to apply?</h3><div class="approval-job">Backend Engineer (Python) (JOB-101), Nimbus Fintech</div>
  <label>Cover note, edit it as you like<textarea rows="4">I have 4 years of backend work in Python and Django. At CartNest I built order and refund APIs that serve 40,000 orders a day, and cut checkout latency from 900 ms to 350 ms.</textarea></label>
  <div class="approval-actions" style="min-height:52px"><button class="btn ok" type="button">Approve</button><button class="btn quiet no" type="button">Reject</button><span class="muted">Nothing has been sent.</span><span class="stamp" style="position:absolute;left:22px">Approved</span></div></div>`;
const S = { c3: 1.85, c4: 1.62, c5: 1.75 };
const docker = [...$("c3").querySelectorAll("i")].find((i) => i.textContent === "Docker");
const arc = $("c3").querySelector(".arc"), num = $("c3").querySelector(".ring b"), score = DATA.match.match_score;
const G = {};

/* measured once, after fonts load */
function measure() {
  for (const id of ["c3", "c4", "c5"]) { const w = 740 * S[id]; put($(id), { left: `${(1920 - w) / 2}px`, top: "262px", transform: `scale(${S[id]})` }); }
  const mid = (n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, b: r.bottom, t: r.top }; };
  for (const [p, c] of [["pl3", "c3"], ["pl4", "c4"]]) put($(p), { left: `${(1920 - $(p).offsetWidth) / 2}px`, top: `${Math.min(960, $(c).getBoundingClientRect().bottom + 70)}px`, transform: "none" });
  G.fake = mid($("fake")); G.b2 = mid($("b2")); G.ok = mid($("c5").querySelector(".ok"));
  const a = mid(docker), b = mid($("pl3").querySelector("b"));
  $("wirep").setAttribute("d", `M${a.x} ${a.b + 4}C${a.x} ${a.b + 90} ${b.x} ${b.t - 90} ${b.x} ${b.t - 8}`);
}

function wipe(t) {
  const list = [[CUT[1], G.fake, "#ffb52e"], [CUT[2], G.b2, "#f8f4fc"], [CUT[4], { x: 960, y: 470 }, "#ffb52e"], [CUT[5], G.ok, "#ffb52e"]];
  const w = list.find(([c]) => t >= c - .42 && t < c), n = $("wipe");
  n.style.visibility = w ? "visible" : "hidden"; if (!w) return;
  const p = at(t, w[0] - .42, .42);
  if (n.dataset.c !== w[2]) { n.innerHTML = bloom([w[2]]); n.dataset.c = w[2]; }
  put(n, { left: `${w[1].x}px`, top: `${w[1].y}px`, transform: `rotate(${p * 70}deg) scale(${.15 + 34 * inn(p)})` });
}

const DRAW = [
  (t) => {
    const go = at(t, 1.0, .18);
    put($("l1"), { opacity: 1, transform: `scale(${1 + .03 * (1 - out(at(t, 0, .5)))})` });
    $("who1").textContent = t < 1.1 ? "Your CV says" : "A chatbot writes";
    put($("real1"), { opacity: 1 - go, filter: `blur(${10 * go}px)`, transform: `translateY(${-26 * inn(go)}px)` });
    words.forEach((w, i) => put(w, { display: "inline-block", opacity: at(t, 1.12 + i * .1, .1), transform: `translateY(${22 * (1 - out(at(t, 1.12 + i * .1, .3)))}px)` }));
    put($("fake"), { opacity: at(t, 2, .06), transform: `scale(${t < 2 ? 1 : 1 + .7 * (1 - out(at(t, 2, .3)))})` });
    put($("cvdot"), { opacity: at(t, 2.05, .1) });
    const m = both(at(t, 2.5, .42)); put($("markp"), { strokeDasharray: `${100 * m} 200`, opacity: m > 0 ? 1 : 0 });
    rise($("no1"), t, 3, 24);
  },
  (t) => {
    const u = t - CUT[1];
    put($("g2"), { left: "70px", top: `${60 + 260 * (1 - out(at(u, 0, .45)))}px` }); girl($("g2"), u, u < 2.4 ? "talking" : "happy");
    put($("bg2"), { left: "375px", top: "470px", transform: `rotate(${u * 9}deg) scale(${4.9 * pop(at(u, 0, .5))})` });
    put($("say2"), { left: "690px", top: "280px", opacity: at(u, .25, .08), transform: `scale(${pop(at(u, .25, .35))})` });
    rise($("paper2"), u, 1.1, 90, .5);
    for (const [n, a] of [[$("b1"), 1.75], [$("b2"), 2.25]]) put(n, { transform: `scale(${u < a ? 1 : 1 + .1 * Math.sin(Math.PI * at(u, a, .32))}) rotate(${u < a ? 0 : -3 * Math.sin(Math.PI * at(u, a, .32))}deg)`, background: u < a ? "#eee4f3" : "#ffb52e" });
  },
  (t) => {
    const u = t - CUT[2];
    rise($("l3"), u, .02, 24);
    put($("c3"), { opacity: at(u, .05, .12), transform: `translateY(${110 * (1 - out(at(u, .05, .5)))}px) scale(${S.c3})` });
    const k = both(at(u, .3, .8)); put(arc, { strokeDasharray: `${score * k} 200` }); num.textContent = Math.round(score * k);
    $("c3").querySelectorAll(".skills i").forEach((i, n) => put(i, { opacity: at(u, .5 + n * .07, .1), transform: `scale(${pop(at(u, .5 + n * .07, .3))})`, display: "inline-block" }));
    const hot = at(u, 1.35, .15); put(docker, { background: hot ? "#0f716b" : "", color: hot ? "#fff" : "" });
    put($("wirep"), { strokeDasharray: `${100 * both(at(u, 1.4, .4))} 200`, opacity: u > 1.4 ? 1 : 0 });
    rise($("pl3"), u, 1.65, 20);
  },
  (t) => {
    const u = t - CUT[3];
    put($("l4"), { opacity: 1 });
    put($("c4"), { opacity: 1, transform: `translateX(${420 * (1 - out(at(u, 0, .45)))}px) scale(${S.c4})` });
    $("c4").querySelectorAll(".track > span").forEach((b, n) => put(b, { transformOrigin: "0 50%", transform: `scaleX(${out(at(u, .2 + n * .14, .55))})` }));
    $("c4").querySelectorAll(".pay > div").forEach((b, n) => put(b, { opacity: at(u, .12 + n * .1, .12) }));
    rise($("pl4"), u, .95, 20);
  },
  (t) => {
    const u = t - CUT[4], hit = 1.35, c = $("c5"), ok = c.querySelector(".ok"), done = u >= hit + .12;
    rise($("l5"), u, .02, 24);
    put(c, { transform: `translateY(${150 * (1 - out(at(u, .05, .5)))}px) scale(${S.c5})`, opacity: at(u, .05, .12) });
    const m = both(at(u, .45, .8));
    put($("cur"), { left: `${1660 + (G.ok.x - 1660) * m}px`, top: `${980 + (G.ok.y - 980) * m - 120 * Math.sin(Math.PI * m)}px`, transform: `scale(${1 - .18 * Math.sin(Math.PI * at(u, hit - .06, .18))})`, opacity: at(u, .4, .1) });
    const off = out(at(u, hit + .22, .45)); if (off) put($("cur"), { left: `${G.ok.x + 260 * off}px`, top: `${G.ok.y + 130 * off}px` });
    put(ok, { transform: `scale(${1 - .08 * Math.sin(Math.PI * at(u, hit - .04, .18))})` });
    c.querySelectorAll(".approval-actions > :not(.stamp)").forEach((n) => n.style.visibility = done ? "hidden" : "visible");
    const s = at(u, hit + .12, .16); put(c.querySelector(".stamp"), { visibility: done ? "visible" : "hidden", transform: `rotate(-4deg) scale(${2 - out(s)})` });
  },
  (t) => {
    const u = t - CUT[5];
    put($("g6"), { left: "130px", top: `${60 + 200 * (1 - out(at(u, 0, .45)))}px` }); girl($("g6"), u, "talking");
    put($("bg6"), { left: "435px", top: "470px", transform: `rotate(${u * 6}deg) scale(${4.9 * pop(at(u, 0, .5))})` });
    rise($("n6"), u, .15, 60); rise($("t6"), u, .5, 30);
  },
];

function seek(t) {
  let k = CUT.findIndex((c, i) => t < CUT[i + 1]); if (k < 0) k = 5;
  for (let i = 0; i < 6; i++) $(`s${i + 1}`).style.visibility = i === k ? "visible" : "hidden";
  if (k !== 4) $("c5").querySelectorAll(".approval-actions > *").forEach((n) => n.style.visibility = "inherit");
  DRAW[k](t); wipe(t);
}
window.ready = (async () => {
  await Promise.all(["600 76px Chillax", "400 40px Ranade", "500 40px Ranade", "700 40px Ranade"].map((f) => document.fonts.load(f)));
  await document.fonts.ready; measure(); seek(0);
  if (location.search.includes("play")) { const s = performance.now(); (function go() { seek(Math.min(END - .01, (performance.now() - s) / 1000)); requestAnimationFrame(go); })(); }
  return ["Chillax", "Ranade"].every((f) => [...document.fonts].some((x) => x.family.includes(f) && x.status === "loaded"));
})();
