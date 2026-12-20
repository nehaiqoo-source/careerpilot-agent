/* CareerPilot frontend: vanilla JS, no build step. */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let SID = localStorage.getItem("cp_session") || "";
let busy = false, hasCV = false, attached = null;

/* ---------- tiny safe markdown (escape first, then format) ---------- */
function md(src) {
  const lines = esc(src).split("\n");
  let html = "", inList = false, inTable = false;
  const inline = (t) => t
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<i>$2</i>")
    .replace(/(^|\s)_([^_\n]+)_/g, "$1<i>$2</i>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  for (const raw of lines) {
    const l = raw.trimEnd();
    if (/^\s*\|.*\|\s*$/.test(l)) {
      const cells = l.trim().slice(1, -1).split("|").map((c) => c.trim());
      if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
      if (inList) { html += "</ul>"; inList = false; }
      html += inTable ? "" : "<table>"; inTable = true;
      html += `<tr>${cells.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`; continue;
    }
    if (inTable) { html += "</table>"; inTable = false; }
    const li = l.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
    if (li) { if (!inList) { html += "<ul>"; inList = true; } html += `<li>${inline(li[1])}</li>`; continue; }
    if (inList) { html += "</ul>"; inList = false; }
    if (!l.trim()) continue;
    const h = l.match(/^#{1,4}\s+(.*)$/);
    if (h) { html += `<p><b>${inline(h[1])}</b></p>`; continue; }
    if (l.startsWith("&gt; ")) { html += `<blockquote>${inline(l.slice(5))}</blockquote>`; continue; }
    html += `<p>${inline(l)}</p>`;
  }
  if (inList) html += "</ul>";
  if (inTable) html += "</table>";
  return html;
}

/* ---------- status + session ---------- */
async function loadStatus() {
  const st = await (await fetch("/api/status")).json();
  const llm = $("#b-llm");
  llm.textContent = st.llm.live ? `LLM: ${st.llm.provider} · ${st.llm.model}` : "LLM: offline demo (add API key)";
  llm.className = "badge " + (st.llm.live ? "on" : "off");
  const tr = $("#b-trace");
  tr.textContent = st.tracing.enabled ? `Future AGI tracing: ${st.tracing.project}` : "Future AGI tracing: off";
  tr.className = "badge " + (st.tracing.enabled ? "on" : "off");
  tr.title = st.tracing.reason || "";
  const ev = $("#b-eval");
  ev.textContent = st.evals.engine === "off" ? "Evals: guardrail only" : `Evals: Future AGI (${st.evals.engine})`;
  ev.className = "badge " + (st.evals.engine === "off" ? "off" : "on");
}

async function loadSession() {
  const s = await (await fetch(`/api/session?session_id=${encodeURIComponent(SID)}`)).json();
  SID = s.id; localStorage.setItem("cp_session", SID);
  renderSession(s);
  (s.pending || []).forEach((a) => renderApproval(addMsg("agent", `<p>This application is still waiting for your approval:</p>`), a));
}

function renderSession(s) {
  hasCV = !!s.cv_loaded;
  $("#attach").classList.toggle("has-cv", hasCV);
  $("#attach").title = hasCV ? `CV loaded: ${s.cv_name}. Attach another to replace it` : "Attach your CV (PDF or TXT, max 3 MB)";
  const iv = s.interview || {};
  Voice.setInterview(!!iv.questions && (iv.index || 0) < iv.questions.length);
  const p = s.profile || {};
  const keys = Object.keys(p);
  $("#profile").innerHTML = (s.cv_loaded ? `<dt>CV</dt><dd>${esc(s.cv_name)}</dd>` : "") +
    (keys.length ? keys.map((k) => `<dt>${esc(k.replace(/_/g, " "))}</dt><dd>${esc(Array.isArray(p[k]) ? p[k].join(", ") : p[k])}</dd>`).join("")
      : `<dd class="muted" style="grid-column:1/-1">Nothing yet. Tell me the role, city or salary you want.</dd>`);
  const apps = s.applications || [];
  const pend = s.pending || [];
  $("#app-count").textContent = apps.length + (pend.length ? ` · ${pend.length} pending` : "");
  $("#apps").innerHTML = (apps.map((a) => `<li><b>${esc(a.job_id)} · ${esc(a.job_title)}</b>${esc(a.company)} <span class="pill ok">${esc(a.status)}</span> ${esc(a.applied_on)}<div class="tiny muted">${esc(a.next_step)}</div></li>`).join("") +
    pend.map((a) => `<li><b>${esc(a.job_id)} · ${esc(a.job_title)}</b>${esc(a.company)} <span class="pill warn">awaiting approval</span></li>`).join("")) ||
    `<li class="muted">No applications yet.</li>`;
}

/* ---------- CV ---------- */
async function postJSON(url, body) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.detail || r.statusText);
  return j;
}
/* A CV is attached like in any chat: pick, drop or paste it, then send (with or without a message). */
const REVIEW = "Review my CV and tell me the top 3 fixes";
function attach(a) {
  attached = a;
  const box = $("#attached");
  box.hidden = !a;
  box.innerHTML = a ? `<span class="file">📄 <span>${esc(a.name)}</span><button type="button" aria-label="Remove attachment">✕</button></span>` : "";
  if (!a) return;
  box.querySelector("button").addEventListener("click", () => { if (a.text) $("#input").value = a.text; attach(null); });
  $("#input").focus();
}
function attachFile(file) {
  if (!file) return;
  if (!/\.(pdf|txt|md)$/i.test(file.name)) return sysNote("⚠️ I can read PDF or TXT files. Please attach your CV in one of those formats.");
  if (file.size > 3 * 1024 * 1024) return sysNote("⚠️ That file is over 3 MB. Please attach a smaller one.");
  attach({ name: file.name, file });
}
async function uploadAttached(a) {
  if (a.text) return postJSON("/api/cv/text", { session_id: SID, text: a.text });
  const fd = new FormData(); fd.append("session_id", SID); fd.append("file", a.file);
  const r = await fetch("/api/cv/upload", { method: "POST", body: fd });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.detail || "Upload failed");
  return j;
}
$("#attach").addEventListener("click", () => $("#cv-file").click());
$("#cv-file").addEventListener("change", (e) => { attachFile(e.target.files[0]); e.target.value = ""; });
const chat = $(".chat");
const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
["dragover", "drop"].forEach((ev) => window.addEventListener(ev, (e) => { if (hasFiles(e)) { e.preventDefault(); chat.classList.toggle("drag", ev === "dragover"); } }));
window.addEventListener("dragleave", (e) => { if (!e.relatedTarget) chat.classList.remove("drag"); });
window.addEventListener("drop", (e) => { if (hasFiles(e)) attachFile(e.dataTransfer.files[0]); });
$("#input").addEventListener("paste", (e) => {
  const f = e.clipboardData.files[0];
  if (f) { e.preventDefault(); return attachFile(f); }
  const t = e.clipboardData.getData("text");
  const looksLikeCV = t.length > 500 && /\S+@\S+\.\S+/.test(t) && (t.match(/\b(experience|education|skills|projects|summary)\b/gi) || []).length >= 2;
  if (looksLikeCV) { e.preventDefault(); attach({ name: "Pasted CV", text: t }); }
});
async function loadSample() {
  try { renderSession(await postJSON("/api/cv/sample", { session_id: SID })); sysNote("Using the sample CV of Riya Sharma, a made-up backend developer."); return true; }
  catch (e) { sysNote("⚠️ " + e.message); return false; }
}
$("#cv-sample").addEventListener("click", async () => { if (!busy && await loadSample()) send(REVIEW); });

