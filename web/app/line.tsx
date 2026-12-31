"use client";
// The one line of the app. Each screen marks where it must go (data-l); the line leaves the shape it had and becomes the new one.
import { useEffect, useRef } from "react";

const N = 320, NS = "http://www.w3.org/2000/svg", ease = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -9 * x) * (1 - x));
type Box = { x: number; y: number; w: number; h: number };

const round = (b: Box, r: number, from = 0) => { // clockwise, starting on the top side, "from" the left
  const x = b.x + b.w, y = b.y + b.h, s = b.x + r + from; r = Math.min(r, b.w / 2, b.h / 2);
  return `H${x - r} A${r} ${r} 0 0 1 ${x} ${b.y + r} V${y - r} A${r} ${r} 0 0 1 ${x - r} ${y} H${b.x + r} A${r} ${r} 0 0 1 ${b.x} ${y - r} V${b.y + r} A${r} ${r} 0 0 1 ${b.x + r} ${b.y} H${s}`;
};
/** A smooth curve through every point. */
const through = (p: [number, number][]) => p.slice(1).map(([x, y], i) => { const [a, b] = p[i], m = (x - a) / 2; return `C${a + m} ${b} ${x - m} ${y} ${x} ${y}`; }).join(" ");

/** The path for what is on the screen now. */
function shape(root: HTMLElement, W: number): { path: string; bottom: number; wave?: { end: number; amp: number; live: boolean } } {
  const o = root.getBoundingClientRect(), all = (k: string) => { const e = root.querySelector<HTMLElement>(`[data-l=${k}]`); if (!e) return null; const r = e.getBoundingClientRect(); return { e, b: { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height } }; };
  const wave = all("wave"), chart = all("chart"), frame = all("frame"), dot = all("dot"), go = all("go"), loose = all("loose");
  const st = root.querySelector(".stage")?.getBoundingClientRect().width ?? W, E = st < W - 40 ? st - 24 : W + 30; // on a wide screen the line stays on its own side
  if (dot) {
    const { b } = dot, r = b.w / 2, cx = b.x + r, cy = b.y + r, top = (all("top")?.b.y ?? b.y - 200) + 44, k = r / 118, q = Math.max(.3, (cy - top) / 364), X = (x: number) => cx + (x - 195) * k, Y = (y: number) => cy + (y - 590) * q;
    return { path: `M-30 ${Y(250)} H${Math.max(-29, X(-10))} C${X(70)} ${Y(250)} ${X(90)} ${Y(330)} ${X(150)} ${Y(330)} S${X(250)} ${Y(236)} ${X(222)} ${Y(226)} S${X(160)} ${Y(330)} ${X(240)} ${Y(372)} S${cx + r} ${Y(480)} ${cx + r} ${cy} A${r} ${r} 0 1 1 ${cx + r - .1} ${cy - 1}`, bottom: b.y + b.h };
  }
  if (frame) {
    const f = frame.b, R = Math.min(28, f.h / 2); let path = `M-30 ${f.y} H${f.x + R} ${round(f, R)}`;
    if (go) { // back along its own bottom side, where it cannot be seen, then down into the button
      const g = go.b, at = Number(go.e.dataset.at ?? .5), x = g.x + g.w * at, mid = (f.y + f.h + g.y) / 2, r = Math.min(g.h / 2, 30), up = Math.min(18, (g.y - f.y - f.h) / 2);
      path += ` A${R} ${R} 0 0 0 ${f.x} ${f.y + R} V${f.y + f.h - R} A${R} ${R} 0 0 0 ${f.x + R} ${f.y + f.h} H${x - up} C${x} ${f.y + f.h} ${x} ${mid} ${x} ${g.y} H${g.x + g.w - r} A${r} ${r} 0 0 1 ${g.x + g.w} ${g.y + r} V${g.y + g.h - r} A${r} ${r} 0 0 1 ${g.x + g.w - r} ${g.y + g.h} H${g.x + r} A${r} ${r} 0 0 1 ${g.x} ${g.y + g.h - r} V${g.y + r} A${r} ${r} 0 0 1 ${g.x + r} ${g.y} H${x}`;
      return { path, bottom: g.y + g.h };
    }
    return { path, bottom: f.y + f.h };
  }
  if (chart) {
    const { b, e } = chart, v = (e.dataset.v || "0").split(",").map(Number), x = (i: number) => b.x + (v.length > 1 ? 14 + i / (v.length - 1) * (b.w - 28) : b.w / 2), p = v.map((n, i) => [x(i), b.y + b.h * (1 - n)] as [number, number]);
    const all: [number, number][] = [[-30, Math.min(b.y + b.h, p[0][1] + 26)], ...p, [E < W ? b.x + b.w + 20 : E, Math.min(b.y + b.h, p[p.length - 1][1] + 22)]];
    return { path: `M${all[0][0]} ${all[0][1]} ${through(all)}`, bottom: b.y + b.h };
  }
  if (wave) { const { b, e } = wave, y = b.y + b.h / 2; return { path: `M-30 ${y} H${E}`, bottom: b.y + b.h, wave: { end: Number(e.dataset.at || 0) * Math.min(E, W), amp: b.h / 2 - 6, live: e.dataset.live === "true" } }; }
  const b = loose?.b ?? { x: 0, y: 90, w: W, h: 90 }, y = b.y + b.h + 26, c = Math.min(Math.min(E, W) * .62, 420), h = b.h * .62; // a loop on the way across
  return { path: `M-30 ${y} C${c * .5} ${y + 8} ${c} ${y + 10} ${c + h * .7} ${y - h * .5} S${c + h * .1} ${y - h * 1.15} ${c} ${y - h * .5} S${c + h * 1.2} ${y + 6} ${E} ${y - 6}`, bottom: b.y + b.h + 40 };
}

