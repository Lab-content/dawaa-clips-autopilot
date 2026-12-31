#!/usr/bin/env node
// The places behind the scenes: 3D places drawn by us (style/athar/places) and real footage (style/athar/clips.json, free licence). Each one is filmed once (13 s) and the film is used again by every clip; it is made again only when its file changes.
//   node studio/places.mjs look [names]    one picture of each place, in one sheet: studio/films/places.jpg
//   node studio/places.mjs missing [names] which ones are not filmed on this machine
//   node studio/places.mjs film [names]    films what is missing (all places when no name is given)
import { spawn } from "node:child_process"; import crypto from "node:crypto"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import { browser, ff, serve } from "./page.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, "../style/athar"); export const FILMS = process.env.FILMS || path.join(HERE, "films"), SEC = 13, CLIPS = JSON.parse(fs.readFileSync(path.join(DIR, "clips.json"), "utf8")), W = 810, H = 1440, FPS = 30;
export const DRAWN = fs.readdirSync(path.join(DIR, "places")).filter((f) => /^[a-z0-9-]+\.js$/.test(f)).map((f) => f.slice(0, -3)).sort();
export const PLACES = [...DRAWN, ...Object.keys(CLIPS)];
const base = () => ["kit3d.js", "film.html"].map((f) => fs.readFileSync(path.join(DIR, f))).join("");
export const film = (name) => path.join(FILMS, `${name}-${crypto.createHash("sha256").update(CLIPS[name] ? "1" + JSON.stringify({ ...CLIPS[name], means: 0 }) : base() + fs.readFileSync(path.join(DIR, "places", name + ".js"))).digest("hex").slice(0, 10)}.mp4`), missing = (names) => [...new Set(names)].filter((n) => !fs.existsSync(film(n)));
const need = () => createRequire(import.meta.url).resolve("three");
const open = async (srv, w, h) => { const b = await browser(true), p = await b.newPage(), errors = []; p.on("pageerror", (e) => errors.push(e.message)); await p.goto(`${srv.url}/athar/film.html?w=${w}&h=${h}`); await p.waitForFunction(() => window.ready); return { b, shot: async (n, t) => { const r = await p.evaluate(([n, t]) => window.view(n, t), [n, t]); if (errors.length) throw new Error(`place ${n}: ${errors[0]}`); return Buffer.from(r, "base64"); } }; };

