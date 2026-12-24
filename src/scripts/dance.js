// "Lead the dance": a ballerina follows the pointer, painting ribbons and playing notes.
// startDance(root) runs the piece inside root and returns a function that stops everything
// (animation, listeners, sound). Nothing is stored or sent: the recording lives in memory only.

import { extension, filmType, frameSize, roll } from "./film.js";

// Dawn colours, close neighbours so any two blend cleanly.
const COL = [[190, 112, 108], [214, 148, 120], [204, 166, 106], [152, 166, 134], [112, 142, 174], [138, 122, 170], [178, 116, 146]];
const mix = (u) => { const n = COL.length, i = Math.floor(u), k = u - i, a = COL[((i % n) + n) % n], b = COL[(((i + 1) % n) + n) % n]; return a.map((v, q) => Math.round(v + (b[q] - v) * k)); };
const css = (u, a) => `rgba(${mix(u)},${a})`;
const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const lerp = (a, z, t) => ({ x: a.x + (z.x - a.x) * t, y: a.y + (z.y - a.y) * t });

/** Soft round spots: one per colour, and a pale light. */
function spot(size, stops) {
  const k = canvas(size, size), g = k.getContext("2d"), r = size / 2, f = g.createRadialGradient(r, r, 0, r, r, r);
  stops.forEach(([o, c]) => f.addColorStop(o, c));
  g.fillStyle = f; g.fillRect(0, 0, size, size);
  return k;
}

// ── silk: every strand follows the hand with its own patience, so the strands open into a veil ──
const NS = 64;
const STR = Array.from({ length: NS }, (_, i) => {
  const t = i / (NS - 1);
  return { t, k: 0.34 * Math.pow(0.045 / 0.34, Math.pow(t, 0.85)), a: 0.1 + 0.16 * Math.pow(Math.sin(t * Math.PI), 0.6) + (i % 9 === 0 ? 0.16 : 0) + (i === 0 ? 0.2 : 0) };
});
class Silk {
  constructor(g, u, blobs, soft = 1) { Object.assign(this, { g, u, blobs, soft, q: null, hue: 0, run: 0, l: null }); }
  add(x, y) {
    const { g, u } = this;
    if (!this.q) { this.q = STR.map(() => [x, y]); this.l = [x, y]; return; }
    const d = Math.hypot(x - this.l[0], y - this.l[1]);
    this.l = [x, y]; this.hue += d / (620 * u); this.run += d;
    g.globalCompositeOperation = "source-over"; g.lineCap = "butt"; g.lineWidth = 0.95 * u;
    STR.forEach((s, i) => {
      const q = this.q[i], nx = q[0] + (x - q[0]) * s.k, ny = q[1] + (y - q[1]) * s.k;
      if (Math.hypot(nx - q[0], ny - q[1]) < 0.04 * u) return;
      g.strokeStyle = css(this.hue + s.t * 1.5, s.a * this.soft);
      g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(nx, ny); g.stroke(); q[0] = nx; q[1] = ny;
    });
    if (this.run > 46 * u) {
      this.run = 0; g.globalCompositeOperation = "multiply";
      const q = this.q[NS >> 1], R = 95 * u;
      g.globalAlpha = 0.05 * this.soft; g.drawImage(this.blobs[Math.floor(this.hue + 0.8) % COL.length], q[0] - R, q[1] - R, R * 2, R * 2); g.globalAlpha = 1;
    }
    g.globalCompositeOperation = "source-over";
  }
}
function pearl(g, x, y, v, u) {
  g.fillStyle = "rgba(255,252,245,.9)"; g.beginPath(); g.arc(x, y, (2 + v * 1.5) * u, 0, 7); g.fill();
  g.strokeStyle = "rgba(150,104,74,.45)"; g.lineWidth = 0.8 * u; g.stroke();
}