/* ---------- details panel: beside the chat on wide screens, a drawer on small ones ---------- */
const wide = matchMedia("(min-width: 1101px)");
function showPanel(open) {
  document.body.classList.toggle("panel-open", open);
  $("#panel-btn").setAttribute("aria-expanded", String(open));
  $("#panel-btn").textContent = open ? "✕ Hide details" : "🔎 Agent details";
}
$("#panel-btn").addEventListener("click", () => showPanel(!document.body.classList.contains("panel-open")));
wide.addEventListener("change", () => showPanel(wide.matches));
window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !wide.matches) showPanel(false); });
showPanel(wide.matches);
$("#reset").addEventListener("click", async () => {
  if (busy || !confirm("Start a new chat? This clears your CV, memory and applications.")) return;
  renderSession(await postJSON("/api/session/reset", { session_id: SID }));
  attach(null); Asha.stop(); Asha.set("idle");
  $("#messages").querySelectorAll(".msg:not(.intro)").forEach((n) => n.remove());
  $("#trace").innerHTML = '<p class="muted tiny">Send a message and each step will show up here.</p>';
});

/* ---------- chat ---------- */
function addMsg(role, html) {
  const d = document.createElement("div");
  d.className = `msg ${role}`;
  d.innerHTML = `${role === "agent" ? `<div class="mini">${ASHA_SVG}</div>` : ""}<div class="bubble">${html}</div>`;
  $("#messages").appendChild(d);
  d.scrollIntoView({ behavior: "smooth", block: "end" });
  return d.querySelector(".bubble");
}
/* Long answers open at their first line; short ones sit at the bottom */
function reveal(bubble) {
  const tall = bubble.offsetHeight > $("#messages").clientHeight - 40;
  bubble.scrollIntoView({ behavior: "smooth", block: tall ? "start" : "end" });
}
function sysNote(text) { addMsg("agent", `<p class="muted">${esc(text)}</p>`); }