/** Real footage: downloaded once, cut to a tall picture, a little slower, toned like the rest, forward then backward so that it never jumps. */
async function cut(name) {
  const c = CLIPS[name], url = c.url ?? `https://www.pexels.com/download/video/${c.pexels}/`, tmp = fs.mkdtempSync(path.join(os.tmpdir(), "clip-")), raw = path.join(tmp, "raw"), one = path.join(tmp, "one.mp4"), len = c.len ?? 8;
  try {
    let r; for (let i = 0; i < 4; i++) { r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0" } }).catch((e) => ({ status: e.message })); if (r.ok) break; await new Promise((ok) => setTimeout(ok, 2000 * 2 ** i)); } if (!r.ok) throw new Error(`footage ${name}: ${r.status}. Choose another one`);
    fs.writeFileSync(raw, Buffer.from(await r.arrayBuffer()));
    ff("-ss", c.start ?? 0, "-t", len, "-i", raw, "-an", "-vf", `setpts=1.2*(PTS-STARTPTS),fps=${FPS},scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H}:(iw-${W})*${(c.focus ?? 50) / 100}:(ih-${H})/2,eq=contrast=1.05:saturation=.8:brightness=-.02,colorbalance=rs=-.03:bs=.02:rh=.03:bh=-.03,format=yuv420p`, "-c:v", "libx264", "-preset", "veryfast", "-crf", 18, "-g", 15, one);
    fs.mkdirSync(FILMS, { recursive: true }); const half = path.join(tmp, "all.mp4"); ff("-i", one, "-filter_complex", "[0:v]split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1,loop=2:1000:0,trim=end_frame=" + SEC * FPS, "-c:v", "libx264", "-preset", "veryfast", "-crf", 19, "-g", 15, half); fs.copyFileSync(half, film(name));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
/** Films the places that are missing, on all the cores at once. */
export async function shoot(names) {
  const all = missing(names), real = all.filter((n) => CLIPS[n]), todo = all.filter((n) => !CLIPS[n]); for (let i = 0; i < real.length; i += 3) await Promise.all(real.slice(i, i + 3).map(cut)); if (!todo.length) return real; need(); fs.mkdirSync(FILMS, { recursive: true }); const srv = await serve({}), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "place-")), N = SEC * FPS, cores = os.cpus().length, step = Math.ceil(N / cores), Q = todo.flatMap((n) => Array.from({ length: cores }, (_, i) => [n, i, i * step, Math.min(N, (i + 1) * step)]));
  try {
    await Promise.all(Array.from({ length: cores }, async () => { const o = await open(srv, W, H); for (let q; (q = Q.shift());) { const [n, i, a, z] = q, f = spawn("ffmpeg", ["-nostdin", "-y", "-v", "error", "-f", "image2pipe", "-framerate", FPS, "-c:v", "mjpeg", "-i", "pipe:0", "-vf", "format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-g", "15", "-threads", "1", path.join(tmp, `${n}-${i}.mp4`)].map(String), { stdio: ["pipe", "ignore", "inherit"] }), end = new Promise((ok, no) => f.on("close", (c) => (c ? no(new Error("ffmpeg " + c)) : ok()))); for (let k = a; k < z; k++) if (!f.stdin.write(await o.shot(n, k / FPS))) await new Promise((r) => f.stdin.once("drain", r)); f.stdin.end(); await end; } await o.b.close(); }));
    for (const n of todo) { const l = path.join(tmp, n + ".txt"), done = path.join(tmp, n + ".mp4"); fs.writeFileSync(l, Array.from({ length: cores }, (_, i) => `file '${tmp}/${n}-${i}.mp4'`).join("\n")); ff("-f", "concat", "-safe", 0, "-i", l, "-c", "copy", done); fs.copyFileSync(done, film(n)); }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); srv.close(); }
  return all;
}
/** Only some frames of places that are not filmed yet: enough for a preview. list: [name, frame, file] */
export async function frames(list) {
  const Q = [...list].sort((a, b) => a[0].localeCompare(b[0])), srv = await serve({}), n = Math.min(4, Q.length), step = Math.ceil(Q.length / n);
  try { await Promise.all(Array.from({ length: n }, async (_, i) => { const o = await open(srv, W, H); for (const [name, k, f] of Q.slice(i * step, (i + 1) * step)) fs.writeFileSync(f, await o.shot(name, k / FPS)); await o.b.close(); })); } finally { srv.close(); }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , cmd = "look", list] = process.argv, names = list ? list.split(",") : cmd === "look" ? DRAWN : PLACES, bad = names.filter((n) => !PLACES.includes(n)), T0 = Date.now(); if (bad.length) { console.error(`no place "${bad[0]}": ${PLACES.join(", ")}`); process.exit(1); }
  if (cmd === "missing") console.log(JSON.stringify(missing(names)));
  else if (cmd === "film") { const made = await shoot(names); console.log(made.length ? `filmed ${made.join(", ")} in ${Math.round((Date.now() - T0) / 1000)} s` : "every place is already filmed"); }
  else { need(); fs.mkdirSync(FILMS, { recursive: true }); const srv = await serve({}), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "look-")), Q = names.map((n, i) => [n, i]); await Promise.all([1, 2, 3, 4].map(async () => { const o = await open(srv, 405, 720); for (let q; (q = Q.shift());) fs.writeFileSync(path.join(tmp, `${q[1]}.jpg`), await o.shot(q[0], 4)); await o.b.close(); })); const out = path.join(FILMS, "places.jpg"); ff("-i", path.join(tmp, "%d.jpg"), "-vf", `tile=${Math.min(6, names.length)}x${Math.ceil(names.length / 6)}:padding=6`, "-frames:v", 1, out); fs.rmSync(tmp, { recursive: true }); srv.close(); console.log(`${out}\n${names.join(", ")}`); }
}
