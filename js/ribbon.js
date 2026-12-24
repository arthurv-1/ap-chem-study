// The glossy ribbon behind the title. Its path is a bond energy curve: steep drop, low point at the bond length, then levelling off.
(function () {
  const c = document.getElementById("ribbon"), g = c.getContext("2d"), still = matchMedia("(prefers-reduced-motion: reduce)");
  let W = 0, H = 0, last = 0;
  function size() { const r = Math.min(devicePixelRatio || 1, 2); W = c.clientWidth; H = c.clientHeight; c.width = W * r; c.height = H * r; g.setTransform(r, 0, 0, r, 0, 0); draw(last); }
  const curve = (u) => { const e = Math.pow(1 - Math.exp(-5.2 * (u - 0.27)), 2); return H * (0.79 - 0.47 * Math.min(e, 3)); };
  function draw(t) {
    if (!W) return;
    g.clearRect(0, 0, W, H); g.globalCompositeOperation = "lighter"; g.lineWidth = 1.3;
    const N = 64, S = 220, band = Math.min(150, 34 + W * 0.09), s = t / 9000;
    const grad = [];
    for (const [a, b, d] of [["#cdb8f5", "#4a55d8", "#6fdc9c"], ["#6f7cf0", "#cdb8f5", "#3fae8a"], ["#6fdc9c", "#5a3fc0", "#cdb8f5"]]) {
      const x = g.createLinearGradient(0, 0, W, 0); x.addColorStop(0, a); x.addColorStop(0.5, b); x.addColorStop(1, d); grad.push(x);
    }
    for (let k = 0; k < N; k++) {
      const p = k / (N - 1) - 0.5;
      g.strokeStyle = grad[Math.floor((k / N) * 3)]; g.globalAlpha = 0.1 + 0.42 * Math.pow(Math.abs(p) * 2, 2.2);
      g.beginPath();
      for (let i = 0; i <= S; i++) {
        const u = -0.02 + (i / S) * 1.06, twist = u * 5.4 + s + p * 0.9, y = curve(u), dy = (curve(u + 0.01) - y) / (0.01 * W), n = Math.hypot(1, dy);
        const o = p * band * (0.35 + 0.65 * Math.abs(Math.cos(twist))) + Math.sin(twist * 1.3) * 12;
        const X = u * W - (dy / n) * o, Y = y + o / n;
        i ? g.lineTo(X, Y) : g.moveTo(X, Y);
      }
      g.stroke();
    }
  }
  function loop(t) {
    requestAnimationFrame(loop);
    if (still.matches || document.body.dataset.page !== "home" || scrollY > H || t - last < 50) return;
    if (c.clientWidth !== W || c.clientHeight !== H) size();
    last = t; draw(t);
  }
  addEventListener("resize", size); addEventListener("hashchange", () => setTimeout(size)); size(); requestAnimationFrame(loop);
})();
