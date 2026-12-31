#!/usr/bin/env node
// The Qur'an, letter by letter from a verified copy (Tanzil, Uthmani 1.1), never from a transcription and never typed by hand.
//   node studio/quran.mjs 2:255            the ayah, its reference, and the number of each word (for "words": [from, to])
//   node studio/quran.mjs find words.json  the ayat that are recited in a source, with their time
import { createHash } from "node:crypto"; import fs from "node:fs"; import { fileURLToPath } from "node:url";
const DIR = new URL("../style/quran/", import.meta.url), HASH = { "uthmani.txt": "6933e133dd56db778c801bf738848454e43648105a151e8d84d86a7cae39ec5f", "simple-clean.txt": "228df2a717671aeb9d2ff573002bd28d6b3f973f4bc7153554e3a81663d67610" };
function read(name) {
  const raw = fs.readFileSync(new URL(name, DIR));
  if (createHash("sha256").update(raw).digest("hex") !== HASH[name]) throw new Error(`style/quran/${name} is not the verified text any more: take it back from git, nothing is rendered with a changed Qur'an`);
  const out = new Map();
  for (const l of raw.toString("utf8").split("\n")) { const m = /^(\d+)\|(\d+)\|(.+?)\r?$/.exec(l); if (!m) continue; let w = m[3].split(" "); if (m[2] === "1" && m[1] !== "1" && m[1] !== "9") w = w.slice(4); /* the basmala written before a sura is not its first ayah */ out.set(`${m[1]}:${m[2]}`, w.join(" ")); }
  if (out.size !== 6236) throw new Error(`style/quran/${name}: ${out.size} ayat instead of 6236`);
  return out;
}
export const TEXT = read("uthmani.txt"), SURAS = JSON.parse(fs.readFileSync(new URL("suras.json", DIR), "utf8")).suras;
const digits = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]), sign = /^[\u06D6-\u06ED]$/;

