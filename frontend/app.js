/* CareerPilot frontend: vanilla JS, no build step. */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let SID = localStorage.getItem("cp_session") || "";
/* on a password-protected server an expired login sends you back to the login page */
const rawFetch = window.fetch;
window.fetch = async (...args) => { const r = await rawFetch(...args); if (r.status === 401) location.reload(); return r; };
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
  llm.textContent = st.llm.live ? `${st.llm.model}, through ${st.llm.provider}` : "No AI key, set answers only";
  llm.className = "badge " + (st.llm.live ? "on" : "off");
  const tr = $("#b-trace");
  tr.textContent = st.tracing.enabled ? `Future AGI traces: ${st.tracing.project}` : "Future AGI traces are off";
  tr.className = "badge " + (st.tracing.enabled ? "on" : "off");
  tr.title = st.tracing.reason || "";
  const ev = $("#b-eval");
  ev.textContent = st.evals.engine === "off" ? "Future AGI scores are off" : `Future AGI scores (${st.evals.engine})`;
  if (st.live?.count) $("#foot").textContent = `Asha is an AI. ${st.live.count} real jobs from ${st.live.companies} companies. The salary figures are demo data.`;
  ev.className = "badge " + (st.evals.engine === "off" ? "off" : "on");
}

async function loadSession() {
  const s = await (await fetch(`/api/session?session_id=${encodeURIComponent(SID)}`)).json();
  SID = s.id; localStorage.setItem("cp_session", SID);
  renderSession(s);
  (s.pending || []).forEach((a) => renderApproval(addMsg("agent", `<p>You have an application waiting.</p>`), a));
}

function renderSession(s) {
  hasCV = !!s.cv_loaded;
  $("#attach").classList.toggle("has-cv", hasCV);
  $("#attach").title = hasCV ? `CV loaded: ${s.cv_name}. Attach another to replace it` : "Attach your CV (PDF or TXT, up to 3 MB)";
  const iv = s.interview || {};
  Voice.setInterview(!!iv.questions && (iv.index || 0) < iv.questions.length);
  window.AshaLive?.setInterview(!!iv.questions && (iv.index || 0) < iv.questions.length); // asha-live
  const p = s.profile || {};
  const keys = Object.keys(p);
  $("#profile").innerHTML = (s.cv_loaded ? `<dt>CV</dt><dd>${esc(s.cv_name)}</dd>` : "") +
    (keys.length ? keys.map((k) => `<dt>${esc(k.replace(/_/g, " "))}</dt><dd>${esc(Array.isArray(p[k]) ? p[k].join(", ") : p[k])}</dd>`).join("")
      : `<dd class="muted" style="grid-column:1/-1">Nothing yet. Tell her the role, city or salary you want.</dd>`);
  const apps = s.applications || [];
  const pend = s.pending || [];
  $("#app-count").textContent = pend.length ? `${apps.length ? apps.length + " done, " : ""}${pend.length} waiting` : apps.length;
  $("#apps").innerHTML = (apps.map((a) => `<li><b>${esc(a.job_title)} (${esc(a.job_id)})</b>${esc(a.company)} <span class="pill ok">${esc(a.status)}</span> ${esc(a.applied_on)}<div class="tiny muted">${esc(a.next_step)}</div></li>`).join("") +
    pend.map((a) => `<li><b>${esc(a.job_title)} (${esc(a.job_id)})</b>${esc(a.company)} <span class="pill warn">waiting for you</span></li>`).join("")) ||
    `<li class="muted">Nothing here yet.</li>`;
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
  box.innerHTML = a ? `<span class="file">${icon("file")}<span>${esc(a.name)}</span><button type="button" aria-label="Remove file">${icon("close")}</button></span>` : "";
  if (!a) return;
  box.querySelector("button").addEventListener("click", () => { if (a.text) $("#input").value = a.text; attach(null); });
  $("#input").focus();
}
function attachFile(file) {
  if (!file) return;
  if (!/\.(pdf|txt|md)$/i.test(file.name)) return sysNote("I can only read PDF and TXT files. Save your CV as one of those and attach it again.");
  if (file.size > 3 * 1024 * 1024) return sysNote("That file is over 3 MB. Attach a smaller one.");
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
  try { renderSession(await postJSON("/api/cv/sample", { session_id: SID })); sysNote("This is Riya Sharma's CV. She's a made-up backend developer."); return true; }
  catch (e) { sysNote("" + e.message); return false; }
}
$("#cv-sample").addEventListener("click", async () => { if (busy) return; document.body.classList.add("started"); if (await loadSample()) send(REVIEW); });
$("#intro-attach").addEventListener("click", () => $("#cv-file").click());