// ── the dancer's drawing ────────────────────────────────────────────────────
const dirS = (o, a, l, d, u) => ({ x: o.x + Math.sin((a * Math.PI) / 180) * l * u * d.f, y: o.y + Math.cos((a * Math.PI) / 180) * l * u });
/** Where her leading hand is, for joints j and position d at scale u. */
function handOf(j, d, u) {
  const sh = dirS(d, 180 - j[4], 44, d, u), o = { x: sh.x + 5 * u * d.f, y: sh.y + 3 * u }, e = dirS(o, j[5], 27, d, u), w = dirS(e, j[6], 27, d, u);
  return dirS(w, j[6] + 14, 8, d, u);
}
/** One flowing shape through any number of joints. */
function tube(g, P, w, u) {
  const L = [], Rr = [], n = P.length, at = (i) => P[Math.max(0, Math.min(n - 1, i))], E = 9;
  const cr = (a, b, c0, d, t) => 0.5 * (2 * b + (c0 - a) * t + (2 * a - 5 * b + 4 * c0 - d) * t * t + (3 * b - a - 3 * c0 + d) * t * t * t);
  const pt = (i, t) => ({ x: cr(at(i - 1).x, at(i).x, at(i + 1).x, at(i + 2).x, t), y: cr(at(i - 1).y, at(i).y, at(i + 1).y, at(i + 2).y, t) });
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < (i === n - 2 ? E + 1 : E); k++) {
    const t = k / E, o = pt(i, t), z = pt(i, Math.min(1, t + 0.02)), y = pt(i, Math.max(0, t - 0.02));
    const a = Math.atan2(z.y - y.y, z.x - y.x) + Math.PI / 2, e = t * t * (3 - 2 * t), r = ((w[i] + (w[i + 1] - w[i]) * e) * u) / 2;
    L.push([o.x + Math.cos(a) * r, o.y + Math.sin(a) * r]); Rr.unshift([o.x - Math.cos(a) * r, o.y - Math.sin(a) * r]);
  }
  g.beginPath(); [...L, ...Rr].forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.fill();
  g.beginPath(); g.arc(P[0].x, P[0].y, (w[0] * u) / 2, 0, 7); g.fill();
  g.beginPath(); g.arc(P[n - 1].x, P[n - 1].y, (w[n - 1] * u) / 2, 0, 7); g.fill();
}
const LEG = 0.94; // length of thigh and shin, 1 = as first drawn
/** Draws her on g and returns her leading hand. d.nod, d.head, 0–1: how far chest and head bow to the viewer; d.front: head turned to the viewer; d.cock: its tilt. */
function figure(g, j, d, u, now) {
  const dir = (o, a, l) => dirS(o, a, l, d, u), h = { x: d.x, y: d.y }, t = j[4], nod = d.nod ?? 0, low = d.head ?? 0, front = d.front ?? 0, side = d.f * (1 - Math.max(low, front)), bun = (6.4 - low * 2 + front * (1 - low) * 3) * u, sh = dir(h, 180 - t, 44 * (1 - nod * 0.46));
  const body = g.createLinearGradient(0, h.y - 80 * u, 0, h.y + 100 * u);
  body.addColorStop(0, "#5f4138"); body.addColorStop(0.42, "#8a6055"); body.addColorStop(1, "#c4968a");
  const bodice = g.createLinearGradient(sh.x, sh.y, h.x, h.y);
  bodice.addColorStop(0, "rgba(222,178,168,0)"); bodice.addColorStop(0.3, "rgba(222,178,168,.92)"); bodice.addColorStop(1, "#ecccc2");
  const leg = (i, k) => {
    const o = { x: h.x + k * 3 * u * d.f, y: h.y + (2 + nod * 6) * u }, kn = dir(o, j[i], 43 * LEG), an = dir(kn, j[i + 1], 41 * LEG), toe = dir(an, j[i + 1] + (k < 0 ? -4 : 4), 18);
    g.fillStyle = body; tube(g, [o, lerp(o, kn, 0.5), kn, lerp(kn, an, 0.36), an, lerp(an, toe, 0.45), toe], [14, 11.6, 7.6, 7.9, 4.3, 4.2, 1], u);
  };
  const arm = (i, k) => {
    const o = { x: sh.x + k * (5 + nod * 2) * u * d.f, y: sh.y + 3 * u }, e = dir(o, j[i], 27), w = dir(e, j[i + 1], 27), f = dir(w, j[i + 1] + k * 14, 8);
    g.fillStyle = body; tube(g, [lerp(sh, o, 0.4), lerp(o, e, 0.45), e, lerp(e, w, 0.5), w, f], [6.4, 5.4, 4.3, 3.8, 2.7, 0.9], u);
    return f;
  };
  const wa = dir(h, 180 - t, 6), ang = -d.tilt * 2 + d.f * t * 0.006;
  const tutu = (a0, a1) => {
    for (let l = 0; l < 9; l++) {
      const rx = (66 - l * 4.4 + d.fl * 7) * u, ry = (10 + l * 2.1 + d.fl * 4 + nod * 9) * u;
      g.save(); g.translate(wa.x, wa.y + l * 1.5 * u); g.rotate(ang);
      const f = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      f.addColorStop(0, "rgba(243,217,208,0)"); f.addColorStop(0.2, "rgba(240,208,198,.30)"); f.addColorStop(0.7, "rgba(232,190,182,.24)"); f.addColorStop(1, "rgba(226,186,190,.05)");
      g.scale(1, ry / rx); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0);
      for (let i = 0; i <= 64; i++) { const a = a0 + ((a1 - a0) * i) / 64, r = rx * (1 + 0.022 * Math.sin(a * 19 + l * 1.7 + now / 300) + 0.018 * Math.sin(a * 7 - now / 520 + l)); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath(); g.fill();
      if (l % 3 === 0) {
        g.lineWidth = 0.7 * u; g.strokeStyle = "rgba(190,134,128,.10)";
        for (let i = 1; i < 34; i++) { const a = a0 + ((a1 - a0) * i) / 34; g.beginPath(); g.moveTo(Math.cos(a) * rx * 0.25, Math.sin(a) * rx * 0.25); g.lineTo(Math.cos(a) * rx * 0.96, Math.sin(a) * rx * 0.96); g.stroke(); }
      }
      g.restore();
    }
  };
  arm(7, -1); leg(2, -1); tutu(Math.PI, Math.PI * 2); leg(0, 1);
  const mid = { x: (h.x + sh.x) / 2 - d.f * 1.2 * u, y: (h.y + sh.y) / 2 + 3 * u }, col = dir(sh, 180 - t * 0.6, 3), nk = dir(sh, 180 - t * 0.4, 14 * (1 - low)), hd = dir(sh, 180 - t * 0.25 - (d.cock ?? 0), 24 * (1 - low * 1.2));
  g.fillStyle = body;
  tube(g, [{ x: h.x, y: h.y + 5 * u }, mid, lerp(mid, sh, 0.6), col], [15, 11, 14.6, 9], u); tube(g, [col, lerp(col, nk, 0.5), nk, lerp(nk, hd, 0.5)], [9, 5.4, 4.6, 5], u);
  g.fillStyle = bodice; tube(g, [{ x: h.x, y: h.y + 5 * u }, mid, lerp(mid, sh, 0.6), lerp(mid, sh, 0.86)], [15.4, 11.4, 15, 13.4], u);
  tutu(0, Math.PI);
  const face = () => {
    g.fillStyle = body; g.beginPath(); g.ellipse(hd.x + side * 1.2 * u, hd.y + (0.6 + low * 2.4) * u, 5.5 * u, (7.6 - low * 1.4) * u, -side * 0.16, 0, 7); g.fill();
    const hair = g.createRadialGradient(hd.x, hd.y - 3 * u, 0, hd.x, hd.y, 12 * u); hair.addColorStop(0, "#4b322b"); hair.addColorStop(1, "#5f4138"); g.fillStyle = hair;
    g.beginPath(); g.ellipse(hd.x - side * 1.3 * u, hd.y - (2.2 - low * 1.6) * u, 5.7 * u, 6.4 * u, side * 0.35, 0, 7); g.fill(); g.beginPath(); g.arc(hd.x - side * 6 * u, hd.y - bun, 3.7 * u, 0, 7); g.fill();
  };
  face();
  if (!nod && !low) return arm(5, 1);
  // bowing to the viewer: both arms come in front of the tutu, the head in front of them, the bun seen from above
  g.globalAlpha = Math.min(1, nod * 2); arm(7, -1); g.globalAlpha = 1;
  const hand = arm(5, 1);
  g.globalAlpha = Math.min(1, low * 1.5); face();
  g.globalAlpha = low * 0.6; g.strokeStyle = "#b58a7a"; g.lineWidth = 0.9 * u; g.beginPath(); g.arc(hd.x - side * 6 * u, hd.y - bun, 3.7 * u, 0, 7); g.stroke(); g.globalAlpha = 1;
  return hand;
}

// ── notes ───────────────────────────────────────────────────────────────────
const SCALE = [0, 2, 4, 7, 9]; // D major pentatonic, so nothing clashes

