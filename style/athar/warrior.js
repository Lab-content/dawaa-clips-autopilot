// The lone warrior, for hard topics: one cloaked figure without a face, a storm that runs behind it, and the words that light up around it.
// Drawn here from nothing, line by line. Everything depends only on the time, so any machine draws the same frame. See "The six looks" in STYLE.md.
const SKY = { storm: ["#07090d", "#2b3038", "#8d929c", "#c9ced8"], night: ["#04070f", "#14213c", "#41598a", "#a9c3f2"], ember: ["#0c0504", "#331310", "#8a3a22", "#ffb27a"] };
export const SKIES = Object.keys(SKY), SHOTS = ["full", "far", "close"];
const W = 1080, H = 1920, rnd = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }, mix = (a, b, p) => a + (b - a) * p, grey = (v, a = 1) => `rgba(${Math.round(v * .94)},${Math.round(v * .98)},${Math.round(v * 1.08)},${a})`;
const canvas = (w = W, h = H) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
/** A point on a line given by its corners, rounded. */
const along = (p, v) => { const n = p.length - 1, i = Math.min(n - 1, Math.floor(v * n)), f = v * n - i, g = (k) => p[Math.max(0, Math.min(n, k))], c = (d) => { const [a, b, q, e] = [g(i - 1)[d], g(i)[d], g(i + 1)[d], g(i + 2)[d]]; return .5 * (2 * b + (q - a) * f + (2 * a - 5 * b + 4 * q - e) * f * f + (3 * b - a - 3 * q + e) * f ** 3); }; return [c(0), c(1)]; };