/* ---------- details panel: beside the chat on wide screens, a drawer on small ones ---------- */
const wide = matchMedia("(min-width: 1200px)");
function showPanel(open) {
  document.body.classList.toggle("panel-open", open);
  $("#panel-btn").setAttribute("aria-expanded", String(open));
  $("#panel-btn").innerHTML = `${icon("steps")}<span>${open ? "Hide steps" : "See her steps"}</span>`;
  $("#panel-btn").setAttribute("aria-label", open ? "Hide steps" : "See her steps");
}
$("#panel-btn").addEventListener("click", () => showPanel(!document.body.classList.contains("panel-open")));
$("#panel-close").addEventListener("click", () => { showPanel(false); $("#panel-btn").focus(); });
window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !wide.matches) showPanel(false); });
showPanel(false);
$("#reset").addEventListener("click", async () => {
  if (busy || !confirm("Start a new chat? Your CV, saved details and applications will be cleared.")) return;
  renderSession(await postJSON("/api/session/reset", { session_id: SID }));
  attach(null); Asha.stop(); Asha.set("idle");
  window.AshaLive?.calm(); // asha-live
  document.body.classList.remove("started");
  $("#messages").querySelectorAll(".msg").forEach((n) => n.remove());
  $("#trace").innerHTML = '<p class="muted">Ask something and each step shows up here.</p>';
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
  t.innerHTML = `<div class="turn-h"><span>${esc(text.slice(0, 60))}${text.length > 60 ? "..." : ""}</span><span class="turn-time"></span></div>`;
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
  document.body.classList.add("started");
  busy = true; $("#send").disabled = true;
  Asha.stop(); Asha.set("thinking");
  window.AshaLive?.sent(text); // asha-live
  addMsg("user", (file ? `<span class="file">${icon("file")}<span>${esc(file.name)}</span></span>` : "") + esc(text));
  const bubble = addMsg("agent", `<span class="typing">${file ? "Reading your CV" : "Thinking"}</span>`);
  if (file) {
    attach(null);
    try { renderSession(await uploadAttached(file)); }
    catch (e) {
      bubble.innerHTML = `<p>${esc(e.message)}</p>`;
      Asha.hold("concerned", 5000, "I couldn't read that file");
      window.AshaLive?.calm(); // asha-live
      $("#input").value = typed;
      busy = false; $("#send").disabled = false;
      return false;
    }
  }
  const turn = newTurn(text);
  const t0 = performance.now();
  const toolSteps = {};
  let draft = null, facts = 0;
  const results = [];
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
    bubble.innerHTML = `<p class="muted">${esc(e.message)}</p>`;
    Asha.hold("concerned", 5000, "Something went wrong");
    window.AshaLive?.answered({ userText: text, replyMeta: { error: true } }); // asha-live
  } finally {
    busy = false; $("#send").disabled = false;
    turn.querySelector(".turn-time").textContent = ((performance.now() - t0) / 1000).toFixed(1) + "s";
  }
  return answered;

  function handle(ev) {
    switch (ev.type) {
      case "status": bubble.innerHTML = `<span class="typing">Thinking</span>`; break;
      case "llm": step(turn, "llm", `${ev.plan ? "Plan" : "Model call"} ${ev.step}`, `<div class="tiny muted">${esc(ev.model)}${ev.plan ? ": " + esc(ev.plan.join(", ") || "no tool needed") : ""}</div>`); break;
      case "note": step(turn, "llm", "Note", `<div class="tiny">${esc(ev.text)}</div>`); break;
      case "tool_call":
        Asha.tool(ev.name);
        bubble.innerHTML = `<span class="typing">${esc($(".asha-line").textContent)}</span>`;
        toolSteps[ev.id] = step(turn, "tool", esc(ev.name), `<details><summary>What went in</summary>${pre(ev.args)}</details>`);
        break;
      case "tool_result": {
        results.push({ name: ev.name, result: ev.result });
        const s = toolSteps[ev.id] || step(turn, "tool", esc(ev.name));
        s.querySelector(".t").innerHTML += ` <span class="tiny muted">${ev.ms} ms</span>${ev.result && ev.result.error ? ' <span class="pill bad">error</span>' : ""}`;
        s.insertAdjacentHTML("beforeend", `<details><summary>What came back</summary>${pre(ev.result)}</details>`);
        break;
      }
      case "guard": {
        const ok = ev.passed; facts = ev.checked_claims;
        step(turn, `guard ${ok ? "pass" : "fail"}`, `Fact check${ev.attempt > 1 ? ", second try" : ""}: ${ok ? "passed" : "problem found"}`,
          `<div class="tiny muted">${ev.checked_claims} facts compared with the tool results and your CV</div>${ok ? "" : pre(ev.unsupported)}`);
        break;
      }
      case "draft": draft = ev.text; break;
      case "revision": Asha.set("concerned"); step(turn, "guard fail", "Rewriting the answer", `<div class="tiny">One claim had no source, so she is writing it again.</div>`); break;
      case "answer": {
        let html = md(ev.text || "(no answer)");
        html += Cards.render(results);
        html += `<div class="meta">${!ev.grounded ? `<button type="button" class="proof warn">Some of this isn't confirmed. See why</button>` : facts ? `<button type="button" class="proof">${icon("check")}${facts} ${facts === 1 ? "fact" : "facts"} checked</button>` : ""}</div>`;
        if (draft) html += `<details class="draft"><summary>My first draft had something I couldn't back up</summary>${md(draft)}</details>`;
        bubble.innerHTML = html;
        answered = true;
        window.AshaLive?.answered({ userText: text, toolResults: results, replyMeta: { grounded: ev.grounded } }); // asha-live
        Asha.say(ev.text || "", ev.speech);
        approvals.splice(0).forEach((a) => renderApproval(bubble, a));
        reveal(bubble);
        break;
      }
      case "eval": {
        if (ev.available) {
          step(turn, "eval", `Future AGI score: ${ev.score}${ev.approximate ? " (rough)" : ""}`, `<div class="tiny muted">${esc(ev.metric)}. ${esc(ev.reason)}</div>`);
          bubble.querySelector(".meta")?.insertAdjacentHTML("beforeend", `<span>Future AGI score ${ev.score} of 1</span>`);
        } else {
          step(turn, "eval", "Future AGI score: skipped", `<div class="tiny muted">${esc(ev.reason)}</div>`);
        }
        break;
      }
      case "approval": if (ev.action) approvals.push(ev.action); break;
      case "session": renderSession(ev.session); break;
      case "error": Asha.hold("concerned", 5000, "Something went wrong"); window.AshaLive?.answered({ userText: text, replyMeta: { error: true } }); /* asha-live */ step(turn, "err", "Error", `<div class="tiny">${esc(ev.text)}</div>`); bubble.innerHTML = `<p>${esc(ev.text)}</p>`; break;
      case "done": if (ev.trace_id) turn.querySelector(".turn-h").insertAdjacentHTML("beforeend", `<span class="tiny muted" title="Future AGI trace id">trace ${esc(ev.trace_id.slice(0, 8))}</span>`); break;
    }
  }
}

