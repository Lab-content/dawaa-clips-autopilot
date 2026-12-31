// The sound of a clip: the original voice, exactly as recorded, with short recorded sounds on what appears and, if the source is silent behind the voice, a soft hum. Never music.
import { spawnSync } from "node:child_process"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { ff, run } from "./page.mjs"; import { sounds } from "./plan.mjs"; import { muffle } from "./muffle.mjs";
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "sfx"), SR = 48000, BED = 10 ** (-23 / 20), /* the hum is heard in the pauses, about 10 dB under the voice */ GAIN = { open: .3, page: .6, pop: .45, tick: .5, drip: .7, draw: .5, land: .45, card: .6, count: .35, chime: .3, latch: .5, key: .5 };
const pcm = (file, rate, ch, ...a) => { const r = spawnSync("ffmpeg", ["-nostdin", "-v", "error", "-i", file, ...a, "-ac", ch, "-ar", rate, "-f", "f32le", "-"].map(String), { maxBuffer: 1 << 30 }); if (r.status) throw new Error("ffmpeg: " + String(r.stderr).slice(-300)); return new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.length)); };

/** Is there already something behind the voice? Compares the pauses with the words. null when there are not enough pauses to know. */
export function background(media, words) {
  const x = pcm(media, 8000, 1, "-vn", "-t", 1200), W = 400, level = (a, b) => { const out = []; for (let i = Math.ceil(a * 8000); i + W <= Math.min(x.length, b * 8000); i += W) { let s = 0; for (let k = i; k < i + W; k++) s += x[k] * x[k]; out.push(10 * Math.log10(s / W + 1e-10)); } return out; }, at = (l, q) => l.sort((a, b) => a - b)[Math.floor(l.length * q)];
  const voice = words.flatMap(([a, b]) => level(a, b)), pause = words.slice(1).flatMap(([a], i) => (a - words[i][1] > .45 ? level(words[i][1] + .25, a - .08) : [])); if (pause.length < 12 || !voice.length) return null; return at(pause, .4) > at(voice, .6) - 30;
}

/** The stretch of a long nasheed that fits the clip: steady singing, no silent opening, and it starts where the voice breathes. x: stereo. */
export function stretch(x, rate, seconds) {
  const n = Math.floor(x.length / 2 / rate), need = Math.ceil(seconds) + 1; if (n <= need) return 0;
  const db = Array.from({ length: n }, (_, s) => { let e = 0; for (let i = s * rate * 2; i < (s + 1) * rate * 2; i += 8) e += x[i] * x[i]; return Math.max(-60, 10 * Math.log10(e / (rate / 4) + 1e-9)); });
  let best = -1e9, at = 0; for (let s = 0; s + need <= n; s++) { const w = db.slice(s, s + need), m = w.reduce((a, v) => a + v, 0) / need, d = Math.sqrt(w.reduce((a, v) => a + (v - m) ** 2, 0) / need), score = m - 1.5 * d; if (score > best + .3) { best = score; at = s; } }
  for (let s = Math.max(0, at - 4), low = 1e9; s <= at; s++) if (db[s] < low) { low = db[s]; best = s; } return Math.max(0, Math.min(best, n - need));
}

/** hum: true, false, or undefined to decide by listening. quiet: moments with nothing but the voice, for example a recitation. */
export function mix({ media, parts, plan, words, seconds, hum, hum_file, hum_muffled, quiet = [], out, tmp }) {
  const cut = parts.map((p, i) => `[0:a]atrim=${p.from}:${p.to},asetpts=PTS-STARTPTS,afade=t=in:d=0.015,afade=t=out:st=${Math.max(0, p.to - p.from - .015)}:d=0.015[a${i}]`).join(";") + `;${parts.map((_, i) => `[a${i}]`).join("")}concat=n=${parts.length}:v=0:a=1`, voice = path.join(tmp, "voice.wav");
  const m = JSON.parse(run("ffmpeg", ["-nostdin", "-hide_banner", "-i", media, "-filter_complex", cut + ",loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-vn", /* or all the pictures of a long source wait in memory */ "-f", "null", "-"]).match(/\{[^{}]*"input_i"[^{}]*\}/)[0]);
  ff("-i", media, "-filter_complex", cut + `,loudnorm=I=-14:TP=-1.5:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset},aresample=${SR}`, "-ac", 2, voice);
  const silent = [...quiet.map(([a, b]) => [a, b]), ...plan.filter((s) => s.type === "verse").map((s) => [s.from, s.to])], open = (t) => silent.every(([a, b]) => t < a || t > b), N = Math.ceil(seconds * SR), raw = (a, f) => { fs.writeFileSync(path.join(tmp, f), Buffer.from(a.buffer)); return ["-f", "f32le", "-ar", SR, "-ac", 2, "-i", path.join(tmp, f)]; };
  const fx = new Float32Array(N * 2), events = sounds(plan).filter((e) => open(e.t) && fs.existsSync(path.join(DIR, e.name + ".ogg"))), kept = {}; for (const e of events) { const s = (kept[e.name] ??= pcm(path.join(DIR, e.name + ".ogg"), SR, 1)), g = GAIN[e.name] ?? .5, o = Math.max(0, Math.round(e.t * SR)); for (let i = 0; i < s.length && o + i < N; i++) { fx[(o + i) * 2] += s[i] * g; fx[(o + i) * 2 + 1] += s[i] * g; } }
  const behind = hum === undefined ? background(media, words) : null, soft = hum ?? behind === false, bed = new Float32Array(N * 2);
  if (soft) { const all = pcm(hum_file ?? path.join(DIR, "hum.ogg"), SR, 2, "-vn", ...(hum_file ? ["-af", hum_muffled ? "highpass=f=70" : muffle()] : [])), first = hum_file ? stretch(all, SR, seconds) * SR * 2 : 0, h = all.subarray(first, Math.min(all.length, first + (N + SR * 3) * 2)), n = h.length / 2, X = hum_file && n < N ? Math.min(SR * 3, n >> 2) : 0, /* a short one starts again under its own end */ loud = BED / Math.sqrt(h.reduce((a, v) => a + v * v, 0) / h.length); let g = 0; for (let i = 0; i < N; i++) { const t = i / SR, to = !silent.some(([a, b]) => t > a - 1.4 && t < b + .4) && t < seconds - 2 ? loud : 0; g += (to - g) / (SR * .55); for (const c of [0, 1]) { const k = i < n ? i : X + ((i - n) % (n - X)), left = n - k; bed[i * 2 + c] = (left <= X ? h[k * 2 + c] * Math.sqrt(left / X) + h[(X - left) * 2 + c] * Math.sqrt(1 - left / X) : h[k * 2 + c]) * g; } } }
  ff("-i", voice, ...raw(fx, "fx.f32"), ...raw(bed, "bed.f32"), "-filter_complex", "[0:a]asplit=3[v][k1][k2];[1:a][k1]sidechaincompress=threshold=0.04:ratio=2:attack=10:release=300[s];[2:a][k2]sidechaincompress=threshold=0.05:ratio=1.6:attack=40:release=600[b];[v][s][b]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.84:level=false,aresample=48000", "-t", seconds, out);
  return { sounds: events.length, hum: soft, behind };
}
