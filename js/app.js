(function () {
  const E = window.Engine, D = window.APC, KEY = "apchem-v1";
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const app = $("#app");
  const Q = Object.fromEntries(D.questions.map((q) => [q.id, q])), L = Object.fromEntries(D.lessons.map((l) => [l.id, l]));
  const topics = D.units.flatMap((u) => u.topics), T = Object.fromEntries(topics.map((t) => [t.id, t]));
  const ready = new Set(D.lessons.map((l) => l.topic));
  const KIND = { vocab: "Vocab", short: "Short answer", calc: "Calculation", explain: "Explain why", mc: "Multiple choice" };
  const MISTAKES = { concept: "Concept", vocab: "Vocab", math: "Math", units: "Units", careless: "Careless" };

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
  let session = null;
  const PAGES = { home, progress, settings, setup };
  function route() {
    let p = location.hash.slice(1) || "home";
    if (!st.setup) p = "setup";
    if (p === "session" && !session) p = "home";
    $("#nav").innerHTML = st.setup ? ["home", "progress", "settings"].map((x) => `<a href="#${x}"${x === p ? ' aria-current="page"' : ""}>${x[0].toUpperCase() + x.slice(1)}</a>`).join("") : "";
    if (p === "session") show(); else (PAGES[p] || home)();
    window.scrollTo(0, 0);
  }
  const go = (p) => (location.hash === "#" + p ? route() : (location.hash = p));
  window.addEventListener("hashchange", route);

  /* ---------- home ---------- */
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  function home() {
    const now = Date.now(), plan = E.buildSession(st, D, 15, now), d = E.today(now), cov = new Set(st.covered);
    const due = D.questions.filter((q) => cov.has(q.topic) && st.cards[q.id] && st.cards[q.id].due <= d).length;
    const lesson = plan.items.find((i) => i.type === "lesson"), left = E.daysToTest(st, now);
    const missing = st.testTopics.filter((t) => !cov.has(t));
    let test = "";
    if (left != null && left >= 0) test = `<div class="note${E.testIsClose(st, now) ? " hot" : ""}"><b>${left === 0 ? "Your test is today." : left === 1 ? "Your test is tomorrow." : `Your test is in ${left} days.`}</b> ${E.testIsClose(st, now) ? "Test topics come first in every session." : st.testTopics.length ? "Test topics move to the front when it’s 7 days away." : "Add its topics in Settings to study them first."}${missing.length ? `<br>${missing.join(", ")} ${missing.length === 1 ? "isn’t" : "aren’t"} marked as covered, so I won’t quiz you on ${missing.length === 1 ? "it" : "them"} yet.` : ""}</div>`;
    const lines = [];
    if (due) lines.push(`${plural(due, "review")} due`);
    const weak = plan.items.find((i) => i.tag === "Weakest topic"); if (weak) lines.push(`Weakest topic: ${T[Q[weak.id].topic].name}`);
    if (lesson) lines.push(`New lesson: ${L[lesson.id].title}`);
    const canStart = plan.items.length > 0;
    const unit = D.units.find((u) => u.n === st.unit);
    app.innerHTML = `<section class="hero"><p class="where">Unit ${st.unit}: ${esc(unit.name)}</p>
      ${canStart ? `<button class="start" id="start">Start<small>about ${plan.minutes} minutes</small></button><ul class="plan">${lines.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`
        : `<p>There’s nothing to study yet. Mark at least one ready topic as covered.</p><a class="btn main" href="#settings">Choose topics</a>`}
      </section>${test}${tiles(unit)}`;
    const b = $("#start"); if (b) b.onclick = () => { session = { items: plan.items, i: 0, results: [], began: now }; go("session"); };
  }
  function tiles(unit) {
    const cov = new Set(st.covered);
    return `<h2>Mastery by topic</h2><div class="tiles">${unit.topics.map((t) => {
      const s = E.topicStats(st, D, t.id), pct = Math.round(s.mastery * 100), on = cov.has(t.id);
      const label = !ready.has(t.id) ? "Not built yet" : !on ? "Not covered" : `${pct}%`;
      return `<div class="tile${on && ready.has(t.id) ? "" : " off"}"><i style="height:${on ? pct : 0}%"></i><span class="num">${t.id}</span><span class="nm">${esc(t.name)}</span><span class="pc">${label}</span></div>`;
    }).join("")}</div>`;
  }

  /* ---------- setup and settings ---------- */
  function form(first) {
    return `<form id="cfg">
      <fieldset><legend>Where are you in class?</legend>
        <label>Current unit<select name="unit">${D.units.map((u) => `<option value="${u.n}"${u.n === st.unit ? " selected" : ""}>Unit ${u.n}: ${esc(u.name)}</option>`).join("")}</select></label>
        <label>Current topic<select name="topic"></select></label></fieldset>
      <fieldset><legend>What have you covered?</legend><p class="hint">You’ll only be quizzed on topics you check here. Unit 2 is the only one with questions so far.</p>
        ${D.units.map((u) => `<details${u.n === st.unit ? " open" : ""} data-u="${u.n}"><summary>Unit ${u.n}: ${esc(u.name)} <span class="cnt"></span></summary>
          <button type="button" class="link all">Check all</button>
          ${u.topics.map((t) => `<label class="chk"><input type="checkbox" name="cov" value="${t.id}"${st.covered.includes(t.id) ? " checked" : ""}><span>${t.id} ${esc(t.name)}</span></label>`).join("")}</details>`).join("")}</fieldset>
      <fieldset><legend>Next test <span class="opt">(optional)</span></legend>
        <label>Date<input type="date" name="date" value="${st.testDate}"></label>
        <details${st.testTopics.length ? " open" : ""}><summary>Topics on the test <span id="tcnt"></span></summary>
          ${D.units.map((u) => `<p class="ut">Unit ${u.n}</p>${u.topics.map((t) => `<label class="chk"><input type="checkbox" name="test" value="${t.id}"${st.testTopics.includes(t.id) ? " checked" : ""}><span>${t.id} ${esc(t.name)}</span></label>`).join("")}`).join("")}</details></fieldset>
      <button class="btn main">${first ? "Save and continue" : "Save changes"}</button></form>`;
  }
  function wireForm(first) {
    const f = $("#cfg");
    const fill = () => { f.topic.innerHTML = D.units[f.unit.value - 1].topics.map((t) => `<option value="${t.id}"${t.id === st.topic ? " selected" : ""}>${t.id} ${esc(t.name)}</option>`).join(""); };
    const count = () => { $$("details[data-u]", f).forEach((d) => { const a = $$("input", d), n = a.filter((x) => x.checked).length; $(".cnt", d).textContent = n ? `${n} of ${a.length}` : ""; $(".all", d).textContent = n === a.length ? "Uncheck all" : "Check all"; }); const k = $$("input[name=test]:checked", f).length; $("#tcnt").textContent = k ? `(${k})` : ""; };
    fill(); count();
    f.unit.onchange = () => { fill(); $$("details[data-u]", f).forEach((d) => (d.open = d.dataset.u === f.unit.value)); };
    f.addEventListener("change", count);
    f.addEventListener("click", (e) => { if (!e.target.matches(".all")) return; const a = $$("input", e.target.closest("details")), on = !a.every((x) => x.checked); a.forEach((x) => (x.checked = on)); count(); });
    f.onsubmit = (e) => {
      e.preventDefault();
      st.unit = +f.unit.value; st.topic = f.topic.value; st.testDate = f.date.value;
      st.covered = $$("input[name=cov]:checked", f).map((x) => x.value); st.testTopics = $$("input[name=test]:checked", f).map((x) => x.value);
      st.setup = true; session = null; save(); if (!first) toast("Saved."); go("home");
    };
  }
  const backupBox = `<section class="card"><h2>Backup</h2><p>Your progress is saved only on this device. To move it, export here and import on the other device. Importing combines both histories, so nothing is lost.</p>
      <div class="row"><button class="btn" id="exp">Download backup</button><button class="btn" id="copy">Copy as text</button><button class="btn" id="imp">Import file</button><input type="file" id="file" accept=".json,application/json" hidden></div>
      <details><summary>Import by pasting text</summary><textarea id="paste" rows="4" aria-label="Backup text"></textarea><button class="btn" id="pgo">Import text</button></details></section>`;
  function wireBackup() {
    const text = () => JSON.stringify(st);
    $("#exp").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text()], { type: "application/json" })); a.download = `apchem-backup-${new Date().toLocaleDateString("en-CA")}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
    $("#copy").onclick = async () => { try { await navigator.clipboard.writeText(text()); toast("Copied. Paste it into Settings on your other device."); } catch (e) { toast("Copying was blocked. Use Download backup instead."); } };
    const take = (s) => { try { const o = E.clean(JSON.parse(s)); const n = o.log.length; st = E.merge(st, o); session = null; save(); toast(`Imported ${plural(n, "answer")}.`); go("home"); } catch (e) { toast("Couldn’t import that. Use a backup exported from this app."); } };
    $("#imp").onclick = () => $("#file").click();
    $("#file").onchange = async (e) => { if (e.target.files[0]) take(await e.target.files[0].text()); e.target.value = ""; };
    $("#pgo").onclick = () => take($("#paste").value);
  }
  function setup() {
    app.innerHTML = `<h1>Set up your studying</h1><p>Takes a minute. You can change it anytime in Settings.</p>${form(true)}<details class="card"><summary>Already have progress on another device?</summary>${backupBox}</details>`;
    wireForm(true); wireBackup();
  }
  function settings() {
    app.innerHTML = `<h1>Settings</h1>${form(false)}${backupBox}<section class="card"><h2>Erase progress</h2><p>This deletes your answers and schedule on this device. Export a backup first if you might want them.</p><button class="btn danger" id="wipe">Erase progress</button></section>`;
    wireForm(false); wireBackup();
    $("#wipe").onclick = () => { if (confirm("Erase all your answers and lessons on this device? This can’t be undone.")) { Object.assign(st, { cards: {}, log: [], lessonsDone: [] }); session = null; save(); toast("Progress erased."); go("home"); } };
  }

  /* ---------- progress ---------- */
  const strip = (h) => h.replace(/<br>/g, " ").replace(/<[^>]+>/g, "");
  function progress() {
    const units = D.units.filter((u) => u.topics.some((t) => ready.has(t.id)));
    const miss = {}; st.log.forEach((e) => { if (e.r !== "right" && e.m) miss[e.m] = (miss[e.m] || 0) + 1; });
    const max = Math.max(1, ...Object.values(miss)), total = st.log.length, right = st.log.filter((e) => e.r === "right").length;
    const by = {}; st.log.forEach((e) => (by[e.q] = by[e.q] || []).push(e));
    const d = E.today();
    const rows = Object.keys(by).filter((id) => Q[id]).sort((a, b) => by[b][by[b].length - 1].t - by[a][by[a].length - 1].t);
    app.innerHTML = `<h1>Progress</h1>${units.map(tiles).join("")}
      <h2>Mistake types</h2>${Object.keys(miss).length ? `<div class="bars">${Object.keys(MISTAKES).map((k) => `<div><span>${MISTAKES[k]}</span><b><i style="width:${((miss[k] || 0) / max) * 100}%"></i></b><span>${miss[k] || 0}</span></div>`).join("")}</div>` : `<p class="hint">Your missed questions will be grouped here by type.</p>`}
      <h2>Question history</h2>${total ? `<p>${plural(total, "answer")}, ${Math.round((right / total) * 100)}% right.</p><div class="hist">${rows.map((id) => {
        const c = st.cards[id], wait = c ? c.due - d : 0;
        return `<details><summary><span class="dotr ${by[id][by[id].length - 1].r}"></span><span>${esc(strip(Q[id].q))}</span></summary><ul>${by[id].slice().reverse().map((e) => `<li>${new Date(e.t).toLocaleDateString()}: ${e.r}${e.r !== "right" && e.m ? `, ${MISTAKES[e.m].toLowerCase()} mistake` : ""}</li>`).join("")}</ul><p class="hint">Topic ${Q[id].topic}. Next review: ${wait <= 0 ? "due now" : wait === 1 ? "tomorrow" : `in ${wait} days`}.</p></details>`;
      }).join("")}</div>` : `<p class="hint">Every question you answer will be listed here with its date.</p>`}`;
  }

  /* ---------- session ---------- */
  function show() {
    const s = session, it = s.items[s.i];
    if (!it) return finish();
    app.innerHTML = `<div class="bar"><i style="width:${(s.i / s.items.length) * 100}%"></i></div><div class="meta"><span>${it.tag}</span><span>${s.i + 1} of ${s.items.length}</span><button class="link" id="quit">End session</button></div><div id="stage"></div>`;
    $("#quit").onclick = () => { s.i = s.items.length; show(); };
    it.type === "lesson" ? lessonView(L[it.id]) : questionView(Q[it.id], it);
  }
  function next() { session.i++; show(); window.scrollTo(0, 0); app.focus({ preventScroll: true }); }

  function lessonView(l) {
    const x = l.example;
    $("#stage").innerHTML = `<article class="lesson"><p class="where">Lesson, topic ${l.topic}</p><h1>${l.title}</h1>
      ${l.body.map((p) => `<p>${p}</p>`).join("")}${l.fig ? `<figure>${D.figs[l.fig]}</figure>` : ""}
      <h2>Words to know</h2><dl>${l.terms.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>
      <section class="card ex"><h2>Worked example</h2><p><b>${x.q}</b></p><ol>${x.steps.map((p) => `<li hidden>${p}</li>`).join("")}</ol><p class="ans" hidden><b>Answer:</b> ${x.answer}</p><button class="btn" id="step">Show first step</button></section>
      <button class="btn main" id="done" hidden>Start the questions</button></article>`;
    const hid = $$(".ex [hidden]"); let i = 0;
    $("#step").onclick = (e) => { hid[i++].hidden = false; if (i === hid.length) { e.target.remove(); $("#done").hidden = false; } else e.target.textContent = i === hid.length - 1 ? "Show answer" : "Next step"; };
    $("#done").onclick = () => { if (!st.lessonsDone.includes(l.id)) st.lessonsDone.push(l.id); save(); next(); };
  }

  function questionView(q, it) {
    const stage = $("#stage");
    const input = {
      vocab: `<textarea id="a" rows="3" placeholder="Answer in your own words"></textarea>`,
      short: `<input id="a" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type your answer">`,
      explain: `<textarea id="a" rows="6" placeholder="Write it like you would on the exam"></textarea>`,
      calc: `<div class="calc"><label>Number<input id="a" type="text" autocomplete="off" placeholder="${q.sf ? "with correct sig figs" : ""}"></label>${q.units ? `<label>Units<input id="u" type="text" autocomplete="off" autocapitalize="off" spellcheck="false"></label>` : ""}</div>`,
      mc: `<div class="mc">${(q.choices || []).map((c, i) => `<button type="button" class="btn" data-c="${i}">${c}</button>`).join("")}</div>`,
    }[q.kind];
    stage.innerHTML = `<form class="q"><p class="where">${KIND[q.kind]}, topic ${q.topic}${it.retry ? ". Second try" : ""}</p><p class="qt">${q.q}</p>${input}
      ${q.kind === "mc" ? "" : `<div class="row"><button class="btn main">${q.kind === "explain" ? "Show rubric" : "Check"}</button><button type="button" class="btn" id="idk">I don’t know</button></div>`}</form><div id="fb" aria-live="polite"></div>`;
    const f = $("form", stage), a = $("#a");
    if (a) { a.setAttribute("aria-label", "Your answer"); if (matchMedia("(pointer:fine)").matches) a.focus(); if (a.tagName === "TEXTAREA") a.onkeydown = (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) f.requestSubmit(); }; }
    const lock = () => $$("input,textarea,button", f).forEach((x) => (x.disabled = true));
    if (q.kind === "mc") $$("[data-c]", f).forEach((b) => (b.onclick = () => {
      lock(); const ok = +b.dataset.c === q.answer; b.classList.add(ok ? "good" : "bad"); $(`[data-c="${q.answer}"]`, f).classList.add("good");
      feedback(q, it, { result: ok ? "right" : "wrong", mistake: "concept" });
    }));
    else {
      $("#idk").onclick = () => { lock(); q.kind === "explain" ? rubric(q, it) : feedback(q, it, { result: "wrong", skipped: true }); };
      f.onsubmit = (e) => {
        e.preventDefault();
        if (!a.value.trim()) { toast("Type an answer first, or tap “I don’t know.”"); return; }
        if (q.kind === "calc") {
          const r = E.checkCalc(q, a.value, $("#u") ? $("#u").value : "");
          if (!r.parsed) { toast("I couldn’t read that number. Try something like -184 or 1.5e3."); return; }
          if ($("#u") && !$("#u").value.trim()) { toast("Add units too."); $("#u").focus(); return; }
          lock(); feedback(q, it, r);
        } else if (q.kind === "explain") { lock(); rubric(q, it); }
        else { lock(); feedback(q, it, E.checkText(q, a.value)); }
      };
    }
  }

  function rubric(q, it) {
    $("#fb").innerHTML = `<section class="card"><h2>Grade yourself</h2><p class="hint">Check a point only if your answer actually says it. Close doesn’t count on the exam.</p>
      ${q.rubric.map((r) => `<label class="chk"><input type="checkbox"><span>${r}</span></label>`).join("")}
      <h3>Model answer</h3><p>${q.model}</p><button class="btn main" id="grade">Save my grade</button></section>`;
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
      if (!it.retry && result !== "right" && !retryAdded) { session.items.splice(Math.min(session.items.length, session.i + 4), 0, { type: "q", id: q.id, tag: "Try again", retry: true }); retryAdded = true; }
      if (result === "right" && retryAdded) { const k = session.items.findIndex((x, i) => i > session.i && x.retry && x.id === q.id); if (k > 0) session.items.splice(k, 1); retryAdded = false; }
      session.results[session.i] = { id: q.id, r: result, m: entry.m, retry: !!it.retry };
      save();
    };
    const draw = () => {
      const tick = (ok, x) => `<li class="${ok ? "ok" : "no"}">${x}</li>`;
      let detail = "";
      if (q.kind === "calc" && !r.skipped) detail = `<ul class="ticks">${tick(r.number, "Number")}${q.units ? tick(r.units, `Units (${q.units[0]})`) : ""}${q.sf ? tick(r.sf, `Sig figs (${q.sf})`) : ""}</ul>`;
      if (r.parts && r.parts.length) detail = `<ul class="ticks">${r.parts.map((p) => tick(p.ok, p.label)).join("")}</ul>`;
      const c = st.cards[q.id], wait = c.due - E.today(t);
      const head = r.skipped && result === "wrong" ? "Here’s the answer" : { right: "Right", partial: "Partly right", wrong: "Not yet" }[result];
      const auto = (q.kind === "vocab" || q.kind === "short") && !r.skipped;
      $("#fb").innerHTML = `<section class="card fb ${result}"><h2>${head}${r.score ? `: ${r.score}` : ""}</h2>${detail}
        ${q.kind === "calc" ? `<h3>Full steps</h3><ol>${q.steps.map((x) => `<li>${x}</li>`).join("")}</ol>` : q.model ? `<h3>Model answer</h3><p>${q.model}</p>` : ""}
        <p>${q.why}</p>${q.flag ? `<p class="flag"><b>Check with your teacher:</b> ${q.flag}</p>` : ""}
        ${auto ? `<p class="hint">The checker looks for key words, so it can be wrong. <button class="link" id="flip">${result === "right" ? "I actually got this wrong" : "My answer means the same thing, mark it right"}</button></p>` : ""}
        ${result === "right" ? "" : `<div role="group" aria-label="Mistake type"><p><b>What kind of mistake was it?</b></p><div class="chips">${Object.entries(MISTAKES).map(([k, v]) => `<button type="button" data-m="${k}" aria-pressed="${k === mistake}">${v}</button>`).join("")}</div></div>`}
        <p class="hint">${it.retry ? "This was a second try, so your review date stays the same." : `Next review ${wait === 1 ? "tomorrow" : `in ${wait} days`}.`}</p>
        <button class="btn main" id="next">Next</button></section>`;
      $("#next").onclick = next;
      $$("[data-m]").forEach((b) => (b.onclick = () => { mistake = b.dataset.m; apply(); $$("[data-m]").forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
      if ($("#flip")) $("#flip").onclick = () => { result = result === "right" ? "wrong" : "right"; apply(); draw(); };
    };
    apply(); draw();
    $("#fb").scrollIntoView({ block: "nearest", behavior: "smooth" });
    $("#next").focus({ preventScroll: true });
  }

  function finish() {
    const r = session.results.filter((x) => x && !x.retry), right = r.filter((x) => x.r === "right").length, miss = r.filter((x) => x.r !== "right");
    const mins = Math.max(1, Math.round((Date.now() - session.began) / 60000));
    app.innerHTML = `<h1>${r.length ? `${right} of ${r.length} right` : "Session ended"}</h1><p>${r.length ? `You studied for ${plural(mins, "minute")}. ` : ""}${miss.length ? "These come back tomorrow:" : r.length ? "Nothing missed. These questions come back in a few days or later." : "You didn’t answer any questions this time."}</p>
      ${miss.length ? `<ul class="missed">${miss.map((x) => `<li>${Q[x.id].q}<small>${MISTAKES[x.m]}, topic ${Q[x.id].topic}</small></li>`).join("")}</ul>` : ""}<a class="btn main" href="#home">Back to home</a>`;
    session = null;
  }

  if (!storageOk) toast("Your saved progress couldn’t be read. If you have a backup, import it in Settings.");
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
  route();
})();
