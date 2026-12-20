/* Icons and the visual cards shown under Asha's answers. Every card is drawn from a tool result, never from the model's text. */
const ICONS = {
  tune: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>',
  clip: '<path d="M20 11.5 12 19.500a5 5 0 0 1-7-7l8.500-8.500a3.300 3.300 0 0 1 4.700 4.700L9.800 17a1.700 1.700 0 0 1-2.400-2.400l7.600-7.600"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',
  stop: '<rect x="6.500" y="6.500" width="11" height="11" rx="2" fill="currentColor"/>',
  sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
  mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM16 9.500l5 5M21 9.500l-5 5"/>',
  send: '<path d="M12 19.500v-15M5.500 11 12 4.500 18.500 11"/>',
  file: '<path d="M6 3.500h8l4 4v13H6ZM14 3.500v4h4M9 12h6M9 15.500h6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="M4.500 12.500 10 18 19.500 7"/>',
  steps: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.500" cy="6" r="1"/><circle cx="4.500" cy="12" r="1"/><circle cx="4.500" cy="18" r="1"/>',
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
document.querySelectorAll("[data-icon]").forEach((n) => n.insertAdjacentHTML("afterbegin", icon(n.dataset.icon)));

const Cards = (() => {
  const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const NAMES = { sql: "SQL", "rest api": "REST API", aws: "AWS", gcp: "GCP", "ci/cd": "CI/CD", nlp: "NLP", llm: "LLM", mlops: "MLOps", postgresql: "PostgreSQL", mysql: "MySQL", mongodb: "MongoDB",
    graphql: "GraphQL", javascript: "JavaScript", typescript: "TypeScript", pytorch: "PyTorch", html: "HTML", css: "CSS", seo: "SEO", "node.js": "Node.js", "power bi": "Power BI", api: "API", etl: "ETL" };
  const skill = (s) => h(NAMES[s] || s.charAt(0).toUpperCase() + s.slice(1));
  const lpa = (r) => Array.isArray(r) ? `${h(r[0])}-${h(r[1])} LPA` : "";
  const ask = (label, q) => `<button type="button" class="ask" data-q="${h(q)}">${h(label)}</button>`;

  function ring(value, max, label) {
    const pct = Math.max(0, Math.min(100, 100 * value / max));
    const tone = pct >= 75 ? "good" : pct >= 55 ? "mid" : "low";
    return `<div class="ring ${tone}" role="img" aria-label="${h(label)}"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42"/><circle class="arc" cx="50" cy="50" r="42" pathLength="100" style="--v:${pct}"/></svg>
      <b>${h(value)}${max === 100 ? "" : `<small>/${max}</small>`}</b></div>`;
  }

  function match(r) {
    if (r.match_score == null) return "";
    const all = [...(r.required_skills || []), ...(r.nice_to_have || [])];
    const have = all.filter((s) => s.in_cv), need = (r.required_skills || []).filter((s) => !s.in_cv), nice = (r.nice_to_have || []).filter((s) => !s.in_cv);
    const j = r.job || {};
    const row = (t, list, cls) => list.length ? `<div class="skills ${cls}"><span>${t}</span>${list.map((s) => `<i>${skill(s.skill)}</i>`).join("")}</div>` : "";
    return `<section class="rc"><div class="rc-top">${ring(r.match_score, 100, `Match score ${r.match_score} out of 100`)}
      <div><h3>${h(j.title || "This job")}</h3><p>${[j.company, j.location, lpa(j.salary_lpa)].filter(Boolean).map(h).join(", ")}</p><p class="rc-id">${[j.id, r.verdict].filter(Boolean).map(h).join(", ")}</p>${jobLink(j.url)}</div></div>
      ${row("You have", have, "have")}${row("You need", need, "need")}${row("Good to add", nice, "nice")}
      ${have.length ? `<details><summary>Where I found these in your CV</summary><dl>${have.map((s) => `<dt>${skill(s.skill)}</dt><dd>${h(String(s.evidence || "").replace(/^[-•]\s*/, ""))}</dd>`).join("")}</dl></details>` : ""}</section>`;
  }

  function salary(r) {
    if (!r.found) return "";
    const jobs = (r.listed_jobs_for_this_role || []).filter((j) => j.salary_range_lpa?.[0] <= r.p75_lpa && j.salary_range_lpa?.[1] >= r.p25_lpa).slice(0, 3);
    const max = Math.ceil(Math.max(r.p75_lpa, ...jobs.map((j) => j.salary_range_lpa[1])) / 5) * 5;
    const x = (v) => (100 * v / max).toFixed(1);
    const bar = (a, b, cls, inner = "") => `<div class="track"><span class="${cls}" style="left:${x(a)}%;width:${x(b - a)}%">${inner}</span></div>`;
    return `<section class="rc"><h3>${h(r.role.charAt(0).toUpperCase() + r.role.slice(1))}${r.location ? ", " + h(r.location) : ""}</h3><p>${h(r.experience_band)} of experience, in lakhs per year</p>
      <div class="pay"><div><b>${h(r.p25_lpa)}</b>lower end</div><div class="median"><b>${h(r.median_lpa)}</b>middle</div><div><b>${h(r.p75_lpa)}</b>higher end</div></div>
      <div class="bars"><div class="bar-l">Usual range</div>${bar(r.p25_lpa, r.p75_lpa, "band", `<em style="left:${(100 * (r.median_lpa - r.p25_lpa) / (r.p75_lpa - r.p25_lpa)).toFixed(1)}%"></em>`)}
      ${jobs.map((j) => `<div class="bar-l">${h(j.id)} ${h(j.company)}, ${h(j.location)}</div>${bar(...j.salary_range_lpa, "job")}`).join("")}
      <div class="axis"><span>0</span><span>${max / 5 % 2 ? "" : max / 2}</span><span>${max}</span></div></div>
      <p class="src">${h(r.source)}. Demo numbers, not a survey.</p></section>`;
  }

  /* only https links from the job list, opened in a new tab */
  function jobLink(url, text = "Open job page") {
    return /^https:\/\//.test(url || "") ? `<a class="job-link" href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(text)}</a>` : "";
  }

  function jobs(r) {
    const list = r.jobs || []; if (!list.length) return "";
    return `<section class="rc jobs">${list.map((j) => `<div class="job"><div class="job-m"><h3>${h(j.title)}</h3><p>${[j.company, j.location + (j.remote ? " (remote)" : ""), j.experience, lpa(j.salary_range_lpa), j.live && j.salary_text !== "not listed by the company" && j.salary_text].filter(Boolean).map(h).join(", ")}</p>
      ${j.live ? `<p class="rc-id">${h(j.id)}${j.posted ? `, posted ${h(j.posted)}` : ""}, ${h(j.source)}</p>` : ""}${j.skill_fit_pct == null ? "" : `<div class="fit"><span style="width:${h(j.skill_fit_pct)}%"></span></div><p class="rc-id">${j.live ? "" : `${h(j.id)}, `}${h((j.cv_skill_overlap || []).length)} of ${h((j.required_skills || []).length)} skills in your CV</p>`}</div>
      <div class="job-a">${ask("Check match", `How well do I match ${j.id}? What am I missing?`)}${jobLink(j.url)}</div></div>`).join("")}${list[0].live
      ? `<p class="src">Real openings. ${h(r.total_found)} found${r.list_updated ? `, list updated ${h(r.list_updated)}` : ""}.</p>${r.total_found > r.page * list.length && list.length >= 5 ? ask("Show more jobs", "Show me more of these jobs") : ""}`
      : `<p class="src">Demo job board. The companies are made up.</p>`}</section>`;
  }

  function cv(r) {
    if (r.cv_health_score == null) return "";
    const all = r.bullet_review || [], weak = all.filter((b) => !b.ok).slice(0, 3);
    const why = (b) => [b.issues.some((i) => /measurable/.test(i)) && "no number or result", b.issues.some((i) => /weak phrase|action verb/.test(i)) && "weak opening words"].filter(Boolean).join(", ") || b.issues.join(", ");
    return `<section class="rc"><div class="rc-top">${ring(r.cv_health_score, 100, `CV score ${r.cv_health_score} out of 100`)}<div><h3>Your CV</h3>
      <p>${all.length ? `${all.filter((b) => b.ok).length} of ${all.length} work lines are strong.` : ""} ${r.experience?.years ? `${h(r.experience.years)} years of experience, going by your dates.` : ""}</p></div></div>
      ${weak.map((b) => `<div class="weak"><div><q>${h(b.bullet)}</q><p>${h(why(b))}</p></div>${ask("Fix this line", `Rewrite this CV line without inventing numbers: "${b.bullet}"`)}</div>`).join("")}</section>`;
  }

  function interview(r) {
    const s = r.scores_1_to_5; if (!s) return "";
    const L = { structure_STAR: "Clear story", specificity: "Details", ownership: "Your own part", length: "Length" };
    return `<section class="rc"><div class="rc-top">${ring(r.overall, 5, `Answer score ${r.overall} out of 5`)}<div class="marks">${Object.entries(L).map(([k, t]) => `<span>${t}</span><div class="dots" role="img" aria-label="${h(s[k])} out of 5">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= s[k] ? "on" : ""}"></i>`).join("")}</div>`).join("")}</div></div></section>`;
  }

  const DRAW = { match_cv_to_job: match, salary_benchmark: salary, search_jobs: jobs, analyze_cv: cv, score_interview_answer: interview };
  /* results: [{name, result}] of one turn. The CV card is left out when the CV was only read to answer something else. */
  function render(results) {
    if (results.some((r) => r.name === "propose_application" && !r.result?.error)) return "";
    const found = results.filter((r) => DRAW[r.name] && r.result && !r.result.error);
    const main = found.filter((r) => r.name !== "analyze_cv");
    const pick = new Map();
    (main.length ? main : found).forEach((r) => pick.set(r.name + (r.result.job?.id || ""), r));
    return [...pick.values()].slice(-2).map((r) => DRAW[r.name](r.result)).join("");
  }
  return { render, jobLink };
})();
