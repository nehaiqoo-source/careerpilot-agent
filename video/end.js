/* The ending. The steps are the ones the app showed for this question in the recording,
   the test results are from evals/results/latest.md. */
const END = 22, CUT = 14;
const ASKED = "How much does Google pay a fresher in Hyderabad?";
const STEPS = [["Model call", "She decides to look up salaries"], ["salary_benchmark", "The tool returns numbers and their source"], ["Model call", "She writes the answer from that result"],
  ["Fact check: passed", "Numbers compared with the tool results and the CV"], ["Future AGI score: 1 of 1", "Is the answer backed by what the tools returned?"]];
const TRICK = [4, 6, 7, 10]; // jobs-03, sal-02, sal-03, app-02
$("q1").textContent = `"${ASKED}"`;
const TOP = 362, GAP = 114;
$("steps").innerHTML = STEPS.map(([a, b], i) => `<div class="dot" style="top:${TOP + i * GAP}px${i === 4 ? ";background:#ffb52e;box-shadow:0 0 0 5px #2b1830" : ""}"></div><div class="est" style="top:${TOP - 6 + i * GAP}px"><b>${a}</b><span>${b}</span></div>`).join("");
$("rail").setAttribute("d", `M141 ${TOP + 17}V${TOP + 17 + 4 * GAP}`);
$("cases").innerHTML = [...Array(21)].map((_, i) => `<div class="case${TRICK.includes(i) ? " trick" : ""}" style="left:${1060 + (i % 7) * 108}px;top:${300 + Math.floor(i / 7) * 112}px"><svg viewBox="0 0 24 24"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg></div>`).join("");
$("g2").innerHTML = ASHA_FULL; $("bg2").innerHTML = bloom(["#ffc861", "#ffd27d", "#ffda8e"]); $("wipe").innerHTML = bloom(["#ffb52e"]);
const dots = [...document.querySelectorAll(".dot")], steps = [...document.querySelectorAll(".est")], cases = [...document.querySelectorAll(".case")];

function seek(t) {
  const last = t >= CUT; $("s1").style.visibility = last ? "hidden" : "visible"; $("s2").style.visibility = last ? "visible" : "hidden";
  if (!last) {
    rise($("l1"), t, .1, 30); rise($("h1"), t, .6, 24); rise($("q1"), t, .8, 24);
    STEPS.forEach((_, i) => { const a = 1.4 + i * .75; put(dots[i], { transform: `scale(${pop(at(t, a, .35))})` }); rise(steps[i], t, a + .05, 20); });
    const k = at(t, 1.5, 3); put($("rail"), { strokeDasharray: `${100 * k} 200`, opacity: k > 0 ? 1 : 0 });
    rise($("h2"), t, 5.4, 24);
    cases.forEach((n, i) => { const a = 5.7 + i * .06; put(n, { transform: `scale(${pop(at(t, a, .35))})` }); });
    rise($("key"), t, 7.2, 20); rise($("r1"), t, 7.9, 20); rise($("r2"), t, 8.5, 20); rise($("f1"), t, 9.8, 24);
  } else {
    const u = t - CUT;
    put($("g2"), { left: "130px", top: `${60 + 200 * (1 - out(at(u, 0, .45)))}px` }); girl($("g2"), u, u < 5.500 ? "talking" : "happy");
    put($("bg2"), { left: "435px", top: "470px", transform: `rotate(${u * 6}deg) scale(${4.9 * pop(at(u, 0, .5))})` });
    rise($("n2"), u, .15, 60); rise($("t2"), u, .5, 30); put($("k2"), { opacity: at(u, 1.1, .1), transformOrigin: "0 50%", transform: `scale(${pop(at(u, 1.1, .4))})` }); rise($("y2"), u, 1.7, 24);
  }
  const w = t >= CUT - .42 && !last; $("wipe").style.visibility = w ? "visible" : "hidden";
  if (w) { const p = at(t, CUT - .42, .42); put($("wipe"), { left: "960px", top: "560px", transform: `rotate(${p * 70}deg) scale(${.15 + 34 * inn(p)})` }); }
}
window.ready = (async () => {
  await Promise.all(["600 76px Chillax", "400 40px Ranade", "500 40px Ranade", "700 40px Ranade"].map((f) => document.fonts.load(f)));
  await document.fonts.ready; seek(0);
  if (location.search.includes("play")) { const s = performance.now(); (function go() { seek(Math.min(END - .01, (performance.now() - s) / 1000)); requestAnimationFrame(go); })(); }
  return ["Chillax", "Ranade"].every((f) => [...document.fonts].some((x) => x.family.includes(f) && x.status === "loaded"));
})();
