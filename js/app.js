(function () {
  const E = window.Engine, D = window.APC, KEY = "apchem-v1";
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const app = $("#app");
  const Q = Object.fromEntries(D.questions.map((q) => [q.id, q])), L = Object.fromEntries(D.lessons.map((l) => [l.id, l]));
  const T = Object.fromEntries(D.units.flatMap((u) => u.topics).map((t) => [t.id, t]));
  const NAMES = { 1: "Atoms", 2: "Bonding", 3: "Forces, Gases and Solutions", 4: "Reactions", 5: "Kinetics", 6: "Thermochemistry", 7: "Equilibrium", 8: "Acids and Bases", 9: "Entropy and Electrochemistry" };
  const SHORT = {
    1: "Moles|Mass spectra|Empirical formulas|Mixtures and purity|Electron configuration|PES graphs|Periodic trends|Ions and formulas",
    2: "Types of bonds|Bond length and energy|Ionic solids|Metals and alloys|Lewis diagrams|Resonance and formal charge|Shapes and hybridization",
    3: "Intermolecular forces|Types of solids|Solids, liquids and gases|Ideal gas law|How gas particles move|Real gases|Molarity|Drawing solutions|Chromatography and separation|Solubility|Light and molecules|Photons|Beer’s law",
    4: "What a reaction is|Net ionic equations|Drawing reactions|Physical or chemical|Stoichiometry|Titration basics|Types of reactions|Acid-base reactions|Redox",
    5: "Reaction rates|Rate laws|Concentration over time|Elementary steps|Collisions|Energy profiles|Mechanisms|The slow step|Fast step first|Multistep profiles|Catalysts",
    6: "Endothermic and exothermic|Energy diagrams|Heat flow|Calorimetry|Heating curves|Enthalpy of reaction|Bond enthalpies|Enthalpy of formation|Hess’s law",
    7: "What equilibrium is|Which way it goes|K and Q|Finding K|How big K is|Changing K|ICE tables|Drawing equilibrium|Le Châtelier|Shifts with Q and K|Solubility and Ksp|Common ions",
    8: "pH and water|Strong acids and bases|Weak acids and bases|Mixing acids and bases|Titration curves|Acid strength|pH and pKa|How buffers work|Buffer math|Buffer capacity|pH and solubility",
    9: "What entropy is|Calculating ΔS|Free energy|Favorable but slow|ΔG and K|Energy of dissolving|Coupled reactions|Two kinds of cells|Cell voltage|Nernst equation|Electrolysis math"
  };
  D.units.forEach((u) => (u.short = NAMES[u.n]));
  D.units.forEach((u) => SHORT[u.n].split("|").forEach((x, i) => (u.topics[i].short = x)));
  const svg = (x) => `<svg viewBox="0 0 64 48" aria-hidden="true">${x}</svg>`, dot = (x, y, r) => `<circle class="f" cx="${x}" cy="${y}" r="${r || 2.2}"/>`, ring = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  const ICON = { // one drawing for each unit
    1: svg('<ellipse cx="32" cy="24" rx="27" ry="9"/><ellipse cx="32" cy="24" rx="27" ry="9" transform="rotate(60 32 24)"/><ellipse cx="32" cy="24" rx="27" ry="9" transform="rotate(120 32 24)"/>' + dot(32, 24, 4)),
    2: svg(ring(23, 24, 17) + ring(41, 24, 17) + dot(32, 20) + dot(32, 28)),
    3: svg('<path d="M14 4v38h36V4"/><path class="d" d="M14 16h36"/>' + dot(22, 34, 3) + dot(32, 36, 3) + dot(42, 33, 3) + dot(27, 26, 3) + dot(38, 24, 3) + dot(25, 8, 2) + dot(41, 6, 2)),
    4: svg(ring(12, 24, 8) + dot(12, 24, 3) + '<path d="M26 24h14M35 18l6 6-6 6"/>' + ring(53, 16, 7) + dot(53, 34, 5)),
    5: svg('<path d="M3 30h9C22 30 22 5 31 5s10 36 20 36h10"/><path class="d" d="M12 30c9 0 11-11 19-11s9 22 20 22"/>'),
    6: svg('<path d="M27 7a5 5 0 0 1 10 0v22a9 9 0 1 1-10 0z"/><path d="M32 14v17"/><path class="d" d="M43 9h9M43 16h6M43 23h9"/>' + dot(32, 36, 4.6)),
    7: svg('<path d="M8 18h48M48 10l8 8M56 30H8M16 38l-8-8"/>'),
    8: svg('<path d="M27 5h10M29 5v14L16 41h32L35 19V5M22 32h20"/>' + dot(29, 37, 1.8) + dot(36, 36, 1.8)),
    9: svg('<path d="M6 20v22h20V20M38 20v22h20V20M16 34V6h32v28"/><path class="d" d="M22 26c4-12 16-12 20 0"/>' + dot(32, 6, 2.6)),
  };
  const tn = (t) => t.short, un = (u) => `Unit ${u.n}: ${NAMES[u.n]}`;
  const CHAPTERS = { 1: "Chapters 1, 2, 3, 6 and 7", 2: "Chapters 8 and 9", 3: "Chapters 10, 11 and 13", 4: "Chapters 3 and 4", 5: "Chapter 14", 6: "Chapter 5", 7: "Chapters 15 and 17", 8: "Chapters 16 and 17", 9: "Chapters 19 and 20" }; // class textbook chapters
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
  const PAGES = { home, daily, progress, settings, search: searchPage };
  readyUnits.forEach((u) => { PAGES["unit" + u.n] = () => unitPage(u); PAGES["notes" + u.n] = () => unitNotes(u); u.topics.forEach((t, i) => (PAGES["notes" + t.id] = () => topicNotes(u, t, u.topics[i + 1]))); });
  function route() {
    let p = location.hash.slice(1) || "home";
    if ((p === "quiz" && !quiz) || (p !== "quiz" && !PAGES[p])) p = "home";
    document.body.dataset.page = p;
    const of = p === "quiz" ? new Set(quiz.items.map((x) => Q[x.id].topic.split(".")[0])) : null; // the ribbon takes the shape of the unit you're in
    document.body.dataset.curve = of ? (of.size === 1 ? [...of][0] : "home") : (p.match(/^(?:unit|notes)(\d+)/) || [0, p])[1];
    p === "quiz" ? show() : PAGES[p]();
    window.scrollTo(0, 0);
  }
  const go = (p) => (location.hash === "#" + p ? route() : (location.hash = p));
  window.addEventListener("hashchange", route);
  function start(name, pool) { // pool is a function, so "10 more" always uses fresh progress
    const items = E.quiz(st, pool(), st.size || pool().length, Date.now()).map((id) => ({ id }));
    if (!items.length) { toast("No questions there yet."); return; }
    quiz = { name, pool, items, i: 0, results: [] }; go("quiz");
  }

  /* ---------- search ---------- */
  let lastSearch = "", comeBack = ""; // comeBack: reopen a home page search after you look at a result
  const SEARCH = `<form class="sbox" role="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg><input id="s" type="text" placeholder="Search a topic or word" aria-label="Search a topic or word" autocomplete="off" autocapitalize="off" enterkeyhint="search"><button type="button" id="sx" aria-label="Clear search" hidden></button></form><div id="found" aria-live="polite"></div>`;
  const TRY = ["Intermolecular forces", "Limiting reactant", "Le Châtelier", "Buffers", "Half-life", "PES"];
  function mark(text, words) { // plain text with the words you searched highlighted
    const w = words.filter((x) => x.length > 1).sort((a, b) => b.length - a.length); if (!w.length) return esc(text);
    return text.split(new RegExp(`(${w.map((x) => (x.length < 4 ? `\\b${x}s?\\b` : `${x}(?:s\\b)?`)).join("|")})`, "gi")).map((x, i) => (i % 2 ? `<mark>${esc(x)}</mark>` : esc(x))).join("");
  }
  function results(text) {
    const r = Search.find(text), row = (id, name, small, quiz) => `<li><span class="num">${id}</span><div class="tname"><b>${name}</b><small>${small}</small></div><a class="btn" href="#notes${id}" aria-label="Notes: ${esc(tn(T[id]))}">Notes</a>${quiz ? `<button class="btn quizb" data-t="${id}" aria-label="Quiz: ${esc(tn(T[id]))}">Quiz</button>` : ""}</li>`;
    if (!r.topics.length && !r.terms.length && !r.questions.length) return { html: `<p class="none">Nothing found for “${esc(text.trim())}”. Try one word, like “acid” or “gas”.</p>`, r };
    return { r, html: `${r.fixed ? `<p class="none">Showing results for <b>${esc(r.fixed)}</b></p>` : ""}
      ${r.topics.length ? `<h2>Topics</h2><ul class="tlist">${r.topics.map((x) => row(x.t.id, mark(tn(x.t), r.words), `Unit ${x.u.n}, ${NAMES[x.u.n]}${x.line ? `<span>${mark(Search.plain(x.line), r.words)}</span>` : ""}`, true)).join("")}</ul>` : ""}
      ${r.questions.length ? `<div class="qhit"><p><b>${plural(r.questions.length, "question")}</b> about this</p><button class="btn main" id="squiz">Quiz me on ${r.questions.length === 1 ? "it" : "these"}</button></div>` : ""}
      ${r.terms.length ? `<h2>Key words</h2><ul class="tlist words">${r.terms.map((x) => row(x.topic, mark(Search.plain(x.a), r.words), mark(Search.plain(x.b), r.words))).join("")}</ul>` : ""}` };
  }
  function wireSearch(first, hide) {
    const i = $("#s"), out = $("#found"), x = $("#sx"); let wait;
    const run = () => {
      const v = i.value, on = v.trim().length > 1; x.hidden = !v; lastSearch = v; if (hide) hide.hidden = on;
      if (!on) { out.innerHTML = hide ? "" : `<div class="chips ideas">${TRY.map((t) => `<button type="button">${t}</button>`).join("")}</div>`; $$(".ideas button", out).forEach((b) => (b.onclick = () => { i.value = b.textContent; run(); })); return; }
      const { html, r } = results(v); out.innerHTML = html; wire();
      if ($("#squiz")) $("#squiz").onclick = () => start(v.trim(), () => r.questions);
      if (hide) $$("a,button", out).forEach((b) => b.addEventListener("click", () => (comeBack = v)));
    };
    i.oninput = () => { clearTimeout(wait); wait = setTimeout(run, 90); };
    i.onkeydown = (e) => { if (e.key === "Escape") { i.value = ""; run(); } };
    x.onclick = () => { i.value = ""; run(); i.focus(); };
    $(".sbox").onsubmit = (e) => { e.preventDefault(); clearTimeout(wait); run(); i.blur(); };
    i.value = first || ""; run();
  }
  function searchPage() {
    app.innerHTML = `<div class="hero"><h1 class="title">Search <u>anything</u></h1></div>${SEARCH}`;
    wireSearch(lastSearch); if (matchMedia("(pointer:fine)").matches) $("#s").focus({ preventScroll: true });
  }

  /* ---------- question of the day ---------- */
  const dailyNow = () => { const d = E.today(), done = st.daily.find((x) => x.d === d && Q[x.q]); return { d, done, q: Q[done ? done.q : E.dailyPick(D.questions, d)] }; };
  const inARow = (n) => (n > 1 ? `${n} days in a row` : "Day 1");
  function dailyRow() {
    const { d, done, q } = dailyNow(), n = E.streak(st, d), u = D.units[q.topic.split(".")[0] - 1];
    const text = done ? `${done.c === q.answer ? "You got it right" : "You missed it"}. ${inARow(n)}. New one tomorrow.` : `${un(u)}${n ? `. ${inARow(n)}, keep it going` : ""}`;
    return `<div class="qhit day"><p><b>Question of the day</b><small>${text}</small></p><a class="btn" href="#daily">${done ? "See it again" : "Answer it"}</a></div>`;
  }
  let dailyShown = 0;
  function daily() {
    const { d, done, q } = dailyNow(), u = D.units[q.topic.split(".")[0] - 1]; dailyShown = d;
    app.innerHTML = `<a class="back" href="#home">All units</a><div class="hero"><h1 class="title">Question of the <u>day</u></h1><p class="tag">${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p></div>
      <div class="meta"><span>${un(u)}</span><span id="streak"></span></div><div id="stage"></div>`;
    const it = { id: q.id, daily: d }; ask(q, it); streakText();
    if (done) { reveal(q, done.c); feedback(q, it, { result: done.c === q.answer ? "right" : "wrong", mistake: "concept", old: true }); }
  }
  const streakText = () => { const n = E.streak(st, dailyShown); $("#streak").textContent = n ? inARow(n) : ""; };
  function reveal(q, c) { // lock the choices and color the right one
    const f = $("form.q"); $$("button", f).forEach((x) => (x.disabled = true)); $(".help", f).open = false;
    if (c !== q.answer) $(`[data-c="${c}"]`, f).classList.add("bad");
    $(`[data-c="${q.answer}"]`, f).classList.add("good");
  }
  document.addEventListener("visibilitychange", () => { // the page was left open overnight
    const p = document.body.dataset.page;
    if (!document.hidden && dailyShown !== E.today() && (p === "daily" || (p === "home" && !$("#s").value))) { dailyShown = E.today(); route(); }
  });

  /* ---------- home ---------- */
  const known = (qs) => qs.filter((q) => st.cards[q.id] && st.cards[q.id].box > 0).length;
  const dueQs = () => { const d = E.today(); return E.allowed(st, D.questions).filter((q) => st.cards[q.id] && st.cards[q.id].due <= d); };
  const testQs = () => E.allowed(st, D.questions).filter((q) => st.testTopics.includes(q.topic));
  const GLOW = [["#8f7cf5", "#5b7cff"], ["#3f8cff", "#6fdc9c"], ["#6fdc9c", "#a98bf5"]];
  const glowOf = (n) => GLOW[(n - 1 + Math.floor((n - 1) / 3)) % 3];
  function glow(n) { // a streak of light that follows the unit's graph
    const f = window.APC_SHAPES[n], [a, b] = glowOf(n);
    let d = ""; for (let i = 0; i <= 60; i++) { const u = -0.1 + i * 0.02; d += `${i ? "L" : "M"}${(u * 320).toFixed(1)} ${(146 - 112 * Math.min(f(u), 1.6)).toFixed(1)}`; }
    return `<svg class="glow" viewBox="0 0 320 180" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="g${n}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="320" y2="0"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><g stroke="url(#g${n})"><path class="g1" d="${d}"/><path class="g2" d="${d}"/></g><path class="g3" d="${d}"/></svg>`;
  }
  function home() {
    const due = dueQs().length, left = E.daysToTest(st), tq = left != null && left >= 0 ? testQs().length : 0;
    const when = left === 0 ? "today" : left === 1 ? "tomorrow" : `in ${left} days`;
    const extra = new Set(st.daily.map((x) => x.t)), lastLog = st.log.filter((e) => !extra.has(e.t)).pop(), last = lastLog ? Q[lastLog.q] : null, // the daily question can be from any unit, so it doesn’t change "Keep going"
      main = last && D.units[last.topic.split(".")[0] - 1];
    app.innerHTML = `<div class="hero">${tq ? `<button class="badge" id="test">Test ${when}: practice for it</button>` : ""}
        <h1 class="title">AP Chem made <u>Easy</u></h1><p class="tag">Quick questions, real AP topics, and an explanation every time.</p>
        <div class="row">${main ? `<button class="btn main" data-u="${main.n}">Keep going with Unit ${main.n}</button>` : ""}${due ? `<button class="btn" id="due">Review ${plural(due, "old question")}</button>` : ""}${main && due ? "" : `<button class="btn${main ? "" : " main"}" id="pick">Pick a unit</button>`}</div></div>
      ${dailyRow()}${SEARCH}<div class="units" id="units">${readyUnits.map((u) => { const qs = unitQs(u.n), k = known(qs); return `<section class="ucard" style="--glow:${glowOf(u.n)[0]}"><div class="art">${glow(u.n)}<div class="tile">${ICON[u.n]}</div></div><div class="bar"><i style="width:${(k / qs.length) * 100}%"></i></div>
        <h2>Unit ${u.n}</h2><p class="uname">${NAMES[u.n]}</p><p class="sub">${CHAPTERS[u.n]}</p><p class="sub">${k ? `${k} of ${qs.length} questions learned` : plural(qs.length, "question")}</p>
        <div class="row"><button class="btn main" data-u="${u.n}" aria-label="Start Unit ${u.n}">Start</button><a class="btn" href="#unit${u.n}" aria-label="Unit ${u.n} topics and notes">Topics and notes</a></div></section>`; }).join("")}</div>`;
    const back = comeBack; comeBack = "";
    wireSearch(back, $("#units")); if (back) setTimeout(() => $(".sbox").scrollIntoView({ block: "start" }));
    if ($("#pick")) $("#pick").onclick = () => $(".sbox").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    wire();
    $$(".ucard").forEach((c) => (c.onpointermove = (e) => { const r = c.getBoundingClientRect(); c.style.setProperty("--x", `${e.clientX - r.left}px`); c.style.setProperty("--y", `${e.clientY - r.top}px`); }));
    if ($("#test")) $("#test").onclick = () => start("Test practice", testQs);
    if ($("#due")) $("#due").onclick = () => start("Review", dueQs);
  }
  function wire() {
    $$("[data-u]").forEach((b) => (b.onclick = () => start(un(D.units[b.dataset.u - 1]), () => E.allowed(st, unitQs(b.dataset.u)))));
    $$("[data-t]").forEach((b) => (b.onclick = () => start(tn(T[b.dataset.t]), () => D.questions.filter((q) => q.topic === b.dataset.t))));
  }
  const figure = (f) => (f ? `<figure>${D.figs[f]}</figure>` : "");
  const qsOf = (t) => D.questions.filter((q) => q.topic === t.id);
  function unitPage(u) {
    const qs = unitQs(u.n), k = known(qs);
    app.innerHTML = `<a class="back" href="#home">All units</a>
      <div class="hero"><h1 class="title">Unit ${u.n}<br><u>${NAMES[u.n]}</u></h1><p class="tag">${CHAPTERS[u.n]}</p>
        <div class="bar"><i style="width:${(k / qs.length) * 100}%"></i></div><p class="sub">${k} of ${qs.length} questions learned</p>
        <div class="row"><button class="btn main" data-u="${u.n}">Quiz the whole unit</button><a class="btn" href="#notes${u.n}">Review the whole unit</a></div>
        <div class="seg" role="group" aria-label="Questions in each quiz"><span>Questions per quiz</span>${[[10, "10"], [20, "20"], [0, "All"]].map(([n, x]) => `<button data-n="${n}" aria-pressed="${st.size === n}">${x}</button>`).join("")}</div></div>
      <ul class="tlist">${u.topics.map((t) => { const q = qsOf(t), n = known(q); return `<li><span class="num">${t.id}</span><div class="tname"><b>${esc(tn(t))}</b><small>${n ? `${n} of ${q.length} learned` : plural(q.length, "question")}</small></div>
        <a class="btn" href="#notes${t.id}" aria-label="Notes: ${esc(tn(t))}">Notes</a><button class="btn quizb" data-t="${t.id}" aria-label="Quiz: ${esc(tn(t))}">Quiz</button></li>`; }).join("")}</ul>`;
    wire();
    $$("[data-n]").forEach((b) => (b.onclick = () => { st.size = +b.dataset.n; save(); $$("[data-n]").forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
  }

  /* ---------- notes ---------- */
  const accent = (x) => { const w = x.split(" "), z = w.pop(); return /^[A-Za-z]{2,}$/.test(z) ? `${esc(w.join(" "))} <u>${z}</u>`.trim() : esc(x); }; // last word in the title style
  const know = (n) => `<ul class="know">${n.points.map((p) => `<li>${p}</li>`).join("")}</ul><p class="trap"><b>Watch out</b>${n.trap}</p>`;
  function topicNotes(u, t, nextT) {
    const ls = D.lessons.filter((l) => l.topic === t.id), n = D.notes[t.id], q = qsOf(t);
    app.innerHTML = `<article class="notes"><a class="back" href="#unit${u.n}">Unit ${u.n}</a><div class="hero"><p class="num">${t.id}</p><h1 class="title">${accent(tn(t))}</h1></div>
      ${ls.map((l) => `${ls.length > 1 ? `<h2>${l.title}</h2>` : ""}${l.body.map((p) => `<p>${p}</p>`).join("")}${figure(l.fig)}`).join("")}${figure(n.fig)}
      <h2>Know this</h2>${know(n)}
      <h2>Key words</h2><dl>${ls.flatMap((l) => l.terms).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>
      <h2>Try ${ls.length > 1 ? "these" : "this one"}</h2>${ls.map((l) => `<div class="try"><p>${l.example.q}</p><details><summary>Show the answer</summary><ol>${l.example.steps.map((x) => `<li>${x}</li>`).join("")}</ol><p><b>Answer:</b> ${l.example.answer}</p></details></div>`).join("")}
      <div class="row"><button class="btn main" data-t="${t.id}">Quiz me on this</button>${nextT ? `<a class="btn" href="#notes${nextT.id}">Next: ${esc(tn(nextT))}</a>` : `<a class="btn" href="#unit${u.n}">Back to Unit ${u.n}</a>`}</div></article>`;
    wire();
  }
  function unitNotes(u) {
    app.innerHTML = `<article class="notes"><a class="back" href="#unit${u.n}">Unit ${u.n}</a><div class="hero"><h1 class="title">Unit ${u.n} <u>review</u></h1><p class="tag">The most important points from every topic. Read it before a test, then quiz yourself.</p></div>
      <div class="jump">${u.topics.map((t) => `<button data-j="${t.id}">${esc(tn(t))}</button>`).join("")}</div>
      ${u.topics.map((t) => { const n = D.notes[t.id], f = n.fig || (D.lessons.find((l) => l.topic === t.id && l.fig) || {}).fig; return `<section class="rev" id="r${t.id}"><h2><span class="num">${t.id}</span>${esc(tn(t))}</h2>${know(n)}${figure(f)}<a class="link" href="#notes${t.id}">Full notes for ${t.id}</a></section>`; }).join("")}
      <div class="row"><button class="btn main" data-u="${u.n}">Quiz the whole unit</button><a class="btn" href="#unit${u.n}">Back to Unit ${u.n}</a></div></article>`;
    wire();
    $$("[data-j]").forEach((b) => (b.onclick = () => document.getElementById("r" + b.dataset.j).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })));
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
    return `<details class="help"><summary>Help me with this</summary><h3>${l.title}</h3>${l.body.map((p) => `<p>${p}</p>`).join("")}${figure(l.fig)}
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
      mc: `<div class="mc${/^<svg/.test((q.choices || [""])[0]) ? " pics" : ""}">${(q.choices || []).map((c, i) => `<button type="button" class="btn" data-c="${i}"><b>${"ABCD"[i]}</b><span>${c}</span></button>`).join("")}</div>`,
    }[form];
    stage.innerHTML = `<form class="q card" data-id="${q.id}">${it.retry ? `<p class="hint">You missed this one earlier. Try it again.</p>` : ""}${figure(q.fig)}<p class="qt">${q.q}</p><p class="hint">${HOW[form]}${q.sf ? " Sig figs count." : ""}</p>${input}
      ${q.kind === "mc" ? "" : `<div class="row"><button class="btn main">Check</button><button type="button" class="btn" id="idk">I don’t know</button></div>`}${lesson(L[q.lesson])}</form><div id="fb" aria-live="polite"></div>`;
    const f = $("form", stage), a = $("#a");
    if (a) { a.setAttribute("aria-label", q.kind === "calc" ? "Number" : "Your answer"); if (matchMedia("(pointer:fine)").matches) a.focus(); if (a.tagName === "TEXTAREA") a.onkeydown = (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) f.requestSubmit(); }; }
    const lock = () => { $$("input,textarea,button", f).forEach((x) => (x.disabled = true)); const r = $(".row", f); if (r) r.hidden = true; $(".help", stage).open = false; };
    if (q.kind === "mc") $$("[data-c]", f).forEach((b) => (b.onclick = () => {
      const c = +b.dataset.c; reveal(q, c); feedback(q, it, { result: c === q.answer ? "right" : "wrong", mistake: q.was === "vocab" ? "vocab" : "concept", choice: c });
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
    const entry = { q: q.id, t, r: result, m: null }; if (!r.old) st.log.push(entry);
    if (it.daily && !r.old) { st.daily = st.daily.filter((x) => x.d !== it.daily); st.daily.push({ d: it.daily, q: q.id, c: r.choice, t }); streakText(); }
    let retryAdded = false;
    const apply = () => {
      entry.r = result; entry.m = result === "right" ? null : mistake;
      if (!it.retry) st.cards[q.id] = E.schedule(before, result, t); // a second try is practice and doesn't change the schedule
      if (it.daily) return save();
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
        ${result === "right" || r.old ? "" : `<div role="group" aria-label="What went wrong"><p class="hint">What went wrong?</p><div class="chips">${Object.entries(MISTAKES).map(([k, v]) => `<button type="button" data-m="${k}" aria-pressed="${k === mistake}">${v}</button>`).join("")}</div></div>`}
        ${it.daily ? `<p class="hint">Come back tomorrow for a new one.</p><div class="row"><a class="btn main" id="next" href="#home">Done</a><a class="btn" href="#notes${q.topic}">Notes on this topic</a></div>` : `<button class="btn main" id="next">Next</button>`}
        ${auto ? `<button class="link" id="flip">${result === "right" ? "I actually got this wrong" : "My answer was right"}</button>` : ""}</section>`;
      if (!it.daily) $("#next").onclick = next;
      $$("[data-m]").forEach((b) => (b.onclick = () => { mistake = b.dataset.m; apply(); $$("[data-m]").forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
      if ($("#flip")) $("#flip").onclick = () => { result = result === "right" ? "wrong" : "right"; apply(); draw(); };
    };
    if (r.old) return draw();
    apply(); draw();
    $("#fb").scrollIntoView({ block: "nearest", behavior: "smooth" });
    $("#next").focus({ preventScroll: true });
  }

  function finish() {
    const s = quiz, r = s.results.filter((x) => x && !x.retry), right = r.filter((x) => x.r === "right").length, miss = r.filter((x) => x.r !== "right");
    if (!r.length) { quiz = null; return go("home"); }
    const more = s.pool().length > 0;
    app.innerHTML = `<section class="done"><h1 class="score">${right} of ${r.length} <u>right</u></h1>${miss.length ? `<p>Work on these. They come back tomorrow.</p><ul class="missed">${miss.map((x) => `<li>${Q[x.id].q}</li>`).join("")}</ul><p class="hint">Notes for what you missed:</p><div class="row">${[...new Set(miss.map((x) => Q[x.id].topic))].map((t) => `<a class="btn" href="#notes${t}">${esc(tn(T[t]))}</a>`).join("")}</div>` : `<p>You didn’t miss any.</p>`}
      <div class="row">${more ? `<button class="btn main" id="more">Keep going</button>` : ""}<a class="btn" href="#home">All units</a></div></section>`;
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
    app.innerHTML = `<div class="hero"><h1 class="title">Your <u>progress</u></h1>${ids.length ? "" : `<p class="tag">Answer some questions and your results show up here.</p>`}</div>
      <section><h2>Units</h2><div class="bars">${readyUnits.map((u) => bar(un(u), known(unitQs(u.n)), unitQs(u.n).length, `${known(unitQs(u.n))} of ${unitQs(u.n).length}`)).join("")}</div></section>
      ${readyUnits.filter((u) => unitQs(u.n).some((q) => st.cards[q.id])).map((u) => `<section><h2>${un(u)}</h2><div class="bars">${u.topics.map((t) => { const qs = D.questions.filter((q) => q.topic === t.id), k = known(qs); return bar(esc(tn(t)), k, qs.length, `${k} of ${qs.length}`); }).join("")}</div></section>`).join("")}
      ${Object.keys(miss).length ? `<section><h2>Why you miss points</h2><div class="bars">${Object.keys(MISTAKES).map((k) => bar(MISTAKES[k], miss[k] || 0, max, miss[k] || 0)).join("")}</div></section>` : ""}
      ${ids.length ? `<section><h2>Every question so far</h2><div class="hist">${ids.map((id) => `<details><summary><span class="dotr ${last(id).r}"></span><span>${esc(strip(Q[id].q))}</span></summary><ul>${by[id].slice().reverse().map((e) => `<li>${new Date(e.t).toLocaleDateString()}: ${{ right: "right", partial: "almost", wrong: "missed" }[e.r]}${e.m ? ` (${MISTAKES[e.m].toLowerCase()})` : ""}</li>`).join("")}</ul></details>`).join("")}</div></section>` : ""}`;
  }

  /* ---------- settings ---------- */
  function settings() {
    const has = (u) => u.topics.some((t) => st.covered.includes(t.id));
    const list = (name, on) => readyUnits.map((u) => `<details class="pick"><summary>${un(u)}</summary><fieldset aria-label="${un(u)}"><label class="chk whole"><input type="checkbox"><span>Whole unit</span></label>${u.topics.map((t) => `<label class="chk"><input type="checkbox" name="${name}" value="${t.id}"${on(u, t) ? " checked" : ""}><span>${esc(tn(t))}</span></label>`).join("")}</fieldset></details>`).join("");
    app.innerHTML = `<div class="hero"><h1 class="title">Your <u>settings</u></h1><p class="tag">Everything here is optional.</p></div>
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
    $("#wipe").onclick = () => { if (confirm("Erase all your answers on this device? This can’t be undone.")) { Object.assign(st, { cards: {}, log: [], lessonsDone: [], daily: [] }); quiz = null; save(); toast("Progress erased."); go("home"); } };
  }

  if (!storageOk) toast("Your saved progress couldn’t be read. If you have a backup, import it in Settings.");
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
  route();
})();
