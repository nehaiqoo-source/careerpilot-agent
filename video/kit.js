/* Helpers shared by the intro (film.js) and the ending (end.js) */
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
