#!/usr/bin/env node
// edit.json -> video.mp4 (1080x1920, 30 fps, about -14 LUFS) + cover.jpg
//   node studio/render.mjs edit.json out/                the whole video on this machine
//   node studio/render.mjs edit.json out/ --lines        only the words with their time in the finished clip, to place the scenes
//   node studio/render.mjs edit.json out/ --check        checks the edit project and the layout of each scene
//   node studio/render.mjs edit.json out/ --stills       a sheet with one picture per scene, to look at before the real render
//   … --stills --at 1.2,1.4,1.6                       these moments instead (studio/motion.mjs makes a row of them)
//   node studio/render.mjs edit.json out/ --plan         length, places, and where the source is on screen (for pipeline/render.py)
//   node studio/render.mjs edit.json out/ --piece 2/8    one piece without sound, for one machine of many; then --join 8 puts them together
// The look is a web page: style/<name>/template.html. It gives window.setup(data), window.draw(seconds) and window.check(); nothing here knows about the design.
import { spawn } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { browser, ff, run, serve } from "./page.mjs"; import { CLIPS, film, frames as draw, missing, shoot } from "./places.mjs"; import { lines, scenes, seen, snap, timeline, verses } from "./plan.mjs"; import { mix } from "./sound.mjs";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), FPS = 30, [, , file, out] = process.argv, has = (k) => process.argv.includes("--" + k), val = (k) => process.argv[process.argv.indexOf("--" + k) + 1], say = (x) => console.log(JSON.stringify(x)), sheet = has("stills"), check = has("check");
if (!file || !out) { console.error("node studio/render.mjs edit.json out/ [--lines | --check | --stills]"); process.exit(1); }

const e = JSON.parse(fs.readFileSync(file)), here = path.dirname(path.resolve(file)), media = path.resolve(here, e.media), w = JSON.parse(fs.readFileSync(path.resolve(here, e.words)));
const style = path.join(ROOT, "style", (e.style ||= "athar")); if (!/^[\w-]+$/.test(e.style) || !fs.existsSync(path.join(style, "template.html"))) throw new Error(`no style "${e.style}"`);
const parts = e.parts?.length ? snap(e.parts, w.words, w.seconds) : [{ from: 0, to: w.seconds }], t = timeline(parts, w.words, e.fix), seconds = t.seconds, frames = Math.round(seconds * FPS);
if (seconds < 3 || seconds > 900) throw new Error(`the clip is ${seconds.toFixed(1)} s long: Instagram takes 3 s to 15 min`);
if (has("lines")) { const rows = lines(t.words, e.words_per_line, e.chars_per_line); console.log(`${seconds} s\n` + rows.map((l) => `${l.from.toFixed(2)}-${l.words.at(-1).to.toFixed(2)}  ${l.words.map((x) => x.text).join(" ")}`).join("\n")); process.exit(0); }
const picture = e.picture !== "New visuals" && /\.mp4$/.test(media), ASPECT = picture && fs.existsSync(media) ? Number(run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=/", media]).trim().split("\n")[0].split("/").reduce((a, b) => a / b)) : e.aspect ?? 9 / 16, plan = scenes(e.scenes, seconds, { footage: picture, band: picture ? e.band : undefined, look: e.look ?? "clean", burned: picture && e.burned, wide: ASPECT > 1, aspect: ASPECT, known: !picture || fs.existsSync(media) || !!e.aspect }), LATE = .7;
verses(plan, t.words, e);
// the words of a recitation never become captions: a verse is only shown from the verified text
const rows = plan.filter((s) => s.type === "verse").reduce((l, v) => l.flatMap((g) => [g.filter((w) => (w.from + w.to) / 2 < v.from), g.filter((w) => (w.from + w.to) / 2 > v.to)]), [t.words]).filter((g) => g.length).flatMap((g) => lines(g, e.words_per_line, e.chars_per_line));
// "say" on a hero: this short text instead of the words of the voice ("" for nothing)
const own = (s) => { const w = s.say.split(/\s+/).filter(Boolean), d = (s.to - s.from - .7) / Math.max(1, w.length); return w.map((text, i) => ({ text, from: s.from + .15 + i * d, to: s.from + .15 + (i + 1) * d })); };
// scenes where the words are written large and build up as they are said
for (const s of plan) if (!s.speaker && ["story", "letters", "warrior", "hero"].includes(s.type) || (s.type === "words" && s.place)) s.rows = lines(s.type === "hero" && s.say !== undefined ? own(s) : rows.flatMap((l) => l.words).filter((w) => (w.from + w.to) / 2 >= s.from && (w.from + w.to) / 2 < s.to), 6, s.type === "warrior" ? 27 : 32).map((l, i, all) => ({ ...l, to: all[i + 1] ? l.to : s.to }));
if (has("plan")) { say({ seconds, places: [...new Set(plan.map((s) => s.place).filter(Boolean))], footage: plan.filter(seen).map((s) => [s.from - .1, s.to + LATE]) }); process.exit(0); }

fs.mkdirSync(out, { recursive: true }); const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "clip-")), src = path.join(tmp, "f"), pl = path.join(tmp, "p"); fs.mkdirSync(src); fs.mkdirSync(pl);
const [part, of] = has("piece") ? val("piece").split("/").map(Number) : [0, 1], F0 = Math.round((frames * part) / of), F1 = Math.round((frames * (part + 1)) / of), some = plan.length <= 30 ? plan : plan.filter((_, i) => i % Math.ceil(plan.length / 30) === 0), wanted = has("at") ? val("at").split(",").map((x) => Math.min(frames - 1, Math.round(x * FPS))) : (sheet ? some : check ? plan : []).map((s) => Math.min(frames - 1, Math.round((s.from + (s.to - s.from) * .8) * FPS))), cover = Math.min(frames - 1, Math.max(0, Math.round((e.cover_at ?? 1) * FPS)));
const name = (i) => String(i).padStart(6, "0") + ".jpg", shown = (i) => plan.some((s) => seen(s) && i / FPS >= s.from - .1 && i / FPS <= s.to + LATE);

