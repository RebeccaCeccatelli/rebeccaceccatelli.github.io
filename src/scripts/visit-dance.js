// Turns a recorded visit into something she can dance: pauses cut, path smoothed, 15 to 20 seconds, filling the stage.
const PAUSE = 180, FRAME = 1000 / 60, APART = 1700; // ms; APART leaves room for one cabriole before the next

export function choreograph({ path, flips }) {
  const cut = [0];
  for (let i = 1; i < path.length; i++) cut.push(cut[i - 1] + Math.min(PAUSE, path[i][0] - path[i - 1][0]));
  const whole = cut[cut.length - 1], lasts = Math.min(20000, Math.max(15000, whole / 2.5)), n = Math.round(lasts / FRAME);
  const axis = (k, middle, room) => {
    const v = [];
    for (let i = 0, j = 0; i <= n; i++) {
      const t = (i / n) * whole;
      while (j < cut.length - 2 && cut[j + 1] < t) j++;
      v.push(path[j][k] + (path[j + 1][k] - path[j][k]) * Math.min(1, (t - cut[j]) / Math.max(1, cut[j + 1] - cut[j])));
    }
    for (let r = 0; r < 2; r++) { // there and back, so nothing arrives late
      for (let i = 1; i <= n; i++) v[i] = v[i - 1] + (v[i] - v[i - 1]) * 0.09;
      for (let i = n; i--; ) v[i] = v[i + 1] + (v[i] - v[i + 1]) * 0.09;
    }
    const lo = Math.min(...v), hi = Math.max(...v), grow = Math.min(3, room / Math.max(0.01, hi - lo));
    return v.map((q) => middle + (q - (lo + hi) / 2) * grow);
  };
  const x = axis(1, 0.5, 0.68), y = axis(2, 0.42, 0.44);
  const most = Math.floor((lasts - 1500) / APART), jumps = flips.slice(0, most).map((i) => (cut[i] / whole) * lasts);
  jumps.forEach((t, i) => { jumps[i] = Math.max(t, i ? jumps[i - 1] + APART : 900); });
  for (let i = jumps.length; i--; ) jumps[i] = Math.min(jumps[i], lasts - 1300 - (jumps.length - 1 - i) * APART);
  return { path: x.map((v, i) => [i * FRAME, v, y[i]]), jumps };
}