function newTurn(text) {
  const t = document.createElement("div");
  t.className = "turn";
  t.innerHTML = `<div class="turn-h"><span>“${esc(text.slice(0, 60))}${text.length > 60 ? "…" : ""}”</span><span class="turn-time"></span></div>`;
  const tr = $("#trace");
  if (tr.querySelector("p.muted")) tr.innerHTML = "";
  tr.prepend(t);
  return t;
}
function step(turn, cls, title, body) {
  const s = document.createElement("div");
  s.className = `step ${cls}`;
  s.innerHTML = `<div class="t">${title}</div>${body || ""}`;
  turn.appendChild(s);
  return s;
}
const pre = (o) => `<pre>${esc(typeof o === "string" ? o : JSON.stringify(o, null, 2))}</pre>`;

async function send(text, voice = false) {
  const file = attached;
  if (busy || (!text.trim() && !file)) return false;
  const typed = text;
  text = text.trim() || REVIEW;
  let answered = false;
  Voice.pause();
  busy = true; $("#send").disabled = true;
  Asha.stop(); Asha.set("thinking");
  addMsg("user", (file ? `<span class="file">📄 <span>${esc(file.name)}</span></span>` : "") + esc(text));
  const bubble = addMsg("agent", `<span class="typing">${file ? "reading your CV" : "thinking"}…</span>`);
  if (file) {
    attach(null);
    try { renderSession(await uploadAttached(file)); }
    catch (e) {
      bubble.innerHTML = `<p>⚠️ ${esc(e.message)}</p>`;
      Asha.hold("concerned", 5000, "I couldn't read that file");
      $("#input").value = typed;
      busy = false; $("#send").disabled = false;
      return false;
    }
  }
  const turn = newTurn(text);
  const t0 = performance.now();
  const toolSteps = {};
  let draft = null;
  const approvals = [];
  try {
    const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session_id: SID, message: text, voice }) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || r.statusText);
    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (line) handle(JSON.parse(line));
      }
    }
  } catch (e) {
    bubble.innerHTML = `<p class="muted">⚠️ ${esc(e.message)}</p>`;
    Asha.hold("concerned", 5000, "Something went wrong");
  } finally {
    busy = false; $("#send").disabled = false;
    turn.querySelector(".turn-time").textContent = ((performance.now() - t0) / 1000).toFixed(1) + "s";
  }
  return answered;

  function handle(ev) {
    switch (ev.type) {
      case "status": bubble.innerHTML = `<span class="typing">${esc(ev.text)}…</span>`; break;
      case "llm": step(turn, "llm", `🧠 ${ev.plan ? "Planner" : "LLM call"} #${ev.step}`, `<div class="tiny muted">${esc(ev.model)}${ev.plan ? " · plan: " + esc(ev.plan.join(" → ") || "(no tool)") : ""}</div>`); break;
      case "note": step(turn, "llm", "💭 Agent note", `<div class="tiny">${esc(ev.text)}</div>`); break;
      case "tool_call":
        bubble.innerHTML = `<span class="typing">using ${esc(ev.name)}…</span>`;
        Asha.tool(ev.name);
        toolSteps[ev.id] = step(turn, "tool", `🔧 ${esc(ev.name)}`, `<details><summary>input</summary>${pre(ev.args)}</details>`);
        break;
      case "tool_result": {
        const s = toolSteps[ev.id] || step(turn, "tool", `🔧 ${esc(ev.name)}`);
        s.querySelector(".t").innerHTML += ` <span class="tiny muted">${ev.ms} ms</span>${ev.result && ev.result.error ? ' <span class="pill bad">error</span>' : ""}`;
        s.insertAdjacentHTML("beforeend", `<details><summary>output</summary>${pre(ev.result)}</details>`);
        break;
      }
      case "guard": {
        const ok = ev.passed;
        step(turn, `guard ${ok ? "pass" : "fail"}`, `🛡️ Grounding guardrail ${ev.attempt > 1 ? "(re-check)" : ""}: ${ok ? "passed" : "FLAGGED"}`,
          `<div class="tiny muted">${ev.checked_claims} claims checked against tool outputs / CV</div>${ok ? "" : pre(ev.unsupported)}`);
        break;
      }
      case "draft": draft = ev.text; break;
      case "revision": Asha.set("concerned"); step(turn, "guard fail", "🔁 Self-correction", `<div class="tiny">The check found a claim with no source, so the answer is being rewritten.</div>`); break;
      case "answer": {
        let html = md(ev.text || "(no answer)");
        html += `<div class="meta"><span class="pill ${ev.grounded ? "ok" : "warn"}">${ev.grounded ? "✓ grounded in tool data" : "⚠ partially unverified"}</span></div>`;
        if (draft) html += `<details class="draft"><summary>The first draft had claims I couldn't back up. See it</summary>${md(draft)}</details>`;
        bubble.innerHTML = html;
        answered = true;
        Asha.say(ev.text || "", ev.speech);
        approvals.splice(0).forEach((a) => renderApproval(bubble, a));
        reveal(bubble);
        break;
      }
      case "eval": {
        if (ev.available) {
          step(turn, "eval", `📏 Future AGI eval · ${esc(ev.metric)}: ${ev.score}${ev.approximate ? " (approx.)" : ""}`, `<div class="tiny muted">${esc(ev.reason)}</div>`);
          bubble.querySelector(".meta")?.insertAdjacentHTML("beforeend", `<span class="pill ${ev.passed ? "ok" : "warn"}">${esc(ev.metric)} ${ev.score}</span>`);
        } else {
          step(turn, "eval", "📏 Future AGI eval: skipped", `<div class="tiny muted">${esc(ev.reason)}</div>`);
        }
        break;
      }
      case "approval": if (ev.action) approvals.push(ev.action); break;
      case "session": renderSession(ev.session); break;
      case "error": Asha.hold("concerned", 5000, "Something went wrong"); step(turn, "err", "❌ Error", `<div class="tiny">${esc(ev.text)}</div>`); bubble.innerHTML = `<p>⚠️ ${esc(ev.text)}</p>`; break;
      case "done": if (ev.trace_id) turn.querySelector(".turn-h").insertAdjacentHTML("beforeend", `<span class="tiny muted" title="Future AGI trace id">trace ${esc(ev.trace_id.slice(0, 8))}…</span>`); break;
    }
  }
}