/** The frames of the source, only where a scene shows them. */
function source(list) {
  if (!picture) return; let at = 0;
  for (const p of parts) {
    const n0 = Math.round(at * FPS), n1 = Math.round((at + p.to - p.from) * FPS), cut = (a, n) => ff("-ss", p.from + (a - n0) / FPS, "-i", media, "-frames:v", n, "-vf", `fps=${FPS}`, "-q:v", 2, "-start_number", a, path.join(src, "%06d.jpg")); at += p.to - p.from;
    if (list) for (const f of list) { if (f >= n0 && f < n1 && shown(f)) cut(f, 1); } else for (const s of plan.filter(seen)) { const a = Math.max(n0, F0, Math.floor((s.from - .1) * FPS)), z = Math.min(n1, F1, Math.ceil((s.to + LATE) * FPS)); if (z > a) cut(a, z - a); }
  }
  let last = null; if (!list) for (let i = F0; i < F1; i++) { const f = path.join(src, name(i)); if (fs.existsSync(f)) last = f; else if (last && shown(i)) fs.copyFileSync(last, f); } // the end of a source can miss a frame
}
/** The frames of the filmed places that this piece needs. */
async function places(list) {
  const need = {}; for (const s of plan) if (s.place) for (const i of list ?? [Math.max(F0, Math.round(s.from * FPS)), Math.min(F1, Math.round((s.to + LATE) * FPS))]) { const k = i - Math.round(s.from * FPS); if (list ? k >= 0 && i <= (s.to + LATE) * FPS : s.from * FPS < F1 && (s.to + LATE) * FPS > F0) (need[s.place] ??= []).push(k); }
  await shoot(Object.keys(need).filter((n) => CLIPS[n])); const now = list ? missing(Object.keys(need)) : []; for (const n in need) fs.mkdirSync(path.join(pl, n));
  if (list) await draw(now.flatMap((n) => [...new Set(need[n])].map((k) => [n, Math.min(k, 389), path.join(pl, n, String(Math.min(k, 389) + 1).padStart(4, "0") + ".jpg")]))); else await shoot(Object.keys(need));
  for (const [n, ks] of Object.entries(need)) if (!now.includes(n)) { const d = path.join(pl, n), a = Math.max(0, Math.min(...ks) - 2), z = Math.min(389, Math.max(...ks) + 2); ff("-ss", a / FPS, "-i", film(n), "-frames:v", z - a + 1, "-q:v", 2, "-start_number", a + 1, path.join(d, "%04d.jpg")); }
}
let srv; const all = [], data = { ...e, burned: picture ? e.burned : undefined, band: picture ? e.band : undefined, aspect: ASPECT, media: undefined, scenes: plan, words: t.words, lines: rows, seconds, fps: FPS, picture, rtl: /[\u0590-\u08ff]/.test(t.words.map((x) => x.text).join("")) };
async function open() {
  const b = await browser(plan.some((s) => s.type === "hero")), p = await b.newPage({ viewport: { width: 1080, height: 1920 } }), errors = []; all.push(b); p.on("pageerror", (x) => errors.push(x.message)); await p.route("**/*", (r) => (new URL(r.request().url()).hostname === "127.0.0.1" || r.request().url().startsWith("data:") ? r.continue() : r.abort()));
  await p.goto(`${srv.url}/${e.style}/template.html`); await p.waitForFunction(() => window.ready, null, { timeout: 15000 }).catch((x) => { throw new Error("page: " + (errors[0] ?? x.message)); }); await p.evaluate(async (d) => { await window.setup(d); await document.fonts.ready; }, data);
  const go = async (i) => { await p.evaluate((s) => window.draw(s), i / FPS); if (errors.length) throw new Error("page: " + errors[0]); }; return { check: async (i) => { await go(i); return p.evaluate(() => window.check()); }, shot: async (i, quality = 95) => { await go(i); return p.screenshot({ type: "jpeg", quality }); } };
}
const encode = (to) => spawn("ffmpeg", ["-nostdin", "-y", "-v", "error", "-f", "image2pipe", "-framerate", FPS, "-c:v", "mjpeg", "-i", "pipe:3", "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-maxrate", "18M", "-bufsize", "30M", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-g", 60, "-threads", 1, to].map(String), { stdio: ["ignore", "ignore", "pipe", "pipe"] });
/** Draws frames a to z into one file. */
async function slice(a, z, to) {
  const p = await open(), f = encode(to); let err = "", dead; f.stderr.on("data", (d) => (err += d)); f.stdio[3].on("error", () => {}); const end = new Promise((ok, no) => f.on("close", (c) => (c ? no(new Error("ffmpeg: " + err.slice(-400))) : ok()))); end.catch((x) => (dead = x));
  for (let i = a; i < z; i++) { if (dead) throw dead; if (!f.stdio[3].write(await p.shot(i))) await Promise.race([new Promise((r) => f.stdio[3].once("drain", r)), end]); } f.stdio[3].end(); await end;
}
const join = (list, to, ...sound) => { const l = path.join(tmp, "l.txt"); fs.writeFileSync(l, list.map((f) => `file '${path.resolve(f)}'`).join("\n")); ff("-f", "concat", "-safe", 0, "-i", l, ...sound, "-c:v", "copy", ...(sound.length ? ["-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "256k", "-t", (frames / FPS).toFixed(3)] : []), "-movflags", "+faststart", to); };
try {
  srv = await serve({ "/frames/": src, "/places/": pl }); const video = path.join(out, "video.mp4");
  if (sheet || check) {
    source(wanted); await places(wanted); const p = await open(), bad = []; let n = 0;
    for (const i of wanted) { if (sheet) fs.writeFileSync(path.join(tmp, `s${n++}.jpg`), await p.shot(i, 85)); for (const x of await p.check(i)) bad.push(`at ${(i / FPS).toFixed(1)} s: ${x}`); }
    if (sheet) ff("-i", path.join(tmp, "s%d.jpg"), "-vf", `scale=360:-1,tile=${Math.min(has("at") ? 8 : 6, n)}x${Math.ceil(n / (has("at") ? 8 : 6))}:padding=8:color=gray`, "-frames:v", 1, path.join(out, "sheet.jpg")); else if (bad.length) throw new Error("layout to correct:\n- " + bad.join("\n- "));
    say({ seconds, scenes: plan.length, ...(sheet && { sheet: path.join(out, "sheet.jpg"), layout: bad.length ? bad : "clean", places: plan.map((s) => s.place ?? s.type) }) });
  } else {
    if (!has("join")) {
      source(); await places(); const n = Math.max(1, Math.min(os.cpus().length, Math.ceil((F1 - F0) / 45))), files = Array.from({ length: n }, (_, i) => path.join(tmp, `v${i}.mp4`)), at = (i) => F0 + Math.round(((F1 - F0) * i) / n);
      await Promise.all(files.map((f, i) => slice(at(i), at(i + 1), f))); join(files, has("piece") ? path.join(out, `piece-${part}.mp4`) : path.join(tmp, "all.mp4"));
      if (cover >= F0 && cover < F1) fs.writeFileSync(path.join(out, "cover.jpg"), await (await open()).shot(cover, 92));
      await Promise.all(all.splice(0).map((b) => b.close().catch(() => {}))); // their memory is needed for the sound
    }
    if (!has("piece")) {
      const wav = path.join(tmp, "sound.wav"), s = mix({ media, parts, plan, words: w.words, seconds, hum: e.hum, hum_file: e.hum_file, hum_muffled: e.hum_muffled, quiet: e.quiet, out: wav, tmp });
      join(has("join") ? Array.from({ length: +val("join") }, (_, i) => path.join(out, `piece-${i}.mp4`)) : [path.join(tmp, "all.mp4")], video, "-i", wav); say({ video, seconds, frames, ...s });
    }
  }
} finally { await Promise.all(all.map((b) => b.close().catch(() => {}))); srv?.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
