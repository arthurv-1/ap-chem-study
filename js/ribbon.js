// The glossy ribbon behind every page. Each unit's ribbon follows a real graph from that unit.
(function () {
  const c = document.getElementById("ribbon"), g = c.getContext("2d"), still = matchMedia("(prefers-reduced-motion: reduce)");
  const sig = (x) => 1 / (1 + Math.exp(-x)), bump = (u, m, w) => Math.exp(-Math.pow((u - m) / w, 2));
  const SHAPES = { // u goes left to right, the answer is the height from 0 (low) to 1 (high)
    home: (u) => Math.min(Math.pow(1 - Math.exp(-5.2 * (u - 0.27)), 2), 3) * 0.94 + 0.02, // bond energy
    1: (u) => 0.5 + 0.4 * Math.sin(u * 8.2 + 0.5), // electron wave
    3: (u) => { const x = Math.max(0, u) * 2.7; return 0.05 + 2.45 * x * x * Math.exp(-x * x); }, // gas particle speeds
    4: (u) => 0.08 + 0.8 * (u - Math.log(1 + Math.exp((u - 0.55) * 14)) / 14) / 0.55, // product made until a reactant runs out
    5: (u) => 0.42 - 0.34 * sig((u - 0.6) * 13) + 0.62 * bump(u, 0.46, 0.15), // energy of a reaction
    6: (u) => 0.02 + 0.42 * sig((u - 0.16) * 24) + 0.5 * sig((u - 0.68) * 20), // heating curve
    7: (u) => 0.16 + 0.8 * Math.exp(-5 * u), // settling at equilibrium
    8: (u) => 0.1 + 0.14 * u + 0.66 * sig((u - 0.52) * 24), // titration curve
    9: (u) => 0.86 - 0.12 * u - 0.68 * sig((u - 0.8) * 24), // battery running down
    progress: (u) => 0.06 + 0.86 * Math.pow(Math.max(0, u), 1.7),
    search: (u) => 0.32 + 0.4 * bump(u, 0.3, 0.16) + 0.5 * bump(u, 0.84, 0.13), // peaks
    settings: (u) => 0.5 + 0.22 * Math.sin(u * 5 + 2.6),
  };
  SHAPES[2] = SHAPES.home;
  window.APC_SHAPES = SHAPES; // the unit boxes on the home page glow along the same graphs
  let W = 0, H = 0, last = 0, from = SHAPES.home, to = null, name = "", began = -1e9;
  const page = () => document.body.dataset.page, moving = () => /^(home|unit\d)$/.test(page());
  function size() { const r = Math.min(devicePixelRatio || 1, 2); W = c.clientWidth; H = c.clientHeight; c.width = W * r; c.height = H * r; g.setTransform(r, 0, 0, r, 0, 0); draw(last); }
  function draw(t) {
    if (!W) return;
    const m = still.matches ? 1 : Math.min(1, Math.max(0, (t - began) / 800)), e = 1 - Math.pow(1 - m, 3);
    const curve = (u) => H * (0.8 - 0.5 * (from(u) * (1 - e) + (to || from)(u) * e));
    g.clearRect(0, 0, W, H); g.globalCompositeOperation = "lighter"; g.lineWidth = 1.3;
    const N = 64, S = 220, band = Math.min(150, 34 + W * 0.09) * Math.min(1, H / 620), s = t / 9000;
    const grad = [];
    for (const [a, b, d] of [["#cdb8f5", "#4a55d8", "#6fdc9c"], ["#6f7cf0", "#cdb8f5", "#3fae8a"], ["#6fdc9c", "#5a3fc0", "#cdb8f5"]]) {
      const x = g.createLinearGradient(0, 0, W, 0); x.addColorStop(0, a); x.addColorStop(0.5, b); x.addColorStop(1, d); grad.push(x);
    }
    for (let k = 0; k < N; k++) {
      const p = k / (N - 1) - 0.5;
      g.strokeStyle = grad[Math.floor((k / N) * 3)]; g.globalAlpha = 0.1 + 0.42 * Math.pow(Math.abs(p) * 2, 2.2);
      g.beginPath();
      for (let i = 0; i <= S; i++) {
        const u = -0.12 + (i / S) * 1.24, twist = u * 5.4 + s + p * 0.9, y = curve(u), dy = (curve(u + 0.01) - y) / (0.01 * W), n = Math.hypot(1, dy);
        const o = p * band * (0.35 + 0.65 * Math.abs(Math.cos(twist))) + Math.sin(twist * 1.3) * 12;
        const X = u * W - (dy / n) * o, Y = y + o / n;
        i ? g.lineTo(X, Y) : g.moveTo(X, Y);
      }
      g.stroke();
    }
  }
  function loop(t) {
    requestAnimationFrame(loop);
    const want = document.body.dataset.curve || "home", changed = want !== name;
    if (changed) { from = to || SHAPES[want] || SHAPES.home; to = SHAPES[want] || SHAPES.home; began = name ? t : -1e9; name = want; }
    if (c.clientWidth !== W || c.clientHeight !== H) { last = t; return size(); }
    const morph = t - began < 900 && !still.matches;
    if (!changed && (scrollY > H || t - last < (morph ? 16 : 50) || !(morph || (moving() && !still.matches)))) return; // it holds still behind anything you read
    last = t; draw(t);
  }
  addEventListener("resize", size); requestAnimationFrame(loop);
})();
