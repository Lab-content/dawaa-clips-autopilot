#!/usr/bin/env node
// edit.json -> video.mp4 (1080x1920, 30 fps, original sound at -14 LUFS) + cover.jpg
//   node studio/render.mjs edit.json out/            the whole video
//   node studio/render.mjs edit.json out/ --stills   only a sheet of 9 pictures, to look at before the real render
// The look is a web page: style/<name>/template.html. It gives window.setup(data) and window.draw(seconds); nothing in this file knows about the design.
import { spawn, spawnSync } from "node:child_process"; import fs from "node:fs"; import http from "node:http"; import os from "node:os"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
import { lines, snap, timeline } from "./plan.mjs";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), FPS = 30, [, , file, out] = process.argv, stills = process.argv.includes("--stills");
if (!file || !out) { console.error("node studio/render.mjs edit.json out/ [--stills]"); process.exit(1); }
const { chromium } = createRequire(import.meta.url)("playwright");
const run = (cmd, a) => { const r = spawnSync(cmd, a, { encoding: "utf8", maxBuffer: 1 << 28 }); if (r.status) throw new Error(`${cmd}: ${r.stderr.slice(-500)}`); return r.stdout + r.stderr; };

const e = JSON.parse(fs.readFileSync(file)), here = path.dirname(path.resolve(file)), media = path.resolve(here, e.media), w = JSON.parse(fs.readFileSync(path.resolve(here, e.words)));
const style = path.join(ROOT, "style", e.style || "starter"); if (!/^[\w-]+$/.test(e.style || "starter") || !fs.existsSync(path.join(style, "template.html"))) throw new Error(`no style "${e.style}"`);
const parts = e.parts?.length ? snap(e.parts, w.words, w.seconds) : [{ from: 0, to: w.seconds }], t = timeline(parts, w.words, e.fix), seconds = t.seconds, frames = Math.round(seconds * FPS);
if (seconds < 3 || seconds > 900) throw new Error(`the clip is ${seconds.toFixed(1)} s long: Instagram takes 3 s to 15 min`);
fs.mkdirSync(out, { recursive: true }); const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "clip-")), wanted = stills ? Array.from({ length: 9 }, (_, i) => Math.round((i + .5) / 9 * frames)) : null;
try {
  // sound: the original, only cut, levelled, and with 15 ms fades so a cut never clicks
  const cut = parts.map((p, i) => `[0:a]atrim=${p.from}:${p.to},asetpts=PTS-STARTPTS,afade=t=in:d=0.015,afade=t=out:st=${Math.max(0, p.to - p.from - .015)}:d=0.015[a${i}]`).join(";") + `;${parts.map((_, i) => `[a${i}]`).join("")}concat=n=${parts.length}:v=0:a=1`;
  const wav = path.join(tmp, "a.wav");
  if (!stills) {
    const m = JSON.parse(run("ffmpeg", ["-nostdin", "-hide_banner", "-i", media, "-filter_complex", cut + ",loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"]).match(/\{[^{}]*"input_i"[^{}]*\}/)[0]);
    run("ffmpeg", ["-nostdin", "-y", "-v", "error", "-i", media, "-filter_complex", cut + `,loudnorm=I=-14:TP=-1.5:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset},aresample=48000`, "-ac", "2", wav]);
  }
  // picture of the source, one file per frame, so the template can put it anywhere
  const picture = e.picture !== "New visuals" && /\.mp4$/.test(media), src = path.join(tmp, "f"); fs.mkdirSync(src);
  if (picture) {
    const jobs = []; let at = 0;
    for (const p of parts) { const n0 = Math.round(at * FPS), n1 = Math.round((at + p.to - p.from) * FPS); at += p.to - p.from;
      if (!stills) jobs.push(["-ss", p.from, "-i", media, "-frames:v", n1 - n0, "-vf", `fps=${FPS}`, "-q:v", "2", "-start_number", n0, path.join(src, "%06d.jpg")]);
      else for (const f of wanted) if (f >= n0 && f < n1) jobs.push(["-ss", p.from + (f - n0) / FPS, "-i", media, "-frames:v", 1, "-q:v", "2", path.join(src, String(f).padStart(6, "0") + ".jpg")]); }
    for (const j of jobs) run("ffmpeg", ["-nostdin", "-y", "-v", "error", ...j.map(String)]);
    if (!stills) for (let i = 0, last = null; i < frames; i++) { const f = path.join(src, String(i).padStart(6, "0") + ".jpg"); if (fs.existsSync(f)) last = f; else if (last) fs.copyFileSync(last, f); } // the end of a source can miss a frame
  }
  // the template is served locally: style files, fonts and source frames, nothing else
  const TYPE = { ".html": "text/html", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".js": "text/javascript", ".css": "text/css" };
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, "http://x").pathname), base = u.startsWith("/frames/") ? src : path.join(ROOT, "style"), f = path.normalize(path.join(base, u.startsWith("/frames/") ? u.slice(8) : u));
    if (!f.startsWith(base + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPE[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const data = { ...e, media: undefined, words: t.words, lines: lines(t.words, e.words_per_line, e.chars_per_line), seconds, fps: FPS, picture, rtl: /[\u0590-\u08ff]/.test(t.words.map((x) => x.text).join("")) };
  const b = await chromium.launch(fs.existsSync("/opt/pw-browsers/chromium") ? { executablePath: "/opt/pw-browsers/chromium" } : {});
  const open = async () => { const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on("pageerror", (x) => { throw x; });
    await p.route("**/*", (r) => (new URL(r.request().url()).hostname === "127.0.0.1" || r.request().url().startsWith("data:") ? r.continue() : r.abort()));
    await p.goto(`http://127.0.0.1:${srv.address().port}/${e.style || "starter"}/template.html`); await p.evaluate(async (d) => { await window.setup(d); await document.fonts.ready; }, data); return p; };
  const shot = async (p, i, q = 95) => { await p.evaluate(async ([s, f]) => { const im = document.getElementById("source"); if (im && window.PICTURE !== false) { im.src = `/frames/${String(f).padStart(6, "0")}.jpg`; await im.decode().catch(() => {}); } await window.draw(s); }, [i / FPS, picture ? i : -1]); return p.screenshot({ type: "jpeg", quality: q }); };
  if (stills) {
    const p = await open(); let n = 0; for (const i of wanted) fs.writeFileSync(path.join(tmp, `s${n++}.jpg`), await shot(p, i, 85));
    run("ffmpeg", ["-nostdin", "-y", "-v", "error", "-i", path.join(tmp, "s%d.jpg"), "-vf", "scale=400:-1,tile=5x2:padding=8:color=gray", "-frames:v", "1", path.join(out, "sheet.jpg")]); console.log(JSON.stringify({ sheet: path.join(out, "sheet.jpg"), seconds, parts }));
  } else {
    const N = Math.max(1, Math.min(os.cpus().length, Math.ceil(frames / 60))), pages = await Promise.all(Array.from({ length: N }, open));
    const ff = spawn("ffmpeg", ["-nostdin", "-y", "-v", "error", "-f", "image2pipe", "-framerate", FPS, "-c:v", "mjpeg", "-i", "pipe:3", "-i", wav, "-map", "0:v", "-map", "1:a", "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-maxrate", "18M", "-bufsize", "30M", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
      "-c:a", "aac", "-b:a", "256k", "-t", (frames / FPS).toFixed(3), "-movflags", "+faststart", path.join(out, "video.mp4")].map(String), { stdio: ["ignore", "ignore", "pipe", "pipe"] });
    let err = ""; ff.stderr.on("data", (d) => (err += d)); const end = new Promise((ok, no) => ff.on("close", (c) => (c ? no(new Error("ffmpeg: " + err.slice(-400))) : ok()))); ff.stdio[3].on("error", () => {});
    for (let i = 0; i < frames; i += N) for (const s of await Promise.all(pages.slice(0, frames - i).map((p, k) => shot(p, i + k)))) if (!ff.stdio[3].write(s)) await Promise.race([new Promise((r) => ff.stdio[3].once("drain", r)), end]);
    ff.stdio[3].end(); await end;
    fs.writeFileSync(path.join(out, "cover.jpg"), await shot(pages[0], Math.min(frames - 1, Math.max(0, Math.round((e.cover_at ?? 1) * FPS))), 92)); console.log(JSON.stringify({ video: path.join(out, "video.mp4"), seconds, frames }));
  }
  await b.close(); srv.close();
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