/** Given a visit ({ path, jumps }, from visit-dance.js) she dances that first, silently, then shows its print. */
export function startDance(root, visit = null) {
  const $ = (name) => root.querySelector(`[data-${name}]`);
  const P = $("paint"), T = $("top"), p = P.getContext("2d"), c = T.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const off = new AbortController();
  const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: off.signal });
  let stopped = false, raf = 0, hint = 0;
  const BLOB = COL.map((q) => spot(128, [[0, `rgba(${q},1)`], [0.45, `rgba(${q},.42)`], [1, `rgba(${q},0)`]]));
  const LIGHT = spot(256, [[0, "rgba(255,252,244,1)"], [0.5, "rgba(255,250,240,.45)"], [1, "rgba(255,250,240,0)"]]);

  let W, H, S, dpr, fine = 0; // fine: pixels per point while filming, so the video is sharp on any screen
  function size() {
    const old = W && P.width ? canvas(P.width, P.height) : null;
    if (old) old.getContext("2d").drawImage(P, 0, 0);
    W = innerWidth; H = innerHeight; dpr = fine || Math.min(devicePixelRatio || 1, 2); S = Math.max(0.72, Math.min(1.35, Math.min(W, H) / 620));
    for (const k of [P, T]) { k.width = W * dpr; k.height = H * dpr; k.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0); }
    if (old) p.drawImage(old, 0, 0, W, H);
  }
  size();

  // ── sound: a soft struck string ───────────────────────────────────────────
  let ac, out, bus, mouth, on = false, film = null; // film: a video being made
  function audio() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createDynamicsCompressor();
      bus = ac.createGain(); bus.gain.value = 0.5; mouth = ac.createGain(); out.connect(bus).connect(mouth).connect(ac.destination);
    }
    return ac.resume();
  }
  let hush = false;
  function ring(n, v) {
    if (hush || !(on || film) || !ac) return;
    const t = ac.currentTime, f = 440 * 2 ** ((n - 69) / 12), len = 1.1 + (90 - n) / 28;
    [[1, 1], [2, 0.42], [3, 0.16], [4.02, 0.08]].forEach(([m, a]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a * 0.3, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len / m ** 0.6);
      o.connect(g).connect(out); o.start(t); o.stop(t + len);
    });
  }
  const pitch = (y) => { const d = Math.round((1 - y / H) * 17); return 50 + 12 * Math.floor(d / 5) + SCALE[((d % 5) + 5) % 5]; };

  // ── one note for every stretch of ribbon: pitch from height, loudness from speed ──
  let silk = new Silk(p, S, BLOB), b = null, rec = [], notes = [], trail = [], best = null, t0 = 0, lastN = 0, dist = 0;
  function sing(x, y, now) {
    if (!b) { b = { x, y }; return; }
    const d = Math.hypot(x - b.x, y - b.y);
    if (d < 1.5) return;
    dist += d; b = { x, y };
    if (dist > 74 * S && now - lastN > 120) {
      dist = 0; lastN = now;
      const v = Math.min(1, 0.35 + d / 45), m = pitch(y);
      ring(m, v);
      if (keeping()) notes.push({ m, v, i: trail.length });
      pearl(p, x, y, v, S);
      for (let k = 0; k < 5; k++) mote(x, y, 1.6);
    }
  }
  const wipe = () => { p.clearRect(0, 0, W, H); silk = new Silk(p, S, BLOB); b = null; dist = 0; };

  // drifting light
  const M = [];
  function mote(x, y, e = 1) {
    if (still || M.length > 90) return;
    M.push({ x: x + (Math.random() - 0.5) * 16 * S, y: y + (Math.random() - 0.5) * 16 * S, vx: (Math.random() - 0.5) * 0.5 * e, vy: (Math.random() - 0.35) * 0.4 * e, l: 1, d: 0.006 + Math.random() * 0.01, r: (1.5 + Math.random() * 3.5) * S, c: Math.floor(Math.random() * COL.length) });
  }
  function motes() {
    for (let i = M.length; i--; ) {
      const m = M[i];
      m.x += m.vx; m.y += m.vy; m.vy += 0.004; m.l -= m.d;
      if (m.l <= 0) { M.splice(i, 1); continue; }
      c.globalAlpha = Math.sin(m.l * Math.PI) * 0.6; c.drawImage(BLOB[m.c], m.x - m.r * 2, m.y - m.r * 2, m.r * 4, m.r * 4);
    }
    c.globalAlpha = 1;
  }

  // ── the dancer: joint angles in degrees, 0 = down, 90 = the way she faces, 180 = up ──
  const POSE = {
    rest: [2, 2, 72, -55, 2, 168, 200, -158, -196],
    arab: [-3, -3, -88, -98, 20, 112, 100, -72, -84],
    leap: [84, 90, -84, -92, 6, 140, 122, -116, -104],
  };
  const J = [...POSE.rest], V = J.map(() => 0);
  const D = { x: W * 0.6, y: H * 0.55, vx: 0, vy: 0, f: 1, ft: 1, tilt: 0, hand: null, fl: 0 };
  function step(tx, ty) {
    const gx = tx - D.f * 34 * S, gy = ty + 92 * S;
    D.vx += (gx - D.x) * 0.022; D.vy += (gy - D.y) * 0.022; D.vx *= 0.8; D.vy *= 0.8; D.x += D.vx; D.y += D.vy;
    if (Math.abs(D.vx) > 1.1) D.ft = Math.sign(D.vx);
    D.f += (D.ft - D.f) * 0.13;
    const sp = Math.min(1, Math.hypot(D.vx, D.vy) / (6 * S)), up = Math.max(0, Math.min(1, (-D.vy / S - 1.5) / 4)), A = sp * (1 - up), R = 1 - Math.max(A, up);
    const q = A + up + R;
    J.forEach((v, i) => { const g = (POSE.rest[i] * R + POSE.arab[i] * A + POSE.leap[i] * up) / q; V[i] = (V[i] + (g - v) * 0.05) * 0.76; J[i] += V[i]; });
    D.tilt += (D.vx * 0.022 - D.tilt) * 0.12; D.fl += (sp - D.fl) * 0.08;
  }
  // ── moves: laid over her steps (J, D) without changing them ───────────────
  // Each key: when (0–1), lift, joints as in POSE. Every move starts from and returns to her steps.
  const MOVES = {
    cabriole: { lasts: 78, keys: [ // one leg held out in front, the other beats against it twice
      [0.18, 15, [44, -34, 34, -42, 8, 112, 104, -92, -92]], [0.33, -46, [78, 84, 6, 0, -6, 128, 140, -118, -128]],
      [0.45, -74, [84, 88, 71, 76, -10, 146, 166, -138, -160]], [0.54, -80, [88, 92, 36, 40, -11, 150, 172, -142, -166]],
      [0.63, -70, [86, 90, 73, 78, -10, 146, 166, -138, -160]], [0.78, -26, [66, 64, 2, -4, -2, 122, 126, -112, -118]],
      [0.88, 14, [48, 6, 26, -38, 7, 104, 96, -88, -84]]] },
    jete: { lasts: 74, keys: [ // a wide split in the air
      [0.2, 13, [40, -30, 28, -44, 9, 116, 112, -96, -96]], [0.36, -44, [82, 88, -70, -84, 2, 116, 110, -92, -98]],
      [0.52, -62, [92, 95, -95, -99, -3, 124, 114, -98, -104]], [0.7, -36, [84, 80, -84, -98, 2, 116, 106, -94, -100]],
      [0.87, 13, [34, -14, -40, -78, 9, 98, 88, -86, -84]]] },
    plie: { lasts: 58, keys: [ // a soft bend and rise, knees open
      [0.36, 19, [46, -34, -46, 34, 0, 46, 16, -46, -16]], [0.7, -7, [3, 2, -3, -2, 0, 112, 132, -112, -132]]] },
    turns: { lasts: 74, spins: 2, steady: true, keys: [ // travelling turns, feet together
      [0.16, -4, [5, 2, -5, -2, 0, 66, 104, -66, -104]], [0.84, -4, [5, 2, -5, -2, 0, 66, 104, -66, -104]]] },
    // After the joints: how far chest and head go down, the head's tilt, and how much it faces the viewer.
    bow: { lasts: 200, steady: true, keys: [ // révérence to the audience: arms open, one foot slides behind
      [0.16, -5, [4, 1, -5, -2, 0, 128, 148, -128, -148], 0, 0, 0, 1], [0.42, 15, [34, -26, -34, 40, 0, 78, 66, -78, -66], 0.95, 0.92, 0, 1],
      [0.7, 17, [36, -28, -36, 42, 0, 72, 58, -72, -58], 1, 1, 0, 1], [0.86, 4, [12, -6, -14, 10, 0, 68, 58, -68, -58], 0.2, 0.75, 0, 1],
      [1, 0, [3, 1, -6, -9, 0, 56, 50, -56, -50], 0, 0, 0, 1]] }, // she stays standing
    wave: { lasts: 88, steady: true, keys: [ // a quick goodbye, from the forearm
      [0, 0, [3, 1, -6, -9, 0, 56, 50, -56, -50], 0, 0, 0, 1], [0.24, 1, [2, 1, -15, 3, -2, 84, 160, -38, -22], 0, 0, 6, 1],
      ...[203, 156, 203, 156, 200].map((q, i) => [0.37 + i * 0.12, 1, [2, 1, -16, 4, -3, 86, q, -36, -20], 0, 0, 7, 1]),
      [1, 1, [2, 1, -16, 4, -3, 84, 176, -36, -20], 0, 0, 7, 1]] },
  };
  /** Pirouettes while the pointer rests: bend, turn on one leg, finish softly, breathe. */
  function pirouette(n, side) {
    const spin = n * 42, lasts = 26 + spin + 160, legs = (a, b) => (side > 0 ? [...a, ...b] : [-b[0], -b[1], -a[0], -a[1]]);
    const up = [...legs([72, -58], [-1, -1]), 0, 140, 204, -140, -204], at = (f, lift, j) => [f / lasts, lift, j];
    return { lasts, spins: n, from: 22 / lasts, to: (30 + spin) / lasts, steady: true, idle: true, keys: [
      at(20, 13, [...legs([34, -26], [-30, 22]), 3, 74, 60, -84, -70]), at(38, -9, up), at(22 + spin, -9, up),
      at(46 + spin, 9, [...legs([28, -16], [-30, 14]), 3, 102, 92, -102, -92]), at(76 + spin, 0, [2, 2, -4, -8, 1, 50, 26, -50, -26]),
      at(124 + spin, -2, [2, 1, -3, -5, -2, 134, 160, -134, -160])] };
  }
  let m = null, jumps = [], nextJump = 0, fresh = false, K = J, E = D; // K, E: her steps with the move on top
  const keeping = () => mode === "live" || (mode === "replay" && fresh); // a visit's first showing becomes its print
  let frozen = false; // she turns for herself: no paint, no notes, nothing added to the piece
  let gap = null, age = 0, out0 = null, changed = false, cool = 0, acts = [], nextAct = 0, side = 1, spare = 0, idleAt = 0;
  const painting = () => (m?.steady || gap?.steady ? handOf(J, D, S) : handOf(K, E, S)); // while she spins, the ribbon follows her place, not her circling hand
  function begins(name, at, n = 2 + (Math.random() < 0.4), s = (side = -side)) {
    if (keeping() && !frozen) acts.push([at, name, n, s]); // a long rest is one pirouette in the replay
    frozen = name === "idle" || name === "bow" || name === "wave";
    m = { ...(name === "idle" ? pirouette(n, s) : MOVES[name]), name, i: 0, way: D.ft || 1 }; changed = true;
  }
  function ends() { m = null; changed = true; }
  function overlay() {
    if (m && ++m.i >= m.lasts) { cool = m.idle ? 0 : m.name === "jete" ? 110 : 45; ends(); }
    if (!m && !gap && !changed) { K = J; E = D; return; }
    let now = [...J, 0, D.f, D.tilt, D.fl], nod = 0, head = 0, cock = 0, front = 0;
    if (m) {
      const u = m.i / m.lasts, all = [[0, 0, J], ...m.keys, [1, 0, J]], i = all.findIndex((q) => q[0] >= u), a = all[i - 1], z = all[i];
      const t = (u - a[0]) / (z[0] - a[0]), w = t * t * (3 - 2 * t), air = Math.sin(u * Math.PI);
      const deep = (n) => (a[n] ?? 0) + ((z[n] ?? 0) - (a[n] ?? 0)) * w;
      nod = deep(3); head = deep(4); cock = deep(5); front = deep(6);
      let face = D.f + (m.way - D.f) * Math.min(1, u * 7, (1 - u) * 7); // she keeps facing one way until it is done
      if (m.spins) {
        const q = Math.max(0, Math.min(1, (u - (m.from ?? 0)) / ((m.to ?? 1) - (m.from ?? 0)))), r = q - (Math.sin(q * Math.PI * 2) / (Math.PI * 2)) * 0.7;
        face = m.way * Math.cos(r * m.spins * Math.PI * 2);
      }
      now = [...J.map((_, n) => a[2][n] + (z[2][n] - a[2][n]) * w), a[1] + (z[1] - a[1]) * w, face, D.tilt * (m.name === "wave" ? 0 : m.name === "bow" ? Math.max(0, 1 - u * 6) : 1 - air * 0.7), Math.max(D.fl, air * (m.name === "plie" || m.name === "wave" ? 0.35 : 0.8))];
    }
    // Whenever a move starts, stops or is interrupted, the difference melts away instead of snapping.
    if (changed) { gap = (out0 ?? [...J, 0, D.f, D.tilt, D.fl]).map((v, n) => v - now[n]); gap.steady = !m && last === "steady"; age = 0; changed = false; }
    if (gap) { const a = age++ * 0.26, k = (1 + a) * Math.exp(-a); now = now.map((v, n) => v + gap[n] * k); if (k < 0.004) gap = null; }
    last = m?.steady ? "steady" : ""; out0 = m || gap ? now : null;
    K = now.slice(0, 9); E = { ...D, y: D.y + now[9] * S, f: now[10], tilt: now[11], fl: now[12], nod, head, cock, front };
  }
  // What the pointer is doing decides the move: resting, circling, sweeping sideways, dropping down.
  let last = "", lx = 0, ly = 0, pvx = 0, pvy = 0, rest = 0, wound = 0, fell = 0;
  function calm() { m = gap = out0 = null; changed = frozen = false; cool = rest = wound = fell = 0; pvx = pvy = 0; lx = tx; ly = ty; last = ""; }
  function choose(at) {
    const dx = tx - lx, dy = ty - ly, ox = pvx, oy = pvy;
    lx = tx; ly = ty; pvx += (dx - pvx) * 0.22; pvy += (dy - pvy) * 0.22;
    rest = Math.abs(dx) + Math.abs(dy) > 0.5 ? 0 : rest + 1;
    if (frozen && !rest) wake();
    if (mode === "replay" && !fresh) { // the same moves as the first time
      while (nextAct < acts.length && at >= acts[nextAct][0]) { const [, name, n, s] = acts[nextAct++]; if (name !== "idle" || rest) begins(name, at, n, s); }
      return;
    }
    if (!keeping() || !dancer) { if (m && !dancer) ends(); return; }
    const sp = Math.hypot(pvx, pvy);
    if (sp > 2.2 * S) wound += Math.atan2(ox * pvy - oy * pvx, ox * pvx + oy * pvy);
    wound *= 0.99;
    if (pvy > 13 * S && pvy > Math.abs(pvx) * 1.3) fell = 26; else if (fell) fell--;
    if (cool) cool--;
    if (still || m || cool) return;
    if (rest >= 90) { if (!frozen) idleAt = performance.now(); begins("idle", at); }
    else if (Math.abs(wound) > 5.6) { wound = 0; begins("turns", at); }
    else if (Math.abs(pvx) > 14 * S && Math.abs(pvy) < Math.abs(pvx) * 0.45) begins("jete", at);
    else if (fell && sp < 5 * S) { fell = 0; begins("plie", at); }
  }
  /** The pointer moved again: her pirouettes add one short pause to the replay and nothing to the piece. */
  function wake() {
    if (!frozen) return;
    frozen = false;
    if (mode === "live") { const gone = performance.now() - idleAt, kept = Math.min(gone, 3600); t0 += gone - kept; spare += kept; }
    if (m?.idle) ends();
  }
  const F = canvas(10, 10), f = F.getContext("2d"), G = canvas(10, 10), gg = G.getContext("2d"), Z = canvas(64, 64), zg = Z.getContext("2d");
  function dance(now) {
    const R = Math.ceil(190 * S), px = Math.ceil(R * 2 * dpr);
    if (F.width !== px) F.width = F.height = px;
    else { f.setTransform(1, 0, 0, 1, 0, 0); f.clearRect(0, 0, px, px); }
    const ox = E.x - R, oy = E.y - R * 0.95;
    f.setTransform(dpr, 0, 0, dpr, -ox * dpr, -oy * dpr); figure(f, K, E, S, now); D.hand = painting();
    // afterglow: a half-size memory of where she has just been
    const gw = Math.ceil(W / 2), gh = Math.ceil(H / 2);
    if (G.width !== gw || G.height !== gh) { G.width = gw; G.height = gh; }
    gg.globalCompositeOperation = "destination-out"; gg.fillStyle = "rgba(0,0,0,.09)"; gg.fillRect(0, 0, gw, gh);
    gg.globalCompositeOperation = "source-over"; gg.globalAlpha = 0.055 + 0.05 * D.fl; gg.drawImage(F, ox / 2, oy / 2, R, R); gg.globalAlpha = 1;
    const L = 230 * S;
    c.globalAlpha = 0.5; c.drawImage(LIGHT, E.x - L, E.y - L, L * 2, L * 2); c.globalAlpha = 0.8; c.drawImage(G, 0, 0, W, H);
    zg.clearRect(0, 0, 64, 64); zg.drawImage(F, 0, 0, 64, 64);
    c.globalAlpha = 0.4; c.drawImage(Z, ox, oy, R * 2, R * 2); c.globalAlpha = 1; c.drawImage(F, ox, oy, R * 2, R * 2);
  }

  // ── modes: demo (she dances alone), live (you lead), replay, print ─────────
  let mode = "demo", tx = W * 0.6, ty = H * 0.4, dancer = true, rp = 0, ri = 0, start = performance.now(), tick = 0;
  const demo = (s) => ({ x: W * (0.5 + 0.33 * Math.sin(s * 0.62)), y: H * (0.42 + 0.2 * Math.sin(s * 1.24 + 0.5) + 0.05 * Math.sin(s * 2.7)) });
  function begin() { mode = "live"; wipe(); rec = []; notes = []; trail = []; best = null; t0 = performance.now(); acts = []; spare = 0; calm(); root.classList.add("busy"); }
  function lead(e) {
    if (mode !== "demo" && mode !== "live") return;
    if (mode === "demo") begin();
    if (Math.abs(e.clientX - tx) + Math.abs(e.clientY - ty) > 0.5) wake();
    const jumped = !rec.length || e.type === "pointerdown"; // landing somewhere new is not a sweep
    tx = e.clientX; ty = e.clientY;
    if (jumped) { lx = tx; ly = ty; }
    const last = rec[rec.length - 1], n = performance.now() - t0;
    if ((!last || n - last[0] > 24) && rec.length < 30000) rec.push([n, tx / W, ty / H]);
  }
  listen(T, "pointermove", lead); listen(T, "pointerdown", lead);
  // A click or tap, as opposed to a drag, is a cabriole.
  let down = null;
  listen(T, "pointerdown", (e) => { if (mode === "bow" && !film) return print(); down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  listen(T, "pointerup", (e) => {
    if (down && mode === "live" && dancer && m?.name !== "cabriole" && performance.now() - down.t < 350 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10) { wake(); begins("cabriole", performance.now() - t0); }
    down = null;
  });
  function advance(now) {
    let at = now - t0;
    if (mode === "print") return;
    if (mode === "bow") { step(tx, ty); D.ft = m.way; const was = m.name; overlay(); if (m) return;
      if (was !== "bow") return print();
      const way = D.ft; begins("wave"); m.way = way; if (brief) m.lasts = 62;
      return overlay(); // at once, or her head would turn aside for a frame
    }
    if (mode === "demo") { const q = demo((now - start) / 1000); tx = q.x; ty = q.y; }
    if (mode === "replay") {
      const e = now - rp; let k = ri;
      while (k < rec.length - 1 && rec[k][0] < e) k++;
      ri = k;
      if (fresh && nextJump < jumps.length && e >= jumps[nextJump]) { nextJump++; begins("cabriole", e); }
      at = e;
      const q = rec[k - 1] && rec[k][0] > e && rec[k][0] - rec[k - 1][0] > 100 ? rec[k - 1] : rec[k]; // in a rest she waits where she was
      if (q) { tx = q[1] * W; ty = q[2] * H; }
      if (e > rec[rec.length - 1][0] + 700) return finish();
    }
    step(tx, ty); choose(at); overlay();
    if (frozen) return;
    const a = dancer ? painting() : { x: tx, y: ty };
    silk.add(a.x, a.y);
    if (tick++ % 4 === 0) mote(a.x, a.y);
    if (keeping() && trail.length < 72000) {
      trail.push(a.x, a.y);
      const q = D.fl * Math.abs(D.f) + Math.max(0, -D.vy / S) * 0.12; // her finest moment, for the print
      if (dancer && (!m || !best) && (!best || q > best.q) && trail.length > 120) best = { q, i: trail.length / 2 - 1, J: [...J], D: { ...D } };
    }
  }
  function draw(now) {
    c.clearRect(0, 0, W, H);
    if (mode === "print") return;
    motes();
    if (dancer) dance(now);
    const h = dancer ? D.hand : { x: tx, y: ty };
    if (h && !frozen) sing(h.x, h.y, now);
  }
  let prev = performance.now(), acc = 0;
  function frame(now) {
    acc += Math.max(0, Math.min(500, now - prev)); prev = now;
    // With reduced motion the opening picture stays still; she moves only when led.
    if (still && mode === "demo") acc = 0;
    else { while (acc >= 16.6) { advance(now); acc -= 16.6; } draw(now); }
    if (film?.reel) shoot(now);
    raf = requestAnimationFrame(frame);
  }
  const picture = () => { for (let i = 0; i < 520; i++) { const n = start + i * 16.6; advance(n); draw(n); } lastN = 0; };
  if (still && !visit) picture();
  listen(window, "resize", () => { size(); if (film?.reel) { halt(); clearTimeout(film.again); film.again = setTimeout(action, 400); } if (still && mode === "demo") { wipe(); picture(); } });
  if (!document.hidden) raf = requestAnimationFrame(frame);

  // Pause in a hidden tab; the clocks skip the time away.
  let away = document.hidden ? performance.now() : 0;
  listen(document, "visibilitychange", () => {
    if (document.hidden) { away = performance.now(); cancelAnimationFrame(raf); ac?.suspend(); if (film) halt(); return; }
    if (!away) return;
    const gone = performance.now() - away;
    away = 0; t0 += gone; rp += gone; start += gone; lastN += gone; idleAt += gone; prev = performance.now();
    if (on || film) ac?.resume();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    if (film?.ready) action(); // a video cannot have a hole in it: film it again from the top
  });

  // ── the print: the same dance, smoothed, centred and re-woven at full size ──
  let day = new Date(), lettered = false;
  const letters = Promise.allSettled([document.fonts.load('68px "Instrument Serif"'), document.fonts.load("27px Inter")]).then(() => {
    lettered = true;
    if (!stopped && mode === "print") compose(); // finished before the fonts were in: letter it again
  });
  function compose() {
    const s = $("sheet"), g = s.getContext("2d"), tall = H > W * 1.1, w = tall ? 1600 : 2400, h = tall ? 2100 : 1600, margin = w * 0.108;
    root.style.setProperty("--ar", w / h); s.width = w; s.height = h;
    g.fillStyle = "#f8f3ea"; g.fillRect(0, 0, w, h);
    let path = [];
    for (let i = 0; i < trail.length; i += 2) path.push([trail[i], trail[i + 1]]);
    if (path.length < 2) path = [[W / 2, H / 2], [W / 2 + 1, H / 2]];
    const N = Math.min(path.length, 3600), src = path.length, idx = (i) => Math.min(N - 1, Math.round((i * (N - 1)) / Math.max(1, src - 1)));
    path = Array.from({ length: N }, (_, i) => path[Math.round((i * (src - 1)) / (N - 1))].slice());
    for (const k of [0, 1]) for (let r = 0; r < 2; r++) {
      for (let i = 1; i < N; i++) path[i][k] = path[i - 1][k] + (path[i][k] - path[i - 1][k]) * 0.2;
      for (let i = N - 2; i >= 0; i--) path[i][k] = path[i + 1][k] + (path[i][k] - path[i + 1][k]) * 0.2;
    }
    const xs = path.map((q) => q[0]), ys = path.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const cx = w / 2, cy = h * 0.445, k = Math.min((w * 0.7) / Math.max(60, x1 - x0), (h * 0.56) / Math.max(60, y1 - y0), 5);
    path = path.map((q) => [cx + (q[0] - (x0 + x1) / 2) * k, cy + (q[1] - (y0 + y1) / 2) * k]);
    let len = 0;
    for (let i = 1; i < N; i++) len += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);

    // dawn washes and a pale moon behind everything
    const hu = (notes.length * 0.7) % COL.length;
    g.globalCompositeOperation = "multiply";
    [[0.2, 0.3, 900, 0, 0.2], [0.82, 0.22, 820, 2, 0.18], [0.74, 0.72, 900, 4, 0.17], [0.28, 0.78, 760, 5, 0.13]].forEach(([x, y, R, c0, a]) => { g.globalAlpha = a; g.drawImage(BLOB[Math.floor(hu + c0) % COL.length], w * x - R, h * y - R, R * 2, R * 2); });
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    const mr = Math.min(h * 0.33, w * 0.36), moon = g.createRadialGradient(cx - mr * 0.3, cy - mr * 0.35, mr * 0.1, cx, cy, mr);
    moon.addColorStop(0, "rgba(255,253,247,.95)"); moon.addColorStop(0.85, "rgba(255,250,240,.62)"); moon.addColorStop(1, "rgba(255,248,236,.5)");
    g.fillStyle = moon; g.beginPath(); g.arc(cx, cy, mr, 0, 7); g.fill();

    // the longer the dance, the finer the thread
    const weave = new Silk(g, 2.15, BLOB, Math.max(0.3, Math.min(1.15, Math.pow(9500 / Math.max(1, len), 0.42))));
    path.forEach((q) => weave.add(q[0], q[1]));
    for (let i = 0; i < 70; i++) weave.add(...path[N - 1]);
    const every = Math.max(1, Math.ceil(notes.length / 60));
    notes.forEach((n, i) => { if (i % every) return; const q = path[idx(n.i / 2)]; pearl(g, q[0], q[1], n.v, 1.7); });

    // she stays in the picture, caught at her finest moment
    if (best) {
      const q = path[idx(best.i)], d = { ...best.D, tilt: Math.max(-0.22, Math.min(0.22, best.D.tilt)) }, U = 2.35, hand = handOf(best.J, { ...d, x: 0, y: 0 }, U), L = 430;
      d.x = Math.max(330, Math.min(w - 330, q[0] - hand.x)); d.y = Math.max(260, Math.min(h - 560, q[1] - hand.y));
      g.globalAlpha = 0.75; g.drawImage(LIGHT, d.x - L, d.y - L, L * 2, L * 2); g.globalAlpha = 1;
      figure(g, best.J, d, U, 0);
    }

    // her melody, on a staff that fades at both ends
    const y = h - 262, fade = g.createLinearGradient(margin, 0, w - margin, 0);
    [[0, 0], [0.12, 0.5], [0.88, 0.5], [1, 0]].forEach(([o, a]) => fade.addColorStop(o, `rgba(110,80,64,${a})`));
    g.strokeStyle = fade; g.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(margin, y + i * 15); g.lineTo(w - margin, y + i * 15); g.stroke(); }
    const st = Math.max(1, Math.ceil(notes.length / (tall ? 36 : 56))), q = notes.filter((_, i) => i % st === 0);
    const sp = Math.min(34, (w - margin * 2 - 160) / Math.max(1, q.length - 1)), sx = cx - (sp * (q.length - 1)) / 2;
    g.fillStyle = g.strokeStyle = "#6b4a3c"; g.lineWidth = 1.8;
    q.forEach((n, i) => {
      const x = sx + sp * i, ny = y + 68 - (n.m - 50) * 1.9, up = ny > y + 30;
      g.beginPath(); g.ellipse(x, ny, 8, 5.6, -0.38, 0, 7); g.fill();
      g.beginPath(); g.moveTo(x + (up ? 7 : -7), ny); g.lineTo(x + (up ? 7 : -7), ny + (up ? -42 : 42)); g.stroke();
    });
    const sec = Math.max(1, Math.round(((rec.length ? rec[rec.length - 1][0] : 0) - spare) / 1000));
    const title = "Your visit, " + day.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    const facts = notes.length + (notes.length === 1 ? " note, " : " notes, ") + sec + (sec === 1 ? " second" : " seconds") + " of dancing";
    g.textAlign = "center";
    g.fillStyle = "#4a3426"; g.font = '68px "Instrument Serif",Georgia,serif'; g.fillText(title, cx, h - 92);
    g.fillStyle = "#7a6a5b"; g.font = "27px Inter,system-ui,sans-serif"; g.fillText(facts, cx, h - 46);
    s.setAttribute("aria-label", title + ": " + facts);
  }
  /** Dance the recording again at its own speed. Of a long one only the last minute: the paint from before is already there. */
  const LONGEST = 60000, skipped = () => Math.max(0, rec[rec.length - 1][0] - LONGEST);
  const lasting = () => rec[rec.length - 1][0] - skipped() + 700 + (dancer && !still ? (MOVES.bow.lasts + MOVES.wave.lasts) * 16.6 : 0);
  function replay() {
    const from = skipped();
    wipe(); ri = 0; nextAct = 0; tx = rec[0][1] * W; ty = rec[0][2] * H; calm(); mode = "replay"; rp = lastN = 0;
    if (from) {
      hush = true;
      for (let n = 0; n < from; n += 16.6) { advance(n); if (!frozen) { const a = dancer ? painting() : { x: tx, y: ty }; sing(a.x, a.y, n); } }
      hush = false; M.length = 0;
    }
    prev = performance.now(); acc = 0; rp = prev - from; lastN += rp;
  }
  /** The end of a dance: a bow and a wave, then the print. A second press skips them. */
  let brief = false;
  function finish(quick) {
    if (still || !dancer || !rec.length) return print();
    mode = "bow"; brief = !!quick; begins("bow"); if (brief) m.lasts = 122;
    // close to an edge she glides in, so all of her is seen
    tx = Math.max(140 * S, Math.min(W - 140 * S, tx)); ty = Math.max(60 * S, Math.min((film ? (film.set.top / film.sheet.height / film.set.zoom) * H : H) - 220 * S, ty));
    if (film) film.bow = performance.now(); // and above the closing lines
  }
  function print() {
    fresh = false;
    if (film) film.shown = performance.now(); // the print is ready, it ends the video
    else { day = new Date(); compose(); }
    $("play").disabled = !rec.length;
    mode = "print"; $("print").classList.add("on"); root.classList.add("printed"); if (!film) $(type ? "film" : "save").focus();
  }
  /** The print as a PNG, once its lettering is in the right fonts. */
  async function save() {
    if (!lettered) await letters;
    if (stopped || mode !== "print") return;
    const blob = await new Promise((done) => $("sheet").toBlob(done, "image/png"));
    if (blob && !stopped) keep(blob, "png");
  }
  function keep(blob, ending) {
    const two = (n) => String(n).padStart(2, "0"), url = URL.createObjectURL(blob);
    Object.assign(document.createElement("a"), { href: url, download: `your-visit-${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}.${ending}` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  // ── the video: the replay filmed as it plays, then the print ──────────────
  const type = filmType(), HOLD = 4500; // ms on the closing shot
  /** The site's logo, read from the menu as shapes, so it is sharp at any size. */
  function logo() {
    const svg = document.querySelector(".mark svg");
    if (!svg) return null;
    const [x, y, w, h] = svg.getAttribute("viewBox").split(/[\s,]+/).map(Number), n = (el, k) => Number(el.getAttribute(k));
    const shapes = [...svg.querySelectorAll("path, circle")].map((el) => {
      const d = new Path2D(el.getAttribute("d") ?? undefined);
      if (el.tagName === "circle") d.arc(n(el, "cx"), n(el, "cy"), n(el, "r"), 0, 7);
      return [d, n(el, "stroke-width")]; // no width: a filled shape
    });
    return { cx: x + w / 2, cy: y + h / 2, h, shapes };
  }
  function startFilm() {
    if (film || !rec.length) return;
    const awake = audio(); // while the click still counts
    film = { sheet: canvas(2, 2) }; root.classList.add("filming"); $("problem").textContent = ""; $("progress").value = 0; $("cancel").focus();
    const mine = film;
    Promise.all([awake, document.fonts.load('italic 46px "Instrument Serif"'), letters]).then(() => { if (film === mine && !stopped) { film.mark = logo(); film.ready = true; if (!document.hidden) action(); } }).catch(() => { if (film === mine) wrap("This browser could not make the video. You can save the image instead."); });
  }
  function action() {
    if (!film?.ready || document.hidden || stopped) return;
    halt();
    const [w, h] = frameSize(W, H);
    film.sheet.width = w; film.sheet.height = h; film.shown = film.bow = 0; film.set = closing(w, h);
    fine = w / W; size(); close(); replay(); film.whole = lasting();
    mouth.gain.value = on ? 1 : 0; // the video always has the notes; the room only if sound is on
    film.tape = ac.createMediaStreamDestination(); bus.connect(film.tape);
    shoot(performance.now());
    try { film.reel = roll(film.sheet, film.tape.stream, type, (film.whole + HOLD) / 1000); } catch { wrap("This browser could not make the video. You can save the image instead."); }
  }
  /** Where things go: the dance above its logo, then the print above the logo and three lines (beside it, or below it on tall videos). */
  function closing(w, h) {
    const s = $("sheet"), u = Math.min(w, h), tall = h > w * 1.6, edge = u * 0.03, rim = u * 0.011, badge = u * (tall ? 0.23 : 0.19), block = tall ? badge + u * 0.23 : badge;
    const k = Math.min((w - edge * 2) / s.width, (h - block - edge * 3) / s.height), a = s.width * k, b = s.height * k, y = (h - b - block - edge) / 2;
    return { u, tall, badge, rim, a, b, x: (w - a) / 2, y, top: y + b + edge, block, zoom: 1 - (u * 0.15) / h };
  }
  function thanks(g, w, { u, tall, badge, top }) {
    const k = u * (tall ? 1.15 : 1), big = `${k * 0.055}px "Instrument Serif",Georgia,serif`, r = badge / 2, gap = u * 0.035, line = "Thanks for visiting my website!";
    g.font = big;
    const left = (w - (badge + gap + g.measureText(line).width)) / 2, x = tall ? w / 2 : left + badge + gap, y = tall ? top + badge + k * 0.05 : top + r - k * 0.049;
    seal(g, tall ? w / 2 : left + r, top + r, r);
    g.textAlign = tall ? "center" : "left"; g.textBaseline = "middle"; g.fillStyle = "#4a3426"; g.fillText(line, x, y);
    g.font = "italic " + big; g.fillText("Rebecca", x, y + k * 0.057);
    g.font = `500 ${k * 0.029}px Inter,system-ui,sans-serif`; g.fillStyle = "#6b5a4b"; g.fillText("rebeccaceccatelli.github.io", x, y + k * 0.108);
  }
  /** The round badge of the menu: the monogram on cream, sand, sage and blush. */
  function seal(g, x, y, r) {
    const tint = g.createLinearGradient(x - r, y - r * 0.58, x + r, y + r * 0.58);
    ["#efe2c8", "#e2c9a4", "#d3d8c4", "#ead7ce"].forEach((q, i) => tint.addColorStop([0, 0.35, 0.7, 1][i], q));
    g.fillStyle = tint; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = r * 0.05; g.strokeStyle = "#fffdf8"; g.stroke();
    if (!film.mark) return;
    const { cx, cy, h, shapes } = film.mark, k = (r * 1.52) / h;
    g.save(); g.translate(x, y); g.scale(k, k); g.translate(-cx, -cy); g.fillStyle = g.strokeStyle = "#1d1915"; g.lineCap = g.lineJoin = "round";
    for (const [d, width] of shapes) { if (width) { g.lineWidth = width; g.stroke(d); } else g.fill(d); }
    g.restore();
  }
  function shoot(now) {
    const g = film.sheet.getContext("2d"), { width: w, height: h } = film.sheet, { whole } = film;
    const { u, rim, a, b, x, y, top, zoom } = film.set, since = film.bow || film.shown, lines = since ? Math.max(0, Math.min(1, (now - since - 300) / 900)) : 0;
    const done = film.shown ? whole + now - film.shown : now - rp - skipped(), left = Math.max(1, Math.ceil((whole + HOLD - done) / 1000));
    $("progress").value = Math.min(1, done / (whole + HOLD));
    if (left !== film.left) $("left").textContent = (film.left = left) + (left === 1 ? " second" : " seconds") + " left";
    if (!film.shown) {
      g.globalAlpha = 1; g.fillStyle = "#f6f1e7"; g.fillRect(0, 0, w, h);
      const dw = w * zoom, dh = h * zoom, dx = (w - dw) / 2, soft = u * 0.03;
      g.drawImage(P, dx, 0, dw, dh); g.drawImage(T, dx, 0, dw, dh);
      // paint that leaves the stage fades out instead of being cut
      for (const [x0, y0, x1, y1] of [[dx - 1, 0, dx + soft, 0], [dx + dw + 1, 0, dx + dw - soft, 0], [0, dh + 1, 0, dh - soft]]) {
        const f = g.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, "#f6f1e7"); f.addColorStop(1, "rgba(246,241,231,0)"); g.fillStyle = f;
        if (x0 !== x1) g.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), h); else g.fillRect(0, y1, w, y0 - y1);
      }
      g.globalAlpha = 1 - lines; seal(g, w / 2, h - u * 0.075, u * 0.06);
      const veil = g.createLinearGradient(0, top - u * 0.05, 0, top + u * 0.04); veil.addColorStop(0, "rgba(246,241,231,0)"); veil.addColorStop(1, "rgba(246,241,231,.94)");
      g.globalAlpha = lines; g.fillStyle = veil; g.fillRect(0, top - u * 0.05, w, h); // the ribbon steps back behind the words
    } else {
      g.globalAlpha = now - film.shown > 700 ? 1 : 0.09;
      g.fillStyle = "#e4d8c6"; g.fillRect(0, 0, w, h); g.fillStyle = "#fffdf8"; g.fillRect(x - rim, y - rim, a + rim * 2, b + rim * 2); g.drawImage($("sheet"), x, y, a, b);
    }
    g.globalAlpha = lines; thanks(g, w, film.set); g.globalAlpha = 1;
    if (!film.shown) return;
    if (now - film.shown > HOLD) {
      const mine = film, reel = film.reel; film.reel = null; film.ready = false;
      reel.cut().then((blob) => { if (film === mine) { wrap(); keep(blob, extension(type)); } }).catch(() => { if (film === mine) wrap("The video could not be finished. You can try again, or save the image."); });
    }
  }
  /** Drop what has been filmed so far. */
  function halt() { film.reel?.drop(); film.reel = null; if (film.tape) { bus.disconnect(film.tape); film.tape = null; } }
  function wrap(problem = "") {
    halt(); clearTimeout(film.again); film = null; mouth && (mouth.gain.value = 1); fine = 0; size();
    root.classList.remove("filming"); $("problem").textContent = problem;
    if (mode !== "print") { mode = "print"; $("print").classList.add("on"); root.classList.add("printed"); }
    $("film").focus();
  }
  if (type) { listen($("film"), "click", startFilm); listen($("cancel"), "click", () => film && wrap()); }
  else { $("film").hidden = true; $("save").classList.add("strong"); }

  // ── controls ──────────────────────────────────────────────────────────────
  const label = () => { $("sound").textContent = on ? "Sound on" : "Sound off"; $("sound").setAttribute("aria-pressed", on); };
  const close = () => { $("print").classList.remove("on"); root.classList.remove("printed"); };
  listen($("sound"), "click", () => { on = !on; if (on) audio().catch(() => { on = false; label(); }); label(); });
  listen($("who"), "click", () => { dancer = !dancer; b = null; silk.q = null; $("who").setAttribute("aria-pressed", dancer); });
  listen($("done"), "click", () => {
    if (mode === "bow") print();
    else if (mode === "live" || fresh) finish(true);
    else if (mode === "demo") { $("done").textContent = "Move first"; clearTimeout(hint); hint = setTimeout(() => ($("done").textContent = "Finish the piece"), 1600); }
  });
  listen($("play"), "click", () => {
    if (!rec.length) return;
    on = true; audio().catch(() => {}); label(); close(); replay();
  });
  listen($("save"), "click", save);
  listen($("again"), "click", () => {
    close(); wipe(); rec = []; jumps = []; acts = []; spare = 0; calm(); notes = []; mode = "demo"; start = performance.now(); root.classList.remove("busy");
    if (still) picture();
  });

  if (visit) {
    rec = visit.path; jumps = visit.jumps; fresh = true; mode = "replay"; rp = performance.now(); root.classList.add("busy");
    tx = rec[0][1] * W; ty = rec[0][2] * H; D.x = tx; D.y = ty + 92 * S; calm();
    if (still) { // straight to the finished print
      let n = rp;
      while (mode === "replay") { n += 16.6; advance(n); const a = handOf(J, D, S); sing(a.x, a.y, n); }
      lastN = 0;
    }
  }

  return function stop() {
    if (stopped) return;
    stopped = true; on = false;
    if (film) { halt(); clearTimeout(film.again); film = null; }
    cancelAnimationFrame(raf); clearTimeout(hint); off.abort();
    ac?.close().catch(() => {});
    M.length = 0; trail = []; rec = []; notes = [];
    for (const k of [P, T, F, G, Z, $("sheet")]) k.width = k.height = 0; // give the memory back
  };
}
