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
    const close = (v) => Math.abs(v - q.answer) <= (q.answer ? Math.abs(q.answer) * (tol + 1e-9) : 1e-9);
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

  /* ---------- building a quiz ---------- */
  const TEST_SOON = 7;
  const covered = (st) => new Set(st.covered);
  function daysToTest(st, t) { return st.testDate ? dateToDay(st.testDate) - today(t) : null; }
  function testIsClose(st, t) { const d = daysToTest(st, t); return d != null && d >= 0 && d <= TEST_SOON && st.testTopics.length > 0; }
  function topicStats(st, data, id) {
    const qs = data.questions.filter((q) => q.topic === id);
    const seen = qs.filter((q) => st.cards[q.id]);
    const avg = (a) => (a.length ? a.reduce((s, q) => s + strength(st.cards[q.id]), 0) / a.length : 0);
    return { total: qs.length, seen: seen.length, mastery: avg(qs), seenStrength: avg(seen) };
  }
  function allowed(st, qs) { // leave out topics the student unchecked; a unit with nothing chosen counts as all covered
    const cov = covered(st), units = new Set(st.covered.map((t) => t.split(".")[0]));
    return qs.filter((q) => !units.has(q.topic.split(".")[0]) || cov.has(q.topic));
  }
  function quiz(st, qs, n, t, rand) { // n question ids: due reviews (up to 60%), then new ones, then the rest
    rand = rand || Math.random;
    const d = today(t), mixed = qs.map((q) => [rand(), q]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const due = mixed.filter((q) => st.cards[q.id] && st.cards[q.id].due <= d).sort((a, b) => st.cards[a.id].box - st.cards[b.id].box);
    const fresh = mixed.filter((q) => !st.cards[q.id]);
    const rest = mixed.filter((q) => st.cards[q.id] && st.cards[q.id].due > d).sort((a, b) => strength(st.cards[a.id]) - strength(st.cards[b.id]));
    const cap = Math.ceil(n * 0.6), out = [], max = { explain: Math.ceil(n * 0.2), calc: Math.ceil(n * 0.3), mc: Math.ceil(n * 0.4) }, count = {};
    const order = [...due.slice(0, cap), ...fresh, ...due.slice(cap), ...rest];
    for (const strict of [true, false]) for (const q of order) { // long questions are limited unless there is nothing else
      if (out.length >= n || out.includes(q) || (strict && max[q.kind] && (count[q.kind] || 0) >= max[q.kind])) continue;
      out.push(q); count[q.kind] = (count[q.kind] || 0) + 1;
    }
    const slow = (q) => (q.kind === "explain" ? 2 : q.kind === "calc" ? 1 : 0);
    const quick = out.filter((q) => !slow(q)), long = out.filter((q) => slow(q)).sort((a, b) => slow(a) - slow(b)), mix = quick.splice(0, 2); // open with two quick ones, then spread the long ones out
    while (quick.length || long.length) { if (long.length) mix.push(long.shift()); mix.push(...quick.splice(0, Math.max(1, Math.round(quick.length / (long.length + 1))))); }
    return mix.map((q) => q.id);
  }

  /* ---------- question of the day ---------- */
  const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) >>> 0; };
  function dailyPick(qs, d) { // same question for everyone on the same date, no repeats until all have been used
    const list = qs.filter((q) => q.kind === "mc").map((q) => [hash("daily" + q.id), q.id]).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
    return list[d % list.length][1];
  }
  function streak(st, d) { // days in a row; today still counts as open until it's answered
    const days = new Set(st.daily.map((x) => x.d)); let k = days.has(d) ? d : d - 1, n = 0;
    while (days.has(k)) { n++; k--; }
    return n;
  }

  /* ---------- saving ---------- */
  const blank = () => ({ v: 1, setup: false, unit: 2, topic: "2.1", covered: [], testDate: "", testTopics: [], cards: {}, log: [], lessonsDone: [], size: 10, changed: 0, daily: [] });
  function clean(o) { // never trust an imported file
    if (!o || typeof o !== "object" || o.v !== 1 || !Array.isArray(o.log) || typeof o.cards !== "object" || !o.cards) throw new Error("That isn't a backup from this app.");
    const strs = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === "string" && x.length < 40) : []);
    const s = blank(), num = (x, d) => (Number.isFinite(x) ? x : d), res = ["right", "partial", "wrong"], types = ["concept", "vocab", "math", "units", "careless"];
    s.setup = !!o.setup; s.unit = Math.min(9, Math.max(1, num(o.unit, 2) | 0)); s.topic = /^\d\.\d+$/.test(o.topic) ? o.topic : s.unit + ".1";
    s.covered = strs(o.covered); s.testTopics = strs(o.testTopics); s.lessonsDone = strs(o.lessonsDone);
    s.testDate = /^\d{4}-\d\d-\d\d$/.test(o.testDate) ? o.testDate : ""; s.changed = num(o.changed, 0); s.size = [10, 20, 0].includes(o.size) ? o.size : 10;
    for (const [k, c] of Object.entries(o.cards)) if (k.length < 40 && c && typeof c === "object" && Number.isFinite(c.due))
      s.cards[k] = { box: Math.min(4, Math.max(0, num(c.box, 0) | 0)), seen: num(c.seen, 1), right: num(c.right, 0), due: c.due, last: num(c.last, 0), lastResult: res.includes(c.lastResult) ? c.lastResult : "wrong" };
    s.log = o.log.filter((e) => e && typeof e.q === "string" && Number.isFinite(e.t) && res.includes(e.r)).map((e) => ({ q: e.q, t: e.t, r: e.r, m: types.includes(e.m) ? e.m : null }));
    s.daily = (Array.isArray(o.daily) ? o.daily : []).filter((x) => x && Number.isInteger(x.d) && typeof x.q === "string" && x.q.length < 40 && Number.isInteger(x.c) && Number.isFinite(x.t)).map((x) => ({ d: x.d, q: x.q, c: x.c, t: x.t }));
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
    const days = new Map(); [...a.daily, ...b.daily].sort((x, y) => y.t - x.t).forEach((x) => days.set(x.d, x)); // the first answer of a day counts
    s.daily = [...days.values()].sort((x, y) => x.d - y.d);
    return s;
  }
  return { today, norm, has, checkText, parseNum, checkCalc, schedule, strength, topicStats, allowed, quiz, dailyPick, streak, daysToTest, testIsClose, blank, clean, merge, GAP };
})();