function renderApproval(bubble, a) {
  const node = $("#tpl-approval").content.firstElementChild.cloneNode(true);
  node.querySelector(".approval-job").innerHTML = `${esc(a.job_title)} (${esc(a.job_id)}), ${esc(a.company)}`;
  node.querySelector(".approval-note").value = a.cover_note;
  const c = a.claim_check || {};
  const flags = [...(c.invented_numbers || []).map((n) => `"${n}" is a number your CV doesn't have`), ...(c.invented_skills || []).map((n) => `"${n}" is a skill your CV doesn't have`)];
  const check = node.querySelector(".approval-check");
  check.classList.toggle("bad", !!flags.length);
  check.textContent = flags.length ? `${flags.join(". ")}. Fix this before you approve.`
    : `Every number and skill in this note is in your CV.${(c.placeholders_for_user || []).length ? " Fill in the [brackets]." : ""}`;
  const act = async (approve) => {
    const note = node.querySelector(".approval-note").value;
    if (approve && /\[[^\]]+\]/.test(note) && !confirm("Some [brackets] are still empty. Approve anyway?")) return;
    try {
      const r = await postJSON("/api/approve", { session_id: SID, action_id: a.action_id, approve, cover_note: note });
      renderSession(r.session);
      node.classList.add("done");
      Asha.stop();
      if (approve) Asha.hold("happy", 4000, "Added to your tracker"); else Asha.hold("idle", 3000, "Okay, I won't use it");
      if (approve) window.AshaLive?.answered({ replyMeta: { approved: true } }); // asha-live
      node.querySelector(".approval-actions").innerHTML = approve ? `<span class="stamp">Approved</span>${a.url ? `<button class="btn copy" type="button">Copy the note</button>${Cards.jobLink(a.url, "Open the job page")}<span class="muted">Submit it there yourself. It is in your tracker now.</span>` : '<span class="muted">It is in your tracker now.</span>'}` : '<span class="muted">Rejected. Nothing was sent.</span>';
      node.querySelector(".copy")?.addEventListener("click", async (e) => { await navigator.clipboard.writeText(note); e.target.textContent = "Copied"; });
    } catch (e) { alert(e.message); }
  };
  node.querySelector(".ok").addEventListener("click", () => act(true));
  node.querySelector(".no").addEventListener("click", () => act(false));
  bubble.appendChild(node);
}

$("#composer").addEventListener("submit", (e) => { e.preventDefault(); const v = $("#input").value; $("#input").value = ""; $("#input").style.height = ""; send(v); });
$("#input").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#composer").requestSubmit(); } });
$("#input").addEventListener("input", (e) => { e.target.style.height = "auto"; e.target.style.height = Math.min(180, e.target.scrollHeight) + "px"; });
document.addEventListener("click", (e) => {
  const q = e.target.closest?.("[data-q]")?.dataset.q;
  if (q) send(q);
  if (e.target.closest?.(".proof")) showPanel(true);
});

// wait for voice.js, which loads after this file
document.addEventListener("DOMContentLoaded", () => { loadStatus(); loadSession(); });