function renderApproval(bubble, a) {
  const node = $("#tpl-approval").content.firstElementChild.cloneNode(true);
  node.querySelector(".approval-job").innerHTML = `<b>${esc(a.job_id)} · ${esc(a.job_title)}</b> @ ${esc(a.company)}`;
  node.querySelector(".approval-note").value = a.cover_note;
  const c = a.claim_check || {};
  const flags = [...(c.invented_numbers || []).map((n) => `number “${n}” not in your CV`), ...(c.invented_skills || []).map((n) => `skill “${n}” not in your CV`)];
  node.querySelector(".approval-check").innerHTML = flags.length
    ? `<span class="pill bad">claim check</span> ${esc(flags.join("; "))}. Fix this before you approve.`
    : `<span class="pill ok">claim check passed</span> no numbers or skills beyond your CV${(c.placeholders_for_user || []).length ? " · fill the [placeholders]" : ""}`;
  const act = async (approve) => {
    const note = node.querySelector(".approval-note").value;
    if (approve && /\[[^\]]+\]/.test(note) && !confirm("The note still has [placeholders]. Submit anyway?")) return;
    try {
      const r = await postJSON("/api/approve", { session_id: SID, action_id: a.action_id, approve, cover_note: note });
      renderSession(r.session);
      node.classList.add("done");
      Asha.stop();
      if (approve) Asha.hold("happy", 4000, "Added to your tracker!"); else Asha.hold("idle", 3000, "Okay, nothing was sent");
      node.querySelector(".approval-actions").innerHTML = approve ? '<span class="pill ok">✓ Approved and added to your tracker</span>' : '<span class="pill">Rejected. Nothing was sent.</span>';
    } catch (e) { alert(e.message); }
  };
  node.querySelector(".ok").addEventListener("click", () => act(true));
  node.querySelector(".no").addEventListener("click", () => act(false));
  bubble.appendChild(node);
}

$("#composer").addEventListener("submit", (e) => { e.preventDefault(); const v = $("#input").value; $("#input").value = ""; send(v); });
$("#input").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#composer").requestSubmit(); } });
$("#input").addEventListener("input", (e) => { e.target.style.height = "auto"; e.target.style.height = Math.min(180, e.target.scrollHeight) + "px"; });
$("#chips").addEventListener("click", (e) => { const q = e.target.dataset?.q; if (q) send(q); });

// wait for voice.js, which loads after this file
document.addEventListener("DOMContentLoaded", () => { loadStatus(); loadSession(); });