/** "2:255" or "2:255-256", and `words: [1, 7]` for a passage of it -> the exact text and where it stands. */
export function ayah(key, part) {
  const m = /^(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?$/.exec(String(key).trim()), s = m && SURAS[m[1] - 1], a = m && +m[2], b = m && +(m[3] ?? m[2]);
  if (!s || !a || b < a || b > s[2]) throw new Error(`no ayah "${key}": write it like "2:255" or "2:255-256"`);
  const words = []; for (let n = a; n <= b; n++) { for (const w of TEXT.get(`${m[1]}:${n}`).split(" ")) if (sign.test(w) && words.length) words[words.length - 1] += " " + w; else words.push(w); if (b > a || !part) words[words.length - 1] += `\u00a0${b > a ? digits(n) : ""}`.trimEnd(); }
  const [f, t] = part ?? [1, words.length];
  if (!Number.isInteger(f) || !Number.isInteger(t) || f < 1 || t < f || t > words.length) throw new Error(`${key} has ${words.length} words: "words" is [first, last]`);
  const whole = f === 1 && t === words.length, no = a === b ? digits(a) : `${digits(a)}-${digits(b)}`;
  return { key: `${m[1]}:${a}-${b}`, words: words.slice(f - 1, t), text: words.slice(f - 1, t).join(" "), whole, ar: `سورة ${s[0]}، ${whole ? "" : "من "}${a === b ? "الآية" : "الآيات"} ${no}`, en: `Qur'an ${m[1]}:${a}${a === b ? "" : `-${b}`}, ${s[1]}${whole ? "" : " (part)"}`, sura: +m[1], from: a, to: b };
}
/** {{2:153}} or {{2:153 1-4}} in a caption becomes the exact text with its reference. */
export const expand = (t) => String(t).replace(/\{\{\s*([\d:-]+)(?:\s+(\d+)-(\d+))?\s*\}\}/g, (_, k, f, l) => { const a = ayah(k, f ? [+f, +l] : undefined); return `﴿${a.text}﴾ [${SURAS[a.sura - 1][0]}: ${a.from === a.to ? a.from : `${a.from}-${a.to}`}]`; });

// ---- finding: only to know which ayah is recited. The text shown always comes from ayah().
export const clean = (w) => w.normalize("NFKD").replace(/[^\u0621-\u064A\u0671]/g, "").replace(/[\u0640\u0653-\u0655]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[ءؤئ]/g, "");
let simple; /** The plain words of an ayah or a passage. */
export const plain = (key) => { simple ??= read("simple-clean.txt"); const [, s, a, b] = /^(\d+):(\d+)-(\d+)$/.exec(key), out = new Set(); for (let n = +a; n <= +b; n++) for (const w of simple.get(`${s}:${n}`).split(" ")) out.add(clean(w)); return out; };
let index; function build() {
  const all = [], grams = new Map(); for (const [k, t] of read("simple-clean.txt")) for (const w of t.split(" ")) { const p = clean(w); if (p) all.push([p, k]); }
  all.forEach((_, i) => { if (i + 2 < all.length) { const g = all[i][0] + " " + all[i + 1][0] + " " + all[i + 2][0]; (grams.get(g) ?? grams.set(g, []).get(g)).push(i); } }); return (index = { all, grams });
}
const COMMON = ["بسم الله الرحمن الرحيم الحمد لله رب العالمين", "له الملك وله الحمد وهو علي كل شي قدير", "له الملك وله الحمد يحيي ويميت وهو علي كل شي قدير", "بسم الله الرحمن الرحيم", "الحمد لله رب العالمين", "لا اله الا الله", "لا اله الا هو", "ان شاء الله", "الله الرحمن الرحيم", "علي كل شي قدير", "وهو علي كل شي قدير"].map((s) => s.split(" ").map(clean).join(" "));
/** Runs of words that are in the Qur'an: [{ first, last, ayah, said }], first and last are positions in `list`. A word heard wrong here and there does not hide a verse. */
export function find(list) {
  const { all, grams } = index ?? build(), said = []; list.forEach((w, i) => { for (const p of String(w).split(/\s+/).map(clean)) if (p) said.push([p, i]); });
  const runs = new Map(), hits = [];
  for (let i = 0; i + 2 < said.length; i++) for (const p of grams.get(said[i][0] + " " + said[i + 1][0] + " " + said[i + 2][0]) ?? []) {
    let r; for (const d of [0, 1, -1, 2, -2]) if ((r = runs.get(p - i + d)) && i - r.end <= 6 && p > r.q) break; else r = null; // one or two words missing or added
    if (r) { for (let k = 0; k < 3; k++) r.same.add(i + k); r.end = i + 2; r.q = p; runs.set(p - i, r); } else runs.set(p - i, { start: i, end: i + 2, p, q: p, same: new Set([i, i + 1, i + 2]) }), hits.push(runs.get(p - i));
  }
  const good = hits.filter((r) => { const t = said.slice(r.start, r.end + 1).map((x) => x[0]).join(" "); return r.same.size >= 4 && !COMMON.some((c) => c.includes(t)); }).sort((a, b) => b.same.size - a.same.size), out = [];
  for (const r of good) { const first = said[r.start][1], last = said[r.end][1]; if (out.some((o) => first <= o.last && last >= o.first)) continue; const a = all[r.p][1], b = all[Math.min(all.length - 1, r.q + 2)][1]; out.push({ first, last, ayah: a.split(":")[0] === b.split(":")[0] && a !== b ? `${a}-${b.split(":")[1]}` : a, said: list.slice(first, last + 1).join(" ") }); }
  return out.sort((a, b) => a.first - b.first);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , a, b] = process.argv;
  try {
    if (a === "find") { const w = JSON.parse(fs.readFileSync(b, "utf8")).words, h = find(w.map((x) => x[2])); console.log(h.length ? h.map((x) => `${w[x.first][0].toFixed(1)}-${w[x.last][1].toFixed(1)} s  ${x.ayah}`).join("\n") : "no ayah found: listen for a short one anyway"); }
    else if (a === "expand") process.stdout.write(expand(fs.readFileSync(0, "utf8")));
    else if (a) { const v = ayah(a); console.log(`${v.text}\n${v.ar}  |  ${v.en}\n${v.words.map((x, i) => `${i + 1} ${x}`).join("   ")}`); }
    else throw new Error("give an ayah like 2:255, or: find words.json");
  } catch (e) { console.error("quran: " + e.message); process.exit(1); }
}
