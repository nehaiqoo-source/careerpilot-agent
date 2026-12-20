/* Voice commands: listen -> send -> Asha speaks -> listen again (hands-free).
   Uses the browser's SpeechRecognition. The mic is off while Asha is talking, so she never hears herself. */
const Voice = (() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let on = false, rec = null, quiet = 0, silence = null, interview = false;
  const btns = () => [document.getElementById("talk"), document.getElementById("mic")];
  const langSel = () => document.getElementById("voice-lang");

  const DIGIT = { zero: 0, oh: 0, o: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
  /* "job one oh one", "job number 101", "जॉब 101" -> JOB-101 */
  function clean(t) {
    return t.trim().replace(/जॉब(?=\s*(?:नंबर\s*)?\d)/g, "job").replace(/नंबर/g, "number")
      .replace(/\bjob((?:\s+(?:zero|oh|o|one|two|three|four|five|six|seven|eight|nine)){3})\b/gi, (_, w) => "JOB-" + w.trim().toLowerCase().split(/\s+/).map((d) => DIGIT[d]).join(""))
      .replace(/\bjob\s*(?:number|id|no\.?)?\s*[-#]?\s*(\d)\s?(\d)\s?(\d)\b/gi, "JOB-$1$2$3");
  }

  function paint() {
    const [talk, mic] = btns();
    talk.textContent = on ? "⏹ End conversation" : "🎙️ Talk to Asha";
    [talk, mic].forEach((b) => { b.classList.toggle("live", on); b.setAttribute("aria-pressed", String(on)); });
  }
  function drop() {
    clearTimeout(silence);
    const r = rec; rec = null;
    if (r) { r.onresult = r.onend = r.onerror = null; try { r.abort(); } catch {} }
  }
  function end(line) {
    on = false; quiet = 0; drop(); Asha.stop(); paint();
    $("#input").value = "";
    if (line) Asha.hold("concerned", 9000, line); else Asha.set("idle");
  }
  function local(text) { addMsg("agent", `<p>${esc(text)}</p>`); Asha.say(text); }

  async function submit(raw) {
    drop();
    $("#input").value = "";
    const text = clean(raw);
    const low = text.toLowerCase().replace(/[.!?।]/g, "").trim();
    if (!text) return listen();
    if (/^(stop|stop listening|bye|goodbye|ruko|ruk jao|chup|bas|bas karo|band karo|रुको|रुक जाओ|चुप|बस|बस करो|बंद करो)$/.test(low)) return end();
    if (low.length < 40 && /repeat|say (that|it) again|(phir|fir) se bolo|dobara bolo|फिर से बोलो|दोबारा बोलो/.test(low)) return Asha.repeat();
    if (/sample|सैंपल/.test(low) && /\b(cv|resume)\b|सीवी|रिज्यूम/.test(low)) { if (await loadSample()) return Asha.say("Sample CV is loaded. You can ask me to review it."); return listen(); }
    if (/^(please )?(approve|reject|submit|send it|bhej do|approve karo|reject karo|अप्रूव|अप्रूव करो|भेज दो)( it| please)?$/.test(low) && document.querySelector(".approval:not(.done)"))
      return local("Please check the cover note and click Approve or Reject on the screen. I never send an application by voice alone.");
    const ok = await send(text, true);
    if (!ok && on) setTimeout(listen, 3000);
  }

  function listen() {
    if (!on || rec) return;
    const r = new SR(); rec = r;
    r.lang = langSel().value; r.continuous = true; r.interimResults = true;
    let finalText = "", heard = "";
    const finish = () => { if (rec === r && heard.trim()) { quiet = 0; submit(heard); } };
    r.onresult = (e) => {
      finalText = ""; let interim = "";
      for (const x of e.results) (x.isFinal ? (finalText += x[0].transcript + " ") : (interim += x[0].transcript));
      heard = finalText + interim;
      $("#input").value = heard;
      clearTimeout(silence);
      // interview answers are long and have pauses, so wait longer there
      silence = setTimeout(finish, interview ? 4000 : 1600);
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return; // onend follows
      const msg = { "not-allowed": "I need microphone permission to hear you", "audio-capture": "I can't find a microphone" }[e.error]
        || "Speech recognition isn't available here. Please open me in Chrome";
      end(msg);
    };
    r.onend = () => {
      if (rec !== r) return;
      if (heard.trim()) return finish();
      rec = null;
      if (++quiet >= 3) return end("I'll stop listening now. Tap Talk when you need me");
      setTimeout(listen, 300);
    };
    Asha.set("listening", quiet ? "Still listening…" : "I'm listening…");
    try { r.start(); } catch { end("I couldn't start the microphone"); }
  }

  function toggle() {
    if (!SR) return Asha.hold("concerned", 9000, "Voice commands need Chrome, Edge or Safari");
    if (on) return end();
    on = true; quiet = 0; paint(); Asha.stop(); Asha.voice(true);
    listen();
  }
  function init() {
    langSel().value = localStorage.getItem("cp_lang") || "en-IN";
    langSel().addEventListener("change", (e) => { localStorage.setItem("cp_lang", e.target.value); if (rec) { drop(); listen(); } });
    btns().forEach((b) => b.addEventListener("click", toggle));
    Asha.onDone(() => { if (on) listen(); });
    paint();
  }
  return { init, pause: drop, clean, isOn: () => on, setInterview: (v) => { interview = v; } };
})();
Voice.init();