/** Cloth between two edges: many narrow folds, each with its own light, a torn hem, and wind that grows downwards. */
function cloth(g, L, R, n, seed, { t = 0, wind = 0, low = 12, high = 74, torn = .1, light = .8 } = {}) {
  const at = (u, v) => { const a = along(L, v), b = along(R, v), sway = wind * v * v * (Math.sin(t * 2.1 - v * 2.6 + u * 2.4) + .45 * Math.sin(t * 4.3 + u * 7 + seed)); return [mix(a[0], b[0], u) + sway, mix(a[1], b[1], u) - Math.abs(sway) * .12]; };
  for (let i = 0; i < n; i++) {
    const u0 = Math.max(0, i + (rnd(i, seed + 11) - .5) * .9) / n, u1 = (i + 1.75) / n, end = 1 - torn * rnd(i, seed) ** 1.6, fold = .5 + .5 * Math.sin(i * 1.9 + seed * 3 + Math.sin(i * .7) * 2), side = Math.exp(-(((u0 - light) / .27) ** 2)), v = low * .7 + (high * 1.5 - low) * (.05 + .95 * side) * (.1 + .9 * fold ** 2.2) * (.55 + .45 * rnd(i, seed + 4));
    g.beginPath(); for (let k = 0; k <= 9; k++) { const q = at(u0, k / 9 * end); k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } const tip = at((u0 + u1) / 2, Math.min(1.02, end + .025)); g.lineTo(tip[0], tip[1]); for (let k = 9; k >= 0; k--) { const q = at(Math.min(1, u1), k / 9 * end); g.lineTo(q[0], q[1]); } g.closePath();
    g.fillStyle = grey(v); g.fill();
    if (i % 2 === 0) { g.beginPath(); for (let k = 0; k <= 9; k++) { const q = at(u0, k / 9 * end); k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.strokeStyle = fold > .6 ? grey(high * 2.3, .06 + .5 * side) : grey(3, .75); g.lineWidth = fold > .6 ? 1.5 : 3; g.stroke(); }
  }
}
const line = (g, p, w, c) => { g.beginPath(); for (let k = 0; k <= 14; k++) { const q = along(p, k / 14); k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.lineWidth = w; g.strokeStyle = c; g.lineCap = "round"; g.stroke(); };
const flap = (g, t, x, y, len, seed, w, shade) => { const p = Array.from({ length: 6 }, (_, i) => { const v = i / 5; return [x - len * v, y + 34 * v + Math.sin(t * 3 - v * 4 + seed) * 30 * v]; }); g.beginPath(); for (let k = 0; k <= 16; k++) { const q = along(p, k / 16); k ? g.lineTo(q[0], q[1] - w * .5 * (1 - k / 22)) : g.moveTo(q[0], q[1] - w * .5); } for (let k = 16; k >= 0; k--) { const q = along(p, k / 16); g.lineTo(q[0] + (k === 16 ? 14 : 0), q[1] + w * .5 * (1 - k / 22)); } g.closePath(); g.fillStyle = grey(shade); g.fill(); line(g, p, 1.6, grey(shade * 2.6, .5)); };

/** The figure, 900 high, its feet at 0,0. */
function figure(g, t, rim) {
  const b = Math.sin(t * 1.5) * 2.5; g.save(); g.lineJoin = "round";
  // what the wind takes behind the back
  cloth(g, [[-84, -704 + b], [-150, -560], [-216, -330], [-292, -128]], [[70, -704 + b], [40, -500], [-10, -280], [-60, -84]], 34, 5, { t, wind: 40, low: 6, high: 40, torn: .24, light: .15 });
  // feet
  for (const [x, y, d] of [[-70, -4, -1], [66, 0, 1]]) { g.beginPath(); g.moveTo(x - 25, y - 74); g.lineTo(x + 25, y - 74); g.lineTo(x + 24, y - 16); g.quadraticCurveTo(x + 24 + (d > 0 ? 38 : 0), y - 10, x + 26 + (d > 0 ? 34 : 0), y); g.lineTo(x - 26 - (d < 0 ? 34 : 0), y); g.quadraticCurveTo(x - 24 - (d < 0 ? 38 : 0), y - 10, x - 24, y - 16); g.closePath(); g.fillStyle = grey(13); g.fill(); for (let i = 0; i < 5; i++) line(g, [[x - 24, y - 66 + i * 12], [x + 24, y - 60 + i * 12]], 2, grey(62, .6)); }
  // wide trousers, in folds, then the long front cloth
  cloth(g, [[-88, -452], [-126, -330], [-142, -190], [-146, -84]], [[92, -452], [126, -330], [134, -190], [142, -72]], 40, 1, { t, wind: 13, low: 10, high: 84, torn: .1, light: .74 });
  cloth(g, [[-40, -452], [-62, -330], [-76, -220], [-92, -118]], [[48, -452], [50, -330], [44, -220], [30, -96]], 22, 8, { t, wind: 17, low: 14, high: 92, torn: .2, light: .8 });
  // two swords, in their sheaths, at the belt
  for (const [x0, y0, x1, y1, x2, y2] of [[-232, -268, 92, -448, 222, -520], [-190, -190, 98, -402, 206, -482]]) { line(g, [[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2 + 7], [x1, y1]], 17, grey(5)); line(g, [[x0, y0 - 5], [(x0 + x1) / 2, (y0 + y1) / 2 + 2], [x1, y1 - 4]], 3, grey(190, .75)); line(g, [[x1, y1], [x2, y2]], 15, grey(16)); for (let i = 1; i < 9; i++) { const f = i / 9, X = mix(x1, x2, f), Y = mix(y1, y2, f); line(g, [[X - 4, Y - 8], [X + 4, Y + 7]], 2, grey(150, .8)); } g.save(); g.translate(x1, y1); g.rotate(Math.atan2(y2 - y1, x2 - x1)); g.fillStyle = grey(170); g.fillRect(-4, -18, 8, 36); g.restore(); }
  // body, sleeves
  cloth(g, [[-112, -700 + b], [-112, -600], [-88, -440]], [[116, -700 + b], [112, -600], [92, -440]], 34, 2, { low: 10, high: 70, torn: 0, light: .7 });
  for (const [a, c, w] of [[[-10, -724], [62, -446], 13], [[22, -724], [-58, -446], 15]]) { line(g, [a, [(a[0] + c[0]) / 2 + 9, (a[1] + c[1]) / 2], c], w, grey(8)); line(g, [[a[0] + 5, a[1]], [(a[0] + c[0]) / 2 + 14, (a[1] + c[1]) / 2], [c[0] + 5, c[1]]], 2, grey(120, .6)); }
  cloth(g, [[-74, -712 + b], [-142, -640], [-184, -520], [-206, -398]], [[-112, -668 + b], [-104, -600], [-98, -500], [-104, -412]], 24, 3, { t, wind: 12, low: 9, high: 62, torn: .16, light: .3 });
  line(g, [[-150, -418], [-152, -388], [-146, -366]], 25, grey(24)); line(g, [[-160, -412], [-138, -400]], 3, grey(90, .7));
  cloth(g, [[78, -712 + b], [100, -620], [98, -540], [112, -466]], [[112, -690 + b], [150, -620], [166, -540], [172, -462]], 24, 4, { t, wind: 8, low: 11, high: 88, torn: .14, light: .8 });
  line(g, [[150, -474], [146, -486], [134, -492]], 26, grey(30)); // the hand rests on the sword
  // belt
  g.beginPath(); g.moveTo(-94, -474); g.quadraticCurveTo(0, -456, 98, -476); g.lineTo(98, -430); g.quadraticCurveTo(0, -408, -94, -430); g.closePath(); g.fillStyle = grey(10); g.fill(); for (let i = 0; i < 4; i++) line(g, [[-92, -466 + i * 11], [0, -450 + i * 11], [96, -468 + i * 11]], 1.8, grey(92, .28 + i * .08)); flap(g, t, -20, -436, 74, 2, 20, 20); line(g, [[-6, -446], [12, -424]], 20, grey(28));
  // the cape of the shoulders, then the scarf
  cloth(g, [[-44, -748 + b], [-98, -712 + b], [-126, -660], [-146, -590]], [[44, -748 + b], [98, -712 + b], [126, -660], [146, -598]], 38, 6, { t, wind: 7, low: 12, high: 96, torn: .34, light: .76 });
  flap(g, t, -30, -742 + b, 250, 0, 30, 15); flap(g, t + .5, -34, -726 + b, 190, 1.4, 22, 24);
  g.beginPath(); g.ellipse(0, -748 + b, 62, 34, 0, 0, 7); g.fillStyle = grey(15); g.fill(); for (let i = 0; i < 6; i++) line(g, [[-58, -760 + i * 8 + b], [4, -742 + i * 8 + b], [58, -764 + i * 8 + b]], 1.8, grey(96, .22 + (i % 2) * .2));
  // the head stays in the dark: never a face
  g.beginPath(); g.ellipse(0, -812 + b, 44, 60, 0, 0, 7); g.fillStyle = "#020304"; g.fill(); for (let i = 0; i < 3; i++) line(g, [[-40, -780 + i * 11 + b], [2, -770 + i * 11 + b], [41, -784 + i * 11 + b]], 1.6, grey(80, .45));
  // the straw hat
  const top = [-6, -944 + b], tilt = -.045; g.save(); g.translate(0, -852 + b); g.rotate(tilt); g.translate(0, 852 - b);
  g.beginPath(); g.ellipse(0, -850 + b, 176, 31, 0, 0, 7); g.fillStyle = "#030406"; g.fill();
  for (let i = 0; i < 120; i++) { const u = i / 119, a = Math.PI * (1 - u), r = 1 + (rnd(i, 9) - .4) * .09, x = Math.cos(a) * 178 * r, y = -850 + b + Math.sin(a) * 24 * r, side = Math.exp(-(((u - .7) / .26) ** 2)), v = 16 + 120 * side * (.45 + .75 * rnd(i, 3)) + rnd(i, 7) * 16; g.beginPath(); g.moveTo(top[0] - 3, top[1]); g.quadraticCurveTo(x * .46, mix(top[1], y, .5) + 5, x - 3, y); g.lineTo(x + 5, y + rnd(i, 5) * 9); g.quadraticCurveTo(x * .46 + 4, mix(top[1], y, .5) + 5, top[0] + 3, top[1]); g.closePath(); g.fillStyle = grey(v); g.fill(); if (i % 3 === 0) { g.strokeStyle = i % 2 ? grey(168, .16 + side * .34) : grey(2, .6); g.lineWidth = 1.2; g.stroke(); } }
  for (const f of [.34, .58, .8]) { g.beginPath(); g.ellipse(top[0] * (1 - f), mix(top[1], -850 + b, f), 178 * f, 24 * f, 0, .08, Math.PI - .08); g.strokeStyle = grey(4, .5); g.lineWidth = 2.4; g.stroke(); }
  g.restore(); g.restore();
  // the storm lights one side
  g.save(); g.globalCompositeOperation = "source-atop"; const l = g.createLinearGradient(-190, 0, 210, -120); l.addColorStop(0, "#0006"); l.addColorStop(.5, "#0000"); l.addColorStop(1, rim + "2e"); g.fillStyle = l; g.fillRect(-420, -990, 840, 1010); const d = g.createLinearGradient(0, -330, 0, 0); d.addColorStop(0, "#0000"); d.addColorStop(1, "#0005"); g.fillStyle = d; g.fillRect(-420, -330, 840, 340); g.restore();
}

/** Clouds pulled by speed, made once per colour, small because they are soft: they are then only moved. */
const KEPT = {};
function streaks(seed, colour, n, thick) {
  if (KEPT[seed + colour]) return KEPT[seed + colour];
  const [c, g] = (KEPT[seed + colour] = canvas(W / 2, 250)); KEPT[seed + colour] = c; g.scale(.25, .25); g.filter = `blur(${thick * .42 / 4}px)`;
  for (let i = 0; i < n; i++) { const y = rnd(i, seed) * 1000, w = 500 + rnd(i, seed + 1) * 1100, x = rnd(i, seed + 2) * W * 2, h = thick * (.3 + rnd(i, seed + 3)), l = g.createLinearGradient(-w / 2, 0, w / 2, 0); l.addColorStop(0, colour + "00"); l.addColorStop(.5, colour); l.addColorStop(1, colour + "00"); g.fillStyle = l; g.globalAlpha = .12 + rnd(i, seed + 4) * .42; for (const s of [-W * 2, 0, W * 2]) { g.save(); g.translate(x + s, y); g.fillRect(-w / 2, -h / 2, w, h); g.restore(); } }
  return c;
}

/** Words that belong together stay together, so that at most four stand around the figure. */
export function groups(words, most = 4) {
  const l = words.map((w) => [w]), size = (a) => a.reduce((n, w) => n + w.text.length, 0), join = (i) => l.splice(i, 2, [...l[i], ...l[i + 1]]);
  for (let i = l.length - 2; i >= 0; i--) if (/^(و|في|من|عن|على|إلى|الى|لا|ما|لم|لن|يا|إن|أن|ان|كل|هل|قد|ثم|أو|the|a|an|of|to|in|and|is|or|no)$/i.test(l[i].at(-1).text) && size(l[i]) + size(l[i + 1]) < 13) join(i);
  while (l.length > most) { let k = 0; for (let i = 1; i < l.length - 1; i++) if (size(l[i]) + size(l[i + 1]) < size(l[k]) + size(l[k + 1])) k = i; join(k); }
  return l;
}
const LIGHT = ["#ffd75e", "#eef2fa", "#ff5a48", "#7fb2ff"], bare = (x) => x.replace(/[.،,!؟?:؛]/g, "");
// where each group stands: the middle of its box, its width and its height
const PLACE = { full: [[735, 440, 410, 210], [285, 440, 390, 210], [812, 900, 250, 330], [200, 880, 270, 330]], high: [[735, 430, 410, 200], [285, 430, 390, 200], [735, 650, 410, 200], [285, 650, 390, 200]] }, ONE = [505, 440, 830, 250], TWO = [[735, 440, 410, 230], [285, 440, 390, 230]];

export function make(x, s, { ease, clamp, rtl, key }) {
  const [deep, mid, high, rim] = SKY[s.tone] ?? SKY.storm, shot = s.shot ?? "full", [c, g] = canvas(), [f, fg] = canvas(), box = document.createElement("div"); c.className = "warrior-art"; box.className = "around"; x.append(c, box);
  const far = streaks(3, high, 60, 44), near = streaks(17, rim, 46, 15), dark = streaks(31, deep, 50, 70), z = { full: .9, far: .56, close: 1.62 }[shot], foot = { full: [505, 1462], far: [505, 1462], close: [505, 2320] }[shot];
  const strip = (img, y, h, v, t, a) => { const o = (((t * v) % (W * 2)) + W * 2) % (W * 2); g.globalAlpha = a; g.drawImage(img, -o, y, W * 2, h); g.drawImage(img, W * 2 - o, y, W * 2, h); g.globalAlpha = 1; };
  let row = -2, spans = [];
  return (t) => {
    const at = t - s.from, k = s.rows.findIndex((r) => t >= r.from - .05 && t < r.to), n = s.rows.findLastIndex((r) => t >= r.from), since = n >= 0 ? t - s.rows[n].from : 9, bright = mix(n % 2 ? .85 : .5, n % 2 ? .5 : .85, ease(since / .9)); // the sky opens and closes with each sentence, slowly
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, deep); sky.addColorStop(.36, mid); sky.addColorStop(.66, mid); sky.addColorStop(.8, deep); sky.addColorStop(1, "#020203"); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    strip(far, -40, 1300, 170, t, bright * .8); strip(dark, 60, 1250, 250, t, .85); strip(near, 0, 1240, 640, t, bright * .34);
    const halo = g.createRadialGradient(560, foot[1] - 560 * z, 20, 560, foot[1] - 560 * z, 640); halo.addColorStop(0, high + "9c"); halo.addColorStop(1, high + "00"); g.globalAlpha = .45 + .4 * bright; g.fillStyle = halo; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    // the ground, in wide curves that turn slowly
    if (shot !== "close") { const Y = foot[1]; const e = g.createLinearGradient(0, Y - 90, 0, Y + 60); e.addColorStop(0, "#0000"); e.addColorStop(1, mid + "aa"); g.fillStyle = e; g.fillRect(0, Y - 90, W, H); for (let i = 0; i < 13; i++) { const r = 330 + i * 84, p = t * (.22 + rnd(i, 2) * .2) + rnd(i) * 6; g.beginPath(); g.ellipse(505, Y + 26 + i * 5, r * z + 60, (58 + i * 15) * (.5 + z / 2), 0, p, p + 1.5 + rnd(i, 4)); g.strokeStyle = rim; g.globalAlpha = (.05 + .13 * rnd(i, 6)) * (.5 + bright * .6); g.lineWidth = 3 + rnd(i, 8) * 9; g.stroke(); } g.globalAlpha = 1; const sh = g.createRadialGradient(0, 0, 10, 0, 0, 240 * z); sh.addColorStop(0, "#000d"); sh.addColorStop(1, "#0000"); g.save(); g.translate(505, Y); g.scale(1, .2); g.fillStyle = sh; g.fillRect(-300, -300, 600, 600); g.restore(); }
    fg.setTransform(1, 0, 0, 1, 0, 0); fg.clearRect(0, 0, W, H); const zoom = z * (1 + Math.min(at, 9) * .006); fg.setTransform(zoom, 0, 0, zoom, ...foot); figure(fg, t, rim); g.drawImage(f, 0, 0);
    for (let i = 0; i < 34; i++) { const d = .4 + rnd(i, 3), px = W + 60 - ((rnd(i) * 1300 + t * 230 * d) % 1240), py = 260 + rnd(i, 2) * 1250 + Math.sin(t * 1.4 + i) * 26; g.globalAlpha = .16 + .4 * rnd(i, 5); g.fillStyle = s.tone === "ember" ? "#ff9a55" : rim; g.beginPath(); g.ellipse(px, py, 3.6 * d + 1.5, 1.7 * d, -.1, 0, 7); g.fill(); } g.globalAlpha = 1;
    const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, "#000a"); v.addColorStop(.2, "#0000"); v.addColorStop(.77, "#0000"); v.addColorStop(.9, "#000b"); v.addColorStop(1, "#000"); g.fillStyle = v; g.fillRect(0, 0, W, H);
    if (k !== row) {
      row = k; box.replaceChildren(); spans = []; const l = k < 0 ? [] : groups(s.rows[k].words), where = l.length === 1 ? [ONE] : l.length === 2 ? TWO : PLACE[shot === "full" ? "full" : "high"];
      l.forEach((ws, i) => { const [cx, cy, w, h] = where[i], b = document.createElement("b"), gold = ws.some((q) => key?.includes(bare(q.text))), X = rtl ? cx : W - 50 - cx; b.dir = rtl ? "rtl" : "ltr"; b.style.cssText = `left:${X - w / 2}px;top:${cy - h / 2}px;width:${w}px;height:${h}px;white-space:${w < 300 ? "normal" : "nowrap"};--c:${gold ? LIGHT[0] : LIGHT[l.length === 1 ? 0 : (i + (k % 2) * 2) % 4]}`; const q = document.createElement("span"); ws.forEach((word, j) => { const e = document.createElement("i"); e.textContent = word.text; q.append(e, j < ws.length - 1 ? " " : ""); spans.push([e, word]); }); b.append(q); box.append(b); for (let size = l.length === 1 ? 190 : 150; (q.offsetWidth > w || b.scrollWidth > w + 2 || q.offsetHeight > h) && size > 46; size -= 4) b.style.fontSize = size + "px"; });
    }
    if (k >= 0) { const r = s.rows[k], out = k < s.rows.length - 1 ? clamp((r.to - t) / .14) : 1; for (const [e, w] of spans) { const p = ease((t - w.from + .06) / .3), now = clamp(1 - (t - w.to) / .5); e.style.opacity = p * out; e.style.transform = `scale(${1.35 - .35 * p})`; e.style.filter = p < 1 ? `blur(${(1 - p) * 10}px)` : "none"; e.style.setProperty("--g", (p * (16 + now * 26)).toFixed(1) + "px"); } }
  };
}
