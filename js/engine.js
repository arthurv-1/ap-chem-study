// Pure logic: no page code here, so tests.html can check it.
window.Engine = (function () {
  const DAY = 86400000;
  const today = (t) => { const d = new Date(t == null ? Date.now() : t); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / DAY); };
  const dateToDay = (s) => { const [y, m, d] = s.split("-").map(Number); return Math.floor(Date.UTC(y, m - 1, d) / DAY); };

  /* ---------- text answers ---------- */
  const SUB = "₀₁₂₃₄₅₆₇₈₉", SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  function norm(s) {
    s = String(s).toLowerCase().replace(/[₀-₉]/g, (c) => SUB.indexOf(c)).replace(/[⁰¹²³⁴-⁹]/g, (c) => SUP.indexOf(c));
    s = s.replace(/σ/g, " sigma ").replace(/π/g, " pi ").replace(/\^/g, "").replace(/['’]/g, "");
    s = s.replace(/\bnon[\s-]+/g, "non").replace(/ised\b/g, "ized").replace(/ise\b/g, "ize");
    return s.replace(/[^a-z0-9]+/g, " ").trim();
  }
  function near(a, b) { // at most one typo
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
    const x = a.slice(i), y = b.slice(i);
    return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x.length > 1 && x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
  }
  function wordHit(word, key) {
    if (key.endsWith("*")) { const k = key.slice(0, -1); return word.startsWith(k) || (k.length >= 6 && near(word.slice(0, k.length), k)); }
    return word === key || (key.length >= 6 && near(word, key));
  }
  function find(text, phrase) { // word position of the phrase, or -1
    const w = norm(text).split(" "), k = phrase.toLowerCase().split(" ");
    for (let i = 0; i + k.length <= w.length; i++) if (k.every((x, j) => wordHit(w[i + j], x))) return i;
    return -1;
  }
  const has = (text, phrase) => find(text, phrase) >= 0;
  const first = (text, list) => Math.min(...(list || []).map((p) => find(text, p)).map((i) => (i < 0 ? Infinity : i)), Infinity);
  function checkText(q, ans) {
    if (!norm(ans)) return { result: "wrong", parts: [] };
    if (q.accept) { // the first answer named counts, so "N, because it beats S" is fine but "S or N" is not
      const a = first(ans, q.accept);
      return { result: a < Infinity && a <= first(ans, q.reject) ? "right" : "wrong", parts: [] };
    }
    if ((q.reject || []).some((r) => has(ans, r))) return { result: "wrong", parts: [] };
    const parts = q.keys.map((g) => ({ label: g.l, ok: g.k.some((k) => has(ans, k)) }));
    const n = parts.filter((p) => p.ok).length;
    return { result: n === parts.length ? "right" : n * 2 >= parts.length ? "partial" : "wrong", parts };
  }

  /* ---------- calculations ---------- */
  function parseNum(s) {
    s = String(s).trim().replace(/[−–]/g, "-").replace(/,/g, "").replace(/\s+/g, "");
    const m = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+))(?:(?:[x×*]10\^?|e)([+-]?\d+))?$/i);
    if (!m) return null;
    const digits = m[1].replace(/[+-]/, "");
    let d = digits.replace(".", "").replace(/^0+/, "");
    const max = d.length || 1;
    const min = digits.includes(".") ? max : (d.replace(/0+$/, "").length || 1);
    return { value: parseFloat(m[1]) * Math.pow(10, m[2] ? +m[2] : 0), sfMin: min, sfMax: max };
  }
  const normUnit = (u) => String(u).toLowerCase().replace(/[\s.()]/g, "").replace(/⁻¹|\^-1/g, "-1").replace(/^([a-z]+?)mol-1$/, "$1/mol").replace(/^percent$/, "%")
    .replace(/kilojoules?/, "kj").replace(/permole?/, "/mol").replace(/mole$/, "mol").replace(/^grams?$/, "g");
  function checkCalc(q, numText, unitText) {
    const p = parseNum(numText);
    const tol = q.tol == null ? 0.01 : q.tol;
    const close = (v) => Math.abs(v - q.answer) <= Math.max(Math.abs(q.answer) * tol, 1e-9);
    const rounded = !!p && q.sf && p.sfMax >= 2 && p.sfMax < q.sf && p.value === Number(q.answer.toPrecision(p.sfMax)); // right, but rounded too far
    const number = !!p && (close(p.value) || rounded);
    const units = !q.units || q.units.map(normUnit).includes(normUnit(unitText));
    const sf = !q.sf || (!!p && q.sf >= p.sfMin && q.sf <= p.sfMax);
    let result = number && units ? (sf ? "right" : "partial") : "wrong", mistake = null;
    if (!number) {
      const r = p ? p.value / q.answer : NaN;
      const lg = Math.log10(Math.abs(r));
      mistake = close(-(p ? p.value : NaN)) || (isFinite(lg) && Math.round(lg) !== 0 && Math.abs(lg - Math.round(lg)) < 0.005) ? "careless" : "math";
    } else if (!units) mistake = "units"; else if (!sf) mistake = "careless";
    return { result, number, units, sf, mistake, parsed: !!p };
  }

  /* ---------- spaced repetition ---------- */
  const GAP = [1, 3, 7, 16, 35]; // days until the next review, by box
  function schedule(card, result, t) {
    const d = today(t), c = card ? { ...card } : { box: 0, seen: 0, right: 0, due: d };
    const fresh = !card;
    c.seen++; c.last = t; c.lastResult = result;
    if (result === "right") {
      c.right++;
      if (fresh) c.box = 1; else if (d >= card.due) c.box = Math.min(4, card.box + 1); else return c; // early practice doesn't move the date
      c.due = d + GAP[c.box];
    } else {
      c.box = result === "partial" ? Math.max(0, c.box - 1) : 0;
      c.due = d + 1;
    }
    return c;
  }
  const STRENGTH = [0.1, 0.4, 0.7, 0.9, 1];
  const strength = (c) => (c ? STRENGTH[c.box] : 0);

  /* ---------- building a session ---------- */
  const MIN = { vocab: 0.75, short: 1, mc: 0.75, calc: 2, explain: 2.5 };
  const LESSON_MIN = 3, TEST_SOON = 7;
  const covered = (st) => new Set(st.covered);
  function daysToTest(st, t) { return st.testDate ? dateToDay(st.testDate) - today(t) : null; }
  function testIsClose(st, t) { const d = daysToTest(st, t); return d != null && d >= 0 && d <= TEST_SOON && st.testTopics.length > 0; }
  function topicStats(st, data, id) {
    const qs = data.questions.filter((q) => q.topic === id);
    const seen = qs.filter((q) => st.cards[q.id]);
    const avg = (a) => (a.length ? a.reduce((s, q) => s + strength(st.cards[q.id]), 0) / a.length : 0);
    return { total: qs.length, seen: seen.length, mastery: avg(qs), seenStrength: avg(seen) };
  }
  function buildSession(st, data, minutes, t) {
    minutes = minutes || 15;
    const cov = covered(st), d = today(t), done = new Set(st.lessonsDone), out = [], used = new Set();
    const close = testIsClose(st, t), test = new Set(st.testTopics);
    const pri = (topic) => (close && test.has(topic) ? 0 : 1);
    const pool = data.questions.filter((q) => cov.has(q.topic) && done.has(q.lesson));
    let time = 0;
    const add = (q, tag) => { if (used.has(q.id)) return; used.add(q.id); out.push({ type: "q", id: q.id, tag }); time += MIN[q.kind]; };
    const wordy = (q) => (q.kind === "vocab" || q.kind === "short" || q.kind === "explain" ? 0 : 1);

    // 1. due reviews (leave room for the rest)
    const waiting = data.lessons.filter((l) => cov.has(l.topic) && !done.has(l.id))
      .sort((a, b) => pri(a.topic) - pri(b.topic) || (b.topic === st.topic) - (a.topic === st.topic));
    const nextLesson = waiting[0];
    const teach = (l) => {
      out.push({ type: "lesson", id: l.id, tag: "New" }); time += LESSON_MIN;
      data.questions.filter((q) => q.lesson === l.id).forEach((q) => { if (time + MIN[q.kind] <= minutes + 1) add(q, "New"); });
    };
    const dueCap = nextLesson ? minutes * 0.45 : minutes * 0.7;
    pool.filter((q) => st.cards[q.id] && st.cards[q.id].due <= d)
      .sort((a, b) => pri(a.topic) - pri(b.topic) || st.cards[a.id].box - st.cards[b.id].box || st.cards[a.id].due - st.cards[b.id].due)
      .forEach((q) => { if (time + MIN[q.kind] <= dueCap) add(q, "Review"); });

    // 2. weakest topic
    const started = [...new Set(pool.filter((q) => st.cards[q.id]).map((q) => q.topic))];
    started.sort((a, b) => pri(a) - pri(b) || topicStats(st, data, a).seenStrength - topicStats(st, data, b).seenStrength);
    if (started.length && topicStats(st, data, started[0]).seenStrength < 0.95) {
      const cap = time + minutes * 0.25;
      pool.filter((q) => q.topic === started[0])
        .sort((a, b) => strength(st.cards[a.id]) - strength(st.cards[b.id]) || wordy(a) - wordy(b))
        .forEach((q) => { if (time + MIN[q.kind] <= cap) add(q, "Weakest topic"); });
    }

    // 3. something new: one lesson, then its questions
    if (nextLesson) teach(nextLesson);

    // 4. fill the remaining time: unseen questions first, wording before math, then oldest practice
    pool.filter((q) => !used.has(q.id))
      .sort((a, b) => pri(a.topic) - pri(b.topic) || !!st.cards[a.id] - !!st.cards[b.id] || strength(st.cards[a.id]) - strength(st.cards[b.id]) || wordy(a) - wordy(b))
      .forEach((q) => { if (time + MIN[q.kind] <= minutes) add(q, "Practice"); });

    // 5. early on there is little to review, so use the time for the next lesson
    waiting.slice(1).forEach((l) => { if (time + LESSON_MIN + 2 <= minutes) teach(l); });
    return { items: out, minutes: Math.round(time) };
  }

  /* ---------- saving ---------- */
  const blank = () => ({ v: 1, setup: false, unit: 2, topic: "2.1", covered: [], testDate: "", testTopics: [], cards: {}, log: [], lessonsDone: [], changed: 0 });
  function clean(o) { // never trust an imported file
    if (!o || typeof o !== "object" || o.v !== 1 || !Array.isArray(o.log) || typeof o.cards !== "object" || !o.cards) throw new Error("That isn't a backup from this app.");
    const strs = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === "string" && x.length < 40) : []);
    const s = blank(), num = (x, d) => (Number.isFinite(x) ? x : d), res = ["right", "partial", "wrong"], types = ["concept", "vocab", "math", "units", "careless"];
    s.setup = !!o.setup; s.unit = Math.min(9, Math.max(1, num(o.unit, 2) | 0)); s.topic = /^\d\.\d+$/.test(o.topic) ? o.topic : s.unit + ".1";
    s.covered = strs(o.covered); s.testTopics = strs(o.testTopics); s.lessonsDone = strs(o.lessonsDone);
    s.testDate = /^\d{4}-\d\d-\d\d$/.test(o.testDate) ? o.testDate : ""; s.changed = num(o.changed, 0);
    for (const [k, c] of Object.entries(o.cards)) if (k.length < 40 && c && typeof c === "object" && Number.isFinite(c.due))
      s.cards[k] = { box: Math.min(4, Math.max(0, num(c.box, 0) | 0)), seen: num(c.seen, 1), right: num(c.right, 0), due: c.due, last: num(c.last, 0), lastResult: res.includes(c.lastResult) ? c.lastResult : "wrong" };
    s.log = o.log.filter((e) => e && typeof e.q === "string" && Number.isFinite(e.t) && res.includes(e.r)).map((e) => ({ q: e.q, t: e.t, r: e.r, m: types.includes(e.m) ? e.m : null }));
    return s;
  }
  function merge(a, b) { // combine two devices
    const s = b.changed > a.changed ? { ...b } : { ...a };
    s.lessonsDone = [...new Set([...a.lessonsDone, ...b.lessonsDone])];
    const m = new Map(); [...a.log, ...b.log].forEach((e) => m.set(e.q + "|" + e.t, e));
    s.log = [...m.values()].sort((x, y) => x.t - y.t);
    s.cards = { ...a.cards };
    for (const [k, c] of Object.entries(b.cards)) if (!s.cards[k] || c.last > s.cards[k].last) s.cards[k] = c;
    for (const k in s.cards) { const e = s.log.filter((x) => x.q === k); if (e.length) { s.cards[k] = { ...s.cards[k], seen: e.length, right: e.filter((x) => x.r === "right").length }; } }
    s.setup = a.setup || b.setup;
    return s;
  }
  return { today, norm, has, checkText, parseNum, checkCalc, schedule, strength, topicStats, buildSession, daysToTest, testIsClose, blank, clean, merge, GAP };
})();
