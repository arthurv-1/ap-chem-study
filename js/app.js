(function () {
  const E = window.Engine, D = window.APC, KEY = "apchem-v1", SIZE = 10;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const app = $("#app");
  const Q = Object.fromEntries(D.questions.map((q) => [q.id, q])), L = Object.fromEntries(D.lessons.map((l) => [l.id, l]));
  const T = Object.fromEntries(D.units.flatMap((u) => u.topics).map((t) => [t.id, t]));
  const NAMES = { 1: "Atoms", 2: "Bonding", 3: "Forces, Gases and Solutions", 4: "Reactions", 5: "Kinetics", 6: "Thermochemistry", 7: "Equilibrium", 8: "Acids and Bases", 9: "Entropy and Electrochemistry" };
  const SHORT = { "2.1": "Types of bonds", "2.2": "Bond length and energy", "2.3": "Ionic solids", "2.4": "Metals and alloys", "2.5": "Lewis diagrams", "2.6": "Resonance and formal charge", "2.7": "Shapes and hybridization" };
  const svg = (x) => `<svg viewBox="0 0 64 48" aria-hidden="true">${x}</svg>`, dot = (x, y, r) => `<circle class="f" cx="${x}" cy="${y}" r="${r || 2.2}"/>`, ring = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  const ICON = {
    any: svg('<path d="M27 5h10M29 5v14L16 41h32L35 19V5M22 32h20"/>'),
    "2.1": svg(ring(23, 24, 17) + ring(41, 24, 17) + dot(32, 20) + dot(32, 28)),
    "2.2": svg('<path class="d" d="M4 14h56"/><path d="M8 3c3 25 6 38 11 38 8 0 9-25 41-25"/>' + dot(19, 41, 3)),
    "2.3": svg([0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => ((r + c) % 2 ? dot(11 + c * 14, 10 + r * 14, 4) : ring(11 + c * 14, 10 + r * 14, 6))).join("")).join("")),
    "2.4": svg([0, 1].map((r) => [0, 1, 2].map((c) => ring(13 + c * 19, 14.5 + r * 19, 9)).join("")).join("") + dot(22.5, 24, 3.4) + dot(41.500, 24, 3.4)),
    "2.5": svg(ring(32, 24, 9) + dot(28, 7) + dot(36, 7) + dot(28, 41) + dot(36, 41) + dot(14, 20) + dot(14, 28) + dot(50, 20) + dot(50, 28)),
    "2.6": svg('<path d="M32 3 50 13.500v21L32 45 14 34.500v-21z"/><circle class="d" cx="32" cy="24" r="11"/>'),
    "2.7": svg('<path d="M32 22V8M29 26 15 36M35 26l14 10M32 28v10"/>' + ring(32, 24, 4) + dot(32, 6, 3.4) + dot(12, 38, 3.4) + dot(52, 38, 3.4) + dot(32, 42, 3.4)),
  };
  const tn = (t) => SHORT[t.id] || t.name;
  const CHAPTERS = { 2: "Chapters 8 and 9" }; // class textbook chapters for each AP unit
  const HOW = { vocab: "One sentence is enough.", short: "Just a word or two.", explain: "Write 2 or 3 sentences, like on the exam.", calc: "Work it out on paper, then type your answer.", mc: "Pick one." };
  const MISTAKES = { concept: "Didn’t get the idea", vocab: "Forgot the word", math: "Math", units: "Units", careless: "Careless" };
  const unitQs = (n) => D.questions.filter((q) => q.topic.split(".")[0] === String(n));
  const readyUnits = D.units.filter((u) => unitQs(u.n).length);
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

  /* ---------- storage ---------- */
  let st = E.blank(), storageOk = true;
  try { const raw = localStorage.getItem(KEY); if (raw) st = E.clean(JSON.parse(raw)); } catch (e) { storageOk = false; }
  function save() {
    st.changed = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { toast("Couldn’t save. This browser is blocking storage, so export a backup before you close."); }
  }
  let toastTimer;
  function toast(m) { const t = $("#toast"); t.textContent = m; t.className = "on"; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.className = ""), 4500); }

  /* ---------- navigation ---------- */
  let quiz = null;
  const PAGES = { home, progress, settings };
  function route() {
    let p = location.hash.slice(1) || "home";
    if ((p === "quiz" && !quiz) || (p !== "quiz" && !PAGES[p])) p = "home";
    document.body.dataset.page = p;
    p === "quiz" ? show() : PAGES[p]();
    window.scrollTo(0, 0);
  }
  const go = (p) => (location.hash === "#" + p ? route() : (location.hash = p));
  window.addEventListener("hashchange", route);
  function start(name, pool) { // pool is a function, so "10 more" always uses fresh progress
    const items = E.quiz(st, pool(), SIZE, Date.now()).map((id) => ({ id }));
    if (!items.length) { toast("No questions there yet."); return; }
    quiz = { name, pool, items, i: 0, results: [] }; go("quiz");
  }

  /* ---------- home ---------- */
  const known = (qs) => qs.filter((q) => st.cards[q.id] && st.cards[q.id].box > 0).length;
  const dueQs = () => { const d = E.today(); return E.allowed(st, D.questions).filter((q) => st.cards[q.id] && st.cards[q.id].due <= d); };
  const testQs = () => E.allowed(st, D.questions).filter((q) => st.testTopics.includes(q.topic));
  function home() {
    const due = dueQs().length, left = E.daysToTest(st), tq = left != null && left >= 0 ? testQs().length : 0;
    const when = left === 0 ? "today" : left === 1 ? "tomorrow" : `in ${left} days`;
    const main = readyUnits.find((u) => u.n === st.unit) || readyUnits[0], k0 = known(unitQs(main.n));
    app.innerHTML = `<div class="hero">${tq ? `<button class="badge" id="test">Test ${when}: practice for it</button>` : ""}
        <h1 class="title">AP Chem made <u>Easy</u></h1><p class="tag">Real questions, typed answers, and an explanation every time you miss.</p>
        <div class="row"><button class="btn main" data-u="${main.n}">${k0 ? "Keep going" : `Start ${NAMES[main.n]}`}</button>${due ? `<button class="btn" id="due">Review ${plural(due, "old question")}</button>` : `<button class="btn" id="pick">Pick a topic</button>`}</div></div>
      ${readyUnits.map((u) => { const qs = unitQs(u.n), k = known(qs); return `<div class="unit" id="u${u.n}"><h2>${NAMES[u.n]}</h2><p class="sub"><b>${CHAPTERS[u.n] || `AP Unit ${u.n}`}</b><br>${CHAPTERS[u.n] ? `AP Unit ${u.n}, ` : ""}${k} of ${qs.length} questions learned</p>
        <div class="tiles"><button class="tile all" data-u="${u.n}"><span class="arrow">→</span><b>Whole unit</b><small>Mix of all ${u.topics.length} topics</small></button>
        ${u.topics.map((t) => { const q = D.questions.filter((x) => x.topic === t.id), n = known(q); return `<button class="tile" data-t="${t.id}">${ICON[t.id] || ICON.any}<b>${esc(tn(t))}</b><small>${n ? `${n} of ${q.length} learned` : plural(q.length, "question")}</small></button>`; }).join("")}</div></div>`; }).join("")}
      <div class="unit"><h2>Coming next</h2><ul class="soon">${D.units.filter((u) => !unitQs(u.n).length).map((u) => `<li><span>${u.n}</span>${NAMES[u.n]}</li>`).join("")}</ul></div>`;
    if ($("#pick")) $("#pick").onclick = () => $("#u" + main.n).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    $$("[data-u]").forEach((b) => (b.onclick = () => start(NAMES[b.dataset.u], () => E.allowed(st, unitQs(b.dataset.u)))));
    $$("[data-t]").forEach((b) => (b.onclick = () => start(tn(T[b.dataset.t]), () => D.questions.filter((q) => q.topic === b.dataset.t))));
    if ($("#test")) $("#test").onclick = () => start("Test practice", testQs);
    if ($("#due")) $("#due").onclick = () => start("Review", dueQs);
  }

  /* ---------- quiz ---------- */
  function show() {
    const s = quiz, it = s.items[s.i];
    if (!it) return finish();
    app.innerHTML = `<div class="meta"><span>${esc(s.name)}</span><span>${s.i + 1} of ${s.items.length}</span><button class="link" id="quit">Stop</button></div><div class="bar"><i style="width:${(s.i / s.items.length) * 100}%"></i></div><div id="stage"></div>`;
    $("#quit").onclick = () => { s.i = s.items.length; show(); };
    ask(Q[it.id], it);
  }
  function next() { quiz.i++; show(); window.scrollTo(0, 0); }
  function lesson(l) {
    return `<details class="help"><summary>Help me with this</summary><h3>${l.title}</h3>${l.body.map((p) => `<p>${p}</p>`).join("")}${l.fig ? `<figure>${D.figs[l.fig]}</figure>` : ""}
      <dl>${l.terms.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>
      <h3>Example</h3><p>${l.example.q}</p><ol>${l.example.steps.map((x) => `<li>${x}</li>`).join("")}</ol><p><b>Answer:</b> ${l.example.answer}</p></details>`;
  }

  function ask(q, it) {
    const stage = $("#stage");
    const form = q.kind === "vocab" && q.accept ? "short" : q.kind; // vocab that wants just the term
    const input = {
      vocab: `<textarea id="a" rows="3"></textarea>`,
      short: `<input id="a" type="text" autocomplete="off" autocapitalize="off" spellcheck="false">`,
      explain: `<textarea id="a" rows="5"></textarea>`,
      calc: `<div class="calc${q.units ? "" : " one"}"><label>Number<input id="a" type="text" autocomplete="off"></label>${q.units ? `<label>Units<input id="u" type="text" autocomplete="off" autocapitalize="off" spellcheck="false"></label>` : ""}</div>`,
      mc: `<div class="mc">${(q.choices || []).map((c, i) => `<button type="button" class="btn" data-c="${i}">${c}</button>`).join("")}</div>`,
    }[form];
    stage.innerHTML = `<form class="q card">${it.retry ? `<p class="hint">You missed this one earlier. Try it again.</p>` : ""}<p class="qt">${q.q}</p><p class="hint">${HOW[form]}${q.sf ? " Sig figs count." : ""}</p>${input}
      ${q.kind === "mc" ? "" : `<div class="row"><button class="btn main">Check</button><button type="button" class="btn" id="idk">I don’t know</button></div>`}${lesson(L[q.lesson])}</form><div id="fb" aria-live="polite"></div>`;
    const f = $("form", stage), a = $("#a");
    if (a) { a.setAttribute("aria-label", q.kind === "calc" ? "Number" : "Your answer"); if (matchMedia("(pointer:fine)").matches) a.focus(); if (a.tagName === "TEXTAREA") a.onkeydown = (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) f.requestSubmit(); }; }
    const lock = () => { $$("input,textarea,button", f).forEach((x) => (x.disabled = true)); const r = $(".row", f); if (r) r.hidden = true; $(".help", stage).open = false; };
    if (q.kind === "mc") $$("[data-c]", f).forEach((b) => (b.onclick = () => {
      lock(); const ok = +b.dataset.c === q.answer; b.classList.add(ok ? "good" : "bad"); $(`[data-c="${q.answer}"]`, f).classList.add("good");
      feedback(q, it, { result: ok ? "right" : "wrong", mistake: "concept" });
    }));
    else {
      $("#idk").onclick = () => { lock(); feedback(q, it, { result: "wrong", skipped: true }); };
      f.onsubmit = (e) => {
        e.preventDefault();
        if (!a.value.trim()) { toast("Type an answer first, or tap “I don’t know.”"); return; }
        if (q.kind === "calc") {
          const r = E.checkCalc(q, a.value, $("#u") ? $("#u").value : "");
          if (!r.parsed) { toast("I couldn’t read that number. Try something like -184 or 1.5e3."); return; }
          if ($("#u") && !$("#u").value.trim()) { toast("Add units too."); $("#u").focus(); return; }
          lock(); feedback(q, it, r);
        } else if (q.kind === "explain") { lock(); grade(q, it); }
        else { lock(); feedback(q, it, E.checkText(q, a.value)); }
      };
    }
  }

  function grade(q, it) {
    $("#fb").innerHTML = `<section class="fb card"><h2>Did you say these?</h2><p class="hint">Check each one your answer really says. This is how the exam gives points.</p>
      ${q.rubric.map((r) => `<label class="chk"><input type="checkbox"><span>${r}</span></label>`).join("")}<button class="btn main" id="grade">Done</button></section>`;
    $("#fb").scrollIntoView({ block: "nearest", behavior: "smooth" });
    $("#grade").onclick = () => { const n = $$("#fb input:checked").length, k = q.rubric.length; feedback(q, it, { result: n === k ? "right" : n * 2 >= k ? "partial" : "wrong", mistake: "concept", score: `${n} of ${k} points` }); };
  }

  function feedback(q, it, r) {
    const t = Date.now(), before = st.cards[q.id];
    let result = r.result, mistake = r.mistake || (q.kind === "vocab" ? "vocab" : q.kind === "calc" ? "math" : "concept");
    const entry = { q: q.id, t, r: result, m: null }; st.log.push(entry);
    let retryAdded = false;
    const apply = () => {
      entry.r = result; entry.m = result === "right" ? null : mistake;
      if (!it.retry) st.cards[q.id] = E.schedule(before, result, t); // a second try is practice and doesn't change the schedule
      if (!it.retry && result !== "right" && !retryAdded) { quiz.items.splice(Math.min(quiz.items.length, quiz.i + 4), 0, { id: q.id, retry: true }); retryAdded = true; }
      if (result === "right" && retryAdded) { const k = quiz.items.findIndex((x, i) => i > quiz.i && x.retry && x.id === q.id); if (k > 0) quiz.items.splice(k, 1); retryAdded = false; }
      quiz.results[quiz.i] = { id: q.id, r: result, retry: !!it.retry };
      save();
    };
    const draw = () => {
      const tick = (ok, x) => `<li class="${ok ? "ok" : "no"}">${x}</li>`;
      let detail = "";
      if (q.kind === "calc" && !r.skipped && result !== "right") detail = `<ul class="ticks">${tick(r.number, "Number")}${q.units ? tick(r.units, `Units (${q.units[0]})`) : ""}${q.sf ? tick(r.sf, `Sig figs (${q.sf})`) : ""}</ul>`;
      if (r.parts && r.parts.length && result !== "right") detail = `<p>What your answer needed:</p><ul class="ticks">${r.parts.map((p) => tick(p.ok, p.label)).join("")}</ul>`;
      const head = r.skipped && result === "wrong" ? "Here’s the answer" : { right: "Right!", partial: "Almost", wrong: "Not quite" }[result];
      const auto = (q.kind === "vocab" || q.kind === "short") && !r.skipped;
      $("#fb").innerHTML = `<section class="fb card ${result}"><h2>${head}${r.score ? `: ${r.score}` : ""}</h2>${detail}
        ${q.kind === "calc" ? `<ol>${q.steps.map((x) => `<li>${x}</li>`).join("")}</ol>` : q.model ? `<p class="model"><b>Answer:</b> ${q.model[0].toUpperCase() + q.model.slice(1)}</p>` : ""}
        <p>${q.why}</p>${q.flag ? `<p class="hint"><b>Check with your teacher:</b> ${q.flag}</p>` : ""}
        ${result === "right" ? "" : `<div role="group" aria-label="What went wrong"><p class="hint">What went wrong?</p><div class="chips">${Object.entries(MISTAKES).map(([k, v]) => `<button type="button" data-m="${k}" aria-pressed="${k === mistake}">${v}</button>`).join("")}</div></div>`}
        <button class="btn main" id="next">Next</button>
        ${auto ? `<button class="link" id="flip">${result === "right" ? "I actually got this wrong" : "My answer was right"}</button>` : ""}</section>`;
      $("#next").onclick = next;
      $$("[data-m]").forEach((b) => (b.onclick = () => { mistake = b.dataset.m; apply(); $$("[data-m]").forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
      if ($("#flip")) $("#flip").onclick = () => { result = result === "right" ? "wrong" : "right"; apply(); draw(); };
    };
    apply(); draw();
    $("#fb").scrollIntoView({ block: "nearest", behavior: "smooth" });
    $("#next").focus({ preventScroll: true });
  }

  function finish() {
    const s = quiz, r = s.results.filter((x) => x && !x.retry), right = r.filter((x) => x.r === "right").length, miss = r.filter((x) => x.r !== "right");
    if (!r.length) { quiz = null; return go("home"); }
    const more = s.pool().length > 0;
    app.innerHTML = `<section class="done"><h1 class="score">${right} of ${r.length} right</h1>${miss.length ? `<p>Work on these. They come back tomorrow.</p><ul class="missed">${miss.map((x) => `<li>${Q[x.id].q}</li>`).join("")}</ul>` : `<p>You didn’t miss any.</p>`}
      <div class="row">${more ? `<button class="btn main" id="more">Keep going</button>` : ""}<a class="btn" href="#home">Back to home</a></div></section>`;
    quiz = null;
    if (more) $("#more").onclick = () => start(s.name, s.pool);
  }

  /* ---------- progress ---------- */
  const strip = (h) => h.replace(/<br>/g, " ").replace(/<[^>]+>/g, "");
  function progress() {
    const miss = {}; st.log.forEach((e) => { if (e.r !== "right" && e.m) miss[e.m] = (miss[e.m] || 0) + 1; });
    const max = Math.max(1, ...Object.values(miss)), by = {}; st.log.forEach((e) => (by[e.q] = by[e.q] || []).push(e));
    const last = (id) => by[id][by[id].length - 1], ids = Object.keys(by).filter((id) => Q[id]).sort((a, b) => last(b).t - last(a).t);
    const bar = (name, n, of, text) => `<div><span>${name}</span><b><i style="width:${(n / of) * 100}%"></i></b><span>${text}</span></div>`;
    app.innerHTML = `<h1>Progress</h1>${ids.length ? "" : `<p>Answer some questions and your results show up here.</p>`}
      ${readyUnits.map((u) => `<section><h2>${NAMES[u.n]}</h2><div class="bars">${u.topics.map((t) => { const qs = D.questions.filter((q) => q.topic === t.id), k = known(qs); return qs.length ? bar(esc(tn(t)), k, qs.length, `${k} of ${qs.length}`) : ""; }).join("")}</div></section>`).join("")}
      ${Object.keys(miss).length ? `<section><h2>Why you miss points</h2><div class="bars">${Object.keys(MISTAKES).map((k) => bar(MISTAKES[k], miss[k] || 0, max, miss[k] || 0)).join("")}</div></section>` : ""}
      ${ids.length ? `<section><h2>Every question so far</h2><div class="hist">${ids.map((id) => `<details><summary><span class="dotr ${last(id).r}"></span><span>${esc(strip(Q[id].q))}</span></summary><ul>${by[id].slice().reverse().map((e) => `<li>${new Date(e.t).toLocaleDateString()}: ${{ right: "right", partial: "almost", wrong: "missed" }[e.r]}${e.m ? ` (${MISTAKES[e.m].toLowerCase()})` : ""}</li>`).join("")}</ul></details>`).join("")}</div></section>` : ""}`;
  }

  /* ---------- settings ---------- */
  function settings() {
    const has = (u) => u.topics.some((t) => st.covered.includes(t.id));
    const list = (name, on) => readyUnits.map((u) => `<fieldset data-u="${u.n}"><legend>${NAMES[u.n]}</legend><label class="chk whole"><input type="checkbox"><span>Whole unit</span></label>${u.topics.map((t) => `<label class="chk"><input type="checkbox" name="${name}" value="${t.id}"${on(u, t) ? " checked" : ""}><span>${esc(tn(t))}</span></label>`).join("")}</fieldset>`).join("");
    app.innerHTML = `<h1>Settings</h1><p class="hint">Everything here is optional.</p>
      <section><h2>Next test</h2><label>Date<input type="date" id="date" value="${st.testDate}"></label><details${st.testTopics.length ? " open" : ""}><summary>What’s on it</summary>${list("test", (u, t) => st.testTopics.includes(t.id))}</details></section>
      <section><h2>Skip topics</h2><p>Uncheck anything your class hasn’t done yet. Unit quizzes will leave it out.</p><details><summary>Choose topics</summary>${list("cov", (u, t) => !has(u) || st.covered.includes(t.id))}</details></section>
      <section><h2>Move to another device</h2><p>Your progress stays on this device. Export it here, then import it on the other one. Both get combined.</p>
        <div class="row"><button class="btn" id="exp">Export file</button><button class="btn" id="copy">Copy as text</button><button class="btn" id="imp">Import file</button><input type="file" id="file" accept=".json,application/json" hidden></div>
        <details><summary>Import by pasting text</summary><textarea id="paste" rows="4" aria-label="Backup text"></textarea><button class="btn" id="pgo">Import text</button></details></section>
      <section><h2>Erase progress</h2><p>Deletes all your answers on this device.</p><button class="btn danger" id="wipe">Erase progress</button></section>`;
    const sync = () => $$("fieldset").forEach((f) => { const a = $$("input[name]", f), n = a.filter((x) => x.checked).length, w = $(".whole input", f); w.checked = n === a.length; w.indeterminate = n > 0 && n < a.length; });
    const pick = (n) => $$(`input[name=${n}]:checked`).map((x) => x.value);
    sync();
    $$("fieldset").forEach((f) => f.addEventListener("change", (e) => {
      if (e.target.closest(".whole")) $$("input[name]", f).forEach((x) => (x.checked = e.target.checked));
      const cov = $("input[name=cov]", f);
      if (cov && !$("input[name=cov]:checked", f)) { cov.checked = true; toast("Keep at least one topic checked."); }
      st.testTopics = pick("test"); st.covered = pick("cov"); save(); sync();
    }));
    $("#date").onchange = (e) => { st.testDate = e.target.value; save(); };
    const text = () => JSON.stringify(st);
    $("#exp").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text()], { type: "application/json" })); a.download = `apchem-backup-${new Date().toLocaleDateString("en-CA")}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
    $("#copy").onclick = async () => { try { await navigator.clipboard.writeText(text()); toast("Copied. Paste it into Settings on your other device."); } catch (e) { toast("Copying was blocked. Use Export file instead."); } };
    const take = (s) => { try { const o = E.clean(JSON.parse(s)), n = o.log.length; st = E.merge(st, o); quiz = null; save(); toast(`Imported ${plural(n, "answer")}.`); go("home"); } catch (e) { toast("Couldn’t import that. Use a backup exported from this site."); } };
    $("#imp").onclick = () => $("#file").click();
    $("#file").onchange = async (e) => { if (e.target.files[0]) take(await e.target.files[0].text()); e.target.value = ""; };
    $("#pgo").onclick = () => take($("#paste").value);
    $("#wipe").onclick = () => { if (confirm("Erase all your answers on this device? This can’t be undone.")) { Object.assign(st, { cards: {}, log: [], lessonsDone: [] }); quiz = null; save(); toast("Progress erased."); go("home"); } };
  }

  if (!storageOk) toast("Your saved progress couldn’t be read. If you have a backup, import it in Settings.");
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
  route();
})();
