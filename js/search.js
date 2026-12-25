// Finds topics, key words and questions. Forgives spaces ("inter molecular"), plurals, short forms and small typos.
window.Search = (function () {
  const D = window.APC;
  const plain = (s) => String(s).replace(/<br>/g, " ").replace(/<[^>]+>/g, "");
  const norm = (s) => plain(s).replace(/Δ/g, " delta ").replace(/λ/g, " lambda ").replace(/[’']s\b/g, "").normalize("NFKD").replace(/[\u0300-\u036f’']/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const squash = (s) => s.replace(/ /g, "");
  const ALIAS = { imf: "intermolecular forces", imfs: "intermolecular forces", ldf: "london dispersion", kmt: "kinetic molecular theory", "h bond": "hydrogen bonding", "h bonds": "hydrogen bonding", "h bonding": "hydrogen bonding", "pv nrt": "ideal gas law", pvnrt: "ideal gas law", "periodic table": "periodic trends", "q mcat": "calorimetry", "q mc delta t": "calorimetry", "limiting reagent": "limiting reactant", redox: "redox", "delta g": "free energy", "delta s": "entropy", "delta h": "enthalpy", voltage: "cell voltage", emf: "cell voltage", batteries: "cells", battery: "cells", "significant figures": "sig figs" };
  const STOP = new Set("a an the of and or to in on for is are what how why do does i with about".split(" "));
  const stem = (w) => (w.length > 4 && /(s|x|z|ch|sh)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w);
  const pack = (s) => { const n = norm(s); return { words: [...new Set(n.split(" "))], tight: squash(n) }; };
  let topics, terms, asks, vocab;
  function build() {
    if (topics) return;
    vocab = new Map(); const add = (p, k) => p.words.forEach((w) => /^[a-z]{4,}$/.test(w) && vocab.set(w, (vocab.get(w) || 0) + k));
    topics = D.units.flatMap((u) => u.topics.map((t) => {
      const ls = D.lessons.filter((l) => l.topic === t.id), n = D.notes[t.id] || { points: [], trap: "" };
      const fields = [[12, t.short], [9, t.name], [6, ls.map((l) => l.terms.map((x) => x[0]).join(" ")).join(" ")], [5, ls.map((l) => l.title).join(" ")], [3, n.points.join(" ")], [2, ls.map((l) => l.body.join(" ")).join(" ")], [2, ls.map((l) => l.terms.map((x) => x[1]).join(" ")).join(" ")], [2, "unit " + u.n + " " + u.name], [10, u.short], [1, n.trap]].map(([w, s]) => [w, pack(s)]);
      fields.forEach(([w, p]) => add(p, w));
      return { t, u, fields, lines: [...n.points, ...ls.flatMap((l) => l.body)] };
    }));
    const seen = new Set();
    terms = D.lessons.flatMap((l) => l.terms.map(([a, b]) => ({ a, b, topic: l.topic, name: pack(a), all: pack(a + " " + b) }))).filter((x) => !seen.has(norm(x.a)) && seen.add(norm(x.a)));
    asks = D.questions.map((q) => ({ q, p: pack([q.q, q.model || "", ...(q.choices || []).filter((c) => !c.startsWith("<svg"))].join(" ")) }));
  }
  function fit(tok, p) { // how well one typed word matches: 1 is the whole word
    let best = 0;
    for (const w of p.words) {
      if (w === tok || stem(w) === tok) return 1;
      if (tok.length >= 3 && w.startsWith(tok)) best = Math.max(best, 0.6);
      else if (tok.length >= 5 && w.includes(tok)) best = Math.max(best, 0.5);
    }
    return best;
  }
  const phrase = (tight, p) => tight.length >= 5 && p.tight.includes(tight);
  function distance(a, b) { // letters added, dropped, changed or swapped
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  function repair(tok) {
    if (tok.length < 4 || /\d/.test(tok)) return tok;
    let best = tok, score = Infinity;
    for (const [w, n] of vocab) {
      if (Math.abs(w.length - tok.length) > 2) continue;
      const x = distance(tok, w); if (x > (tok.length < 7 ? 1 : 2)) continue;
      const s = x - Math.min(n, 60) / 100; if (s < score) { score = s; best = w; }
    }
    return best;
  }
  function find(text) {
    build();
    const none = { topics: [], terms: [], questions: [], words: [], fixed: "" }, id = text.trim().match(/^(\d)\.(\d+)$/);
    if (id) return { ...none, topics: topics.filter((x) => x.t.id === id[0]) };
    let q = norm(text); if (!q) return none;
    q = ALIAS[q] || q;
    let list = q.split(" "), kept = list.filter((w) => !STOP.has(w)); if (kept.length) list = kept;
    let toks = list.map(stem), tight = squash(q), fixed = "";
    const hit = (p) => phrase(tight, p) || toks.every((k) => fit(k, p));
    const whole = (x) => ({ words: x.fields.flatMap(([, p]) => p.words), tight: "" });
    if (!topics.some((x) => x.fields.some(([, p]) => phrase(tight, p)))) { // fix words that appear nowhere
      const every = [...topics.map(whole), ...asks.map((x) => x.p)], better = list.map((w, i) => (every.some((p) => fit(toks[i], p)) ? w : repair(w)));
      if (better.join(" ") !== list.join(" ")) { fixed = better.join(" "); list = better; toks = list.map(stem); tight = squash(fixed); }
    }
    let found = topics.map((x) => {
      let s = 0; const got = toks.map(() => 0); let exact = false;
      for (const [w, p] of x.fields) { const f = toks.map((k) => fit(k, p)); f.forEach((v, i) => (got[i] = Math.max(got[i], v))); s += w * Math.pow(f.reduce((a, b) => a + b, 0) / f.length, 2); if (phrase(tight, p)) { s += w * 1.5; exact = true; } }
      return { ...x, s: exact || got.every(Boolean) ? s : 0 };
    }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
    found = found.filter((x) => x.s >= found[0].s * 0.12).slice(0, 10);
    const words = terms.map((x) => ({ ...x, s: phrase(tight, x.name) ? 3 : toks.every((k) => fit(k, x.name)) ? 2 + fit(toks[0], x.name) : hit(x.all) ? 1 : 0 })).filter((x) => x.s).sort((a, b) => b.s - a.s).slice(0, 6);
    return { topics: found.map((x) => ({ ...x, line: x.lines.find((l) => phrase(tight, pack(l))) || x.lines.find((l) => hit(pack(l))) || x.lines[0] || "" })), terms: words, questions: asks.filter((x) => hit(x.p)).map((x) => x.q), words: toks, fixed };
  }
  return { find, plain };
})();