export function Line() {
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = svg.current!, root = el.parentElement!, line = el.querySelector("path")!, probe = document.createElementNS(NS, "path"), calm = matchMedia("(prefers-reduced-motion: reduce)");
    const from = new Float32Array(N * 2), to = new Float32Array(N * 2), cur = new Float32Array(N * 2); let last = "", start = 0, born = 0, raf = 0, wait = 0, bottom = 0, first = true, drawn = 0;
    let wave = { end: 0, amp: 0, live: false }, amp = 0, end = 0;
    const tick = (now: number) => {
      raf = 0; const quiet = calm.matches, T = quiet ? 9e9 : now - start, seen = quiet ? 1 : Math.min(1, (now - born) / 1100); let moving = T < 1000 || seen < 1;
      if (T < 1000 || !drawn) for (let i = 0; i < N; i++) { const k = ease(Math.max(0, T - i / N * 260) / 640); cur[i * 2] = from[i * 2] + (to[i * 2] - from[i * 2]) * k; cur[i * 2 + 1] = from[i * 2 + 1] + (to[i * 2 + 1] - from[i * 2 + 1]) * k; } else if (T < 5000) cur.set(to);
      amp += (wave.amp - amp) * (quiet ? 1 : .09); end += (wave.end - end) * (quiet ? 1 : .07); if (Math.abs(wave.amp - amp) > .3 || Math.abs(wave.end - end) > .5) moving = true;
      const t = wave.live && !quiet ? now / 1000 : 4, upto = Math.max(2, Math.round(N * (1 - Math.pow(1 - seen, 3)))); let d = "";
      for (let i = 0; i < upto; i++) {
        const x = cur[i * 2]; let y = cur[i * 2 + 1];
        if (amp > .3 && x < end) { const n = x / 13, z = Math.abs(((n % 2) + 2) % 2 - 1) * 2 - 1; y += z * amp * (.05 + .95 * Math.abs(Math.sin(n * .37 - t * 1.7) * Math.sin(n * .13 + .6 + t * .9))) * Math.min(1, (end - x) / 26, Math.max(0, x + 12) / 26); }
        d += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
      }
      line.setAttribute("d", d); drawn = 1;
      if ((moving || (wave.live && !quiet && amp > .3)) && !document.hidden && scrollY < bottom + 60) raf = requestAnimationFrame(tick);
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const look = () => {
      wait = 0; const W = root.clientWidth, s = shape(root, W); wave = s.wave ?? { ...wave, amp: 0, live: false };
      if (s.path !== last) {
        last = s.path; bottom = s.bottom; el.style.height = bottom + 40 + "px"; probe.setAttribute("d", s.path); const L = probe.getTotalLength(); from.set(cur);
        for (let i = 0; i < N; i++) { const p = probe.getPointAtLength(L * i / (N - 1)); to[i * 2] = p.x; to[i * 2 + 1] = p.y; }
        start = performance.now(); if (first) { from.set(to); born = start; first = false; } drawn = 0;
      }
      wake();
    };
    const soon = () => { if (!wait) wait = requestAnimationFrame(look); };
    const m = new MutationObserver((l) => { if (l.some((x) => x.target !== line && x.target !== el)) soon(); }), r = new ResizeObserver(soon);
    m.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["data-v", "data-at", "data-live", "data-l"] }); r.observe(root); root.addEventListener("animationend", soon); document.fonts?.ready.then(soon); soon();
    document.addEventListener("visibilitychange", wake); addEventListener("scroll", wake, { passive: true });
    return () => { root.removeEventListener("animationend", soon); m.disconnect(); r.disconnect(); cancelAnimationFrame(raf); cancelAnimationFrame(wait); document.removeEventListener("visibilitychange", wake); removeEventListener("scroll", wake); };
  }, []);
  return <svg ref={svg} className="line" aria-hidden="true"><path /></svg>;
}
