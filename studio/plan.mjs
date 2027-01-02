// Pure calculations of an edit: where the cuts really fall and when each word is said in the finished clip.
import fs from "node:fs"; import { ART as DRAWINGS } from "../style/athar/art.js";
import { DOES, POSES, THINGS, TONE } from "../style/athar/story.js"; import { SHOTS, SKIES } from "../style/athar/warrior.js"; import { ayah, clean, find, plain } from "./quran.mjs";
const PAD = 0.12;

/** Moves each cut into the silence around the words, so no word is ever cut in half. */
export function snap(parts, words, total) {
  return parts.map(({ from, to }) => {
    if (!(to > from)) throw new Error(`a part goes from ${from} to ${to}`);
    const inside = words.filter((w) => (w[0] + w[1]) / 2 >= from && (w[0] + w[1]) / 2 <= to);
    if (!inside.length) return { from: Math.max(0, from), to: Math.min(total, to) };
    const first = inside[0], last = inside.at(-1), before = words[words.indexOf(first) - 1], after = words[words.indexOf(last) + 1];
    // half of the silence at most, so the neighbour word is not heard
    return { from: Math.max(0, first[0] - Math.min(PAD, before ? Math.max(0, first[0] - before[1]) / 2 : PAD)), to: Math.min(total, last[1] + Math.min(PAD * 2, after ? Math.max(0, after[0] - last[1]) / 2 : PAD * 2)) };
  });
}

/** Words with their time in the finished clip. `fix` corrects words the transcription heard wrong: { "wrong": "right" }, or only beside another word: { "two wrong": "two right" }. */
export function timeline(parts, words, fix = {}) {
  let out = []; let at = 0;
  for (const p of parts) {
    for (const [a, b, w] of words) if ((a + b) / 2 >= p.from && (a + b) / 2 <= p.to) out.push({ from: +(at + Math.max(0, a - p.from)).toFixed(3), to: +(at + Math.min(p.to, b) - p.from).toFixed(3), text: fix[w] ?? w });
    at += p.to - p.from;
  }
  for (const [a, b] of Object.entries(fix)) { const A = a.split(" "), B = b.split(" "); if (A.length < 2) continue; if (A.length !== B.length) throw new Error(`fix "${a}": as many words on each side`); const raw = words.filter(([x, y]) => parts.some((p) => (x + y) / 2 >= p.from && (x + y) / 2 <= p.to)).map((x) => x[2]); if (raw.length === out.length) for (let i = 0; i + A.length <= raw.length; i++) if (A.every((x, k) => raw[i + k] === x)) B.forEach((x, k) => (out[i + k].text = x)); }
  // the salutation is written with its own sign
  const S = ["صلي", "الله", "عليه", "وسلم"]; for (let i = 0; i + 3 < out.length; i++) if (S.every((x, k) => clean(out[i + k].text) === x)) out.splice(i, 4, { from: out[i].from, to: out[i + 3].to, text: "ﷺ" + (/[.،,!؟]$/.exec(out[i + 3].text)?.[0] ?? "") });
  return { words: out, seconds: +at.toFixed(3) };
}

/** Short groups of words for the screen: cut at a pause, at the end of a sentence, or when the line is full. */
export function lines(words, max = 3, chars = 22) {
  const out = []; let cur = [];
  words.forEach((w, i) => {
    cur.push(w); const next = words[i + 1], size = cur.map((x) => x.text).join(" ").length;
    if (!next || cur.length >= max || size + 1 + next.text.length > chars || next.from - w.to > 0.45 || /[.!?؟،,;:…]$/.test(w.text)) { out.push({ from: cur[0].from, to: next ? Math.min(next.from, w.to + 0.6) : w.to + 0.4, words: cur }); cur = []; }
  });
  return out;
}

const DIR = new URL("../style/athar/", import.meta.url), files = (d) => fs.readdirSync(new URL(d + "/", DIR)).filter((f) => /^[a-z0-9-]+\.js$/.test(f)).map((f) => f.slice(0, -3)).sort();
const REAL = Object.keys(JSON.parse(fs.readFileSync(new URL("clips.json", DIR), "utf8")));
export const HEROES = JSON.parse(fs.readFileSync(new URL("heroes.json", DIR), "utf8")), HERO_NEEDS = { coin: ["faces"], load: ["labels"], word: ["text"] };
export const LOOKS = ["clean", "speaker", "story", "cinema", "letters", "warrior"], ART = Object.keys(DRAWINGS), DRAWN = files("places"), PLACES = [...DRAWN, ...REAL], PARTS = Object.fromEntries(await Promise.all(files("parts").map(async (f) => [f, (await import(new URL(`parts/${f}.js`, DIR))).default])));
const NEEDS = { words: [], footage: [], quote: ["text"], verse: ["ayah"], hadith: ["text", "ref", "source"], art: ["art"], list: ["items"], number: ["number", "label"], versus: ["left", "right"], part: ["part"], end: [], story: [], letters: [], warrior: [], hero: ["hero"] }, FLAT = ["verse", "hadith", "end"], OWN = [...FLAT, "story", "letters", "warrior"];
/** Is the source on screen in this scene? */
export const seen = (s) => s.type === "footage" || !!s.speaker;

/** Does the speaker stay on screen with something of ours beside him? */
const beside = (s) => !!s.speaker || (s.type === "footage" && s.shape === "full" && !!(s.art || s.text));

/** Some passages come back in several suras: the words said are also in the ayah shown. */
const same = (v, said) => { const l = plain(v.key); return said.filter((w) => l.has(clean(w.text))).length >= said.length * 0.8; };

/** Refuses a clip where the Qur'an would be shown from the transcription, or typed by hand. */
export function verses(plan, words, e) {
  const bad = [], ok = e.not_verse ?? [];
  for (const h of find(words.map((w) => w.text))) {
    const a = words[h.first].from, b = words[h.last].to, m = /^(\d+):(\d+)(?:-(\d+))?$/.exec(h.ayah); if (ok.some((x) => x >= a - 0.5 && x <= b + 0.5)) continue;
    const over = plan.filter((s) => s.type === "verse" && s.from < b && s.to > a), time = over.reduce((n, s) => n + Math.min(b, s.to) - Math.max(a, s.from), 0), right = over.some((s) => { const v = ayah(s.ayah); return (v.sura === +m[1] && v.from <= +(m[3] ?? m[2]) && v.to >= +m[2]) || same(v, words.slice(h.first, h.last + 1)); });
    if (!over.length || time < (b - a) * 0.8) bad.push(`from ${a.toFixed(1)} to ${b.toFixed(1)} s ayah ${h.ayah} is recited: cover it with { "type": "verse", "ayah": "${h.ayah}" }. If it is not a recitation, add ${((a + b) / 2).toFixed(1)} to "not_verse"`);
    else if (!right) bad.push(`from ${a.toFixed(1)} to ${b.toFixed(1)} s the voice recites ${h.ayah}, the screen shows ${over.map((s) => s.ayah).join(", ")}`);
  }
  const typed = [["title", e.title], ["caption", e.caption], ["name", e.name], ...Object.values(e.fix ?? {}).map((x) => ["fix", x]), ...(e.scenes ?? []).flatMap((s) => [s.text, s.say, s.label, s.left?.text ?? s.left, s.right?.text ?? s.right, ...(s.items ?? []).map((i) => i.text ?? i), ...(s.faces ?? []), ...(s.labels ?? [])].map((x) => [`scene at ${s.from} s`, x]))];
  for (const [where, x] of typed) if (typeof x === "string") for (const h of find(x.replace(/\{\{[^}]*\}\}/g, " | ").split(/\s+/))) bad.push(`${where}: ayah ${h.ayah} is typed by hand. In a caption write {{${h.ayah}}}, on screen use a verse scene`);
  if (bad.length) throw new Error("Qur'an to correct:\n- " + bad.join("\n- "));
}

/** `known`: false where the source is not there (the plan made before it is downloaded): its shape was checked at delivery. */
/** The scenes of a clip, without holes, or an error that says what to correct. A clip is always a new edit: the source is only seen in short pieces. */
export function scenes(list, seconds, { footage = true, look, burned, band, wide, aspect = wide ? 16 / 9 : 9 / 16, known = true } = {}) {
  if (!Array.isArray(list) || !list.length) throw new Error("the edit has no scenes: a clip is always a new edit");
  const max = seconds > 180 ? 12 : 8, out = [], bad = []; let at = 0;
  for (const s of list) {
    const n = `scene at ${s.from} s`, need = NEEDS[s.type] && [...NEEDS[s.type], ...(PARTS[s.part]?.needs ?? []), ...(s.type === "hero" ? HERO_NEEDS[s.hero] ?? [] : [])], to = Math.min(s.to, seconds);
    if (!need) { bad.push(`${n}: no type "${s.type}" (${Object.keys(NEEDS).join(", ")})`); continue; }
    for (const k of need) if (s[k] === undefined || s[k] === "" || (Array.isArray(s[k]) && !s[k].length)) bad.push(`${n}: ${s.type} needs "${k}"`);
    if (s.art && !ART.includes(s.art)) bad.push(`${n}: no drawing "${s.art}" (${ART.join(", ")})`);
    if (s.part && !PARTS[s.part]) bad.push(`${n}: no part "${s.part}" (${Object.keys(PARTS).join(", ")})`);
    if (s.place && !PLACES.includes(s.place)) bad.push(`${n}: no place "${s.place}" (${PLACES.join(", ")})`);
    if (s.type === "story") { for (const [key, all] of [["pose", POSES], ["ring", ["whole", "broken", "none"]]]) for (const x of [s[key] ?? []].flat()) { const v = x.do ?? x; if (v !== false && !all.includes(v)) bad.push(`${n}: no ${key} "${v}" (${all.join(", ")})`); } if (s.do && !DOES.includes(s.do)) bad.push(`${n}: no do "${s.do}" (${DOES.join(", ")})`); if (s.do && !s.things?.length) bad.push(`${n}: "do" needs "things"`); for (const x of [s.things ?? [], s.scale?.left ?? [], s.scale?.right ?? []].flat()) if (!THINGS.includes(x)) bad.push(`${n}: no thing "${x}" (${THINGS.join(", ")})`); if (s.tone && !TONE.includes(s.tone)) bad.push(`${n}: no tone "${s.tone}" (${TONE.join(", ")})`); }
    if (s.type === "hero") { if (!HEROES[s.hero]) bad.push(`${n}: no hero "${s.hero}" (${Object.keys(HEROES).join(", ")})`); for (const x of [s.at ?? []].flat()) if (!(x >= s.from && x <= to)) bad.push(`${n}: "at" ${x} is outside the scene`); }
    if (s.type === "warrior") for (const [key, all] of [["tone", SKIES], ["shot", SHOTS]]) if (s[key] && !all.includes(s[key])) bad.push(`${n}: no ${key} "${s[key]}" (${all.join(", ")})`);
    if (s.speaker && ["footage", "end", "story", "letters", "warrior", ...(band ? [] : ["hero"])].includes(s.type)) bad.push(`${n}: "speaker" is for a scene with an animation, not for ${s.type}`);
    let v; if (s.type === "verse") { if (s.text || s.ref) bad.push(`${n}: a verse has no "text" and no "ref", only "ayah": the exact text is put there by itself`); else try { v = ayah(s.ayah, s.words); } catch (x) { bad.push(`${n}: ${x.message}`); } }
    if (s.from < at - 0.05 || to - s.from < 0.8) bad.push(`${n}: it overlaps the one before, or lasts less than 0.8 s`);
    if (seen(s) && !footage) bad.push(`${n}: no footage here, the source has no picture or the owner wants new visuals only`);
    if (s.type === "footage" && to - s.from > 8) bad.push(`${n}: a piece of footage lasts 8 s at most`);
    if (s.type === "footage" && out.at(-1)?.type === "footage" && s.from - at < 0.8) bad.push(`${n}: two pieces of footage in a row`);
    if (s.from - at >= 0.8) out.push({ type: "words", from: at, to: s.from }); else if (out.length) out.at(-1).to = s.from;
    out.push({ ...s, ...(v && { text: v.text, tokens: v.words, ref: v.ar, ref_en: v.en }), from: out.length ? s.from : 0, to }); at = to;
  }
  if (seconds - at >= 0.8) out.push({ type: "words", from: at, to: seconds }); else if (out.length) out.at(-1).to = seconds;
  for (const s of out) { const m = FLAT.includes(s.type) ? 20 : max; if (s.to - s.from > m) bad.push(`from ${s.from.toFixed(1)} to ${s.to.toFixed(1)} s nothing changes: ${m} s at most`); };
  const alone = out.filter((s) => s.type === "footage" && !beside(s)).reduce((n, s) => n + s.to - s.from, 0), free = out.filter((s) => !FLAT.includes(s.type)), sum = (l) => l.reduce((n, s) => n + s.to - s.from, 0);
  // only a band of the source is clean (no caption, no logo in it): nothing else of it is ever shown
  if (band) { if (burned) bad.push('"band" shows our captions, "burned" keeps theirs: choose one'); for (const x of [band, ...out.flatMap((s) => (s.band ? [s.band] : []))]) { const [a, b, l = 0, r = 100] = Array.isArray(x) ? x : [], tall = ((b - a) / (r - l)) * 1080 / aspect; if (!(a >= 0 && b <= 100 && l >= 0 && r <= 100 && b > a && r > l && (!known || (tall >= 480 && tall <= 960)))) bad.push(`"band" is [top, bottom, left, right] of the clean part of the source, in % (left and right can be left out). Across the screen it must be 480 to 960 px high, this one is ${Math.round(tall)}`); } for (const s of out) if (s.type === "footage") bad.push(`scene at ${s.from} s: with "band" the speaker is only shown in scenes with "speaker": true`); }
  // captions already in the source are kept, and ours stay away from them: never two captions at once
  if (burned) {
    if (!Array.isArray(burned) || burned.length !== 2 || !(burned[0] >= 0 && burned[1] > burned[0] + 5 && burned[1] <= 100)) bad.push('"burned" is [top of the head, bottom of the captions], in % of the height of the source');
    for (const s of out) { if (known && s.type === "footage" && !(wide ? !s.shape : s.shape === "full")) bad.push(`scene at ${s.from} s: ${wide ? "a wide source with its own captions has no shape" : 'a tall source with its own captions needs "shape": "full"'}, or they are cut`); if (s.type === "verse" && s.speaker) bad.push(`scene at ${s.from} s: a verse stands alone, the captions of the source could show it with a mistake`); if (["words", "letters", "story", "warrior", "hero"].includes(s.type) && !s.speaker) bad.push(`scene at ${s.from} s: the source has its own captions, ours would look like a second edit. Keep the speaker on screen, or choose picture "New visuals" with another look and nothing of the source`); if (s.type === "words" && s.speaker) bad.push(`scene at ${s.from} s: words would repeat the captions of the source`); }
  }
  if (look && !LOOKS.includes(look)) bad.push(`no look "${look}" (${LOOKS.join(", ")})`);
  if (footage && look === "speaker" && sum(free.filter(seen)) < sum(free) * 0.6) bad.push(`the speaker is on screen ${Math.round(sum(free.filter(seen)) / sum(free) * 100)}% of the time: 60% at least, add "speaker": true to scenes, or choose another look`);
  if (alone > seconds * 0.4) bad.push(`the source is alone on screen ${Math.round(alone / seconds * 100)}% of the time: 40% at most, add "speaker": true to scenes with an animation`);
  if (seconds > 20 && new Set(out.map((s) => [s.type, s.hero, s.shot, s.pose && JSON.stringify(s.pose), s.do, !!s.scale, REAL.includes(s.place) && s.place].join())).size < 3) bad.push("use at least 3 different kinds of scenes");
  if (bad.length) throw new Error("scenes to correct:\n- " + bad.join("\n- "));
  // every scene stands in a 3D place, never in front of an empty wall. A place that comes back is seen from the other side.
  const said = out.map((s) => s.place), used = {}; let k = Math.round(seconds * 7) % PLACES.length;
  out.forEach((s, i) => {
    if (OWN.includes(s.type) || s.place === false || (look === "clean" && !s.place) || (s.type === "footage" && s.shape === "full")) { delete s.place; return; }
    if (!s.place) { const pool = ["cinema", "warrior"].includes(look) ? REAL : DRAWN; k %= pool.length; for (let n = 0; n < pool.length && (said.includes(pool[k]) || out.slice(0, i).some((x) => x.place === pool[k])); n++) k = (k + 1) % pool.length; s.place = pool[k]; k = (k + 1) % pool.length; }
    if (out[i - 1]?.place === s.place) bad.push(`scene at ${s.from} s: the same place twice in a row, choose another`);
    s.flip = (used[s.place] = (used[s.place] ?? -1) + 1) % 2 === 1;
  });
  if (bad.length) throw new Error("scenes to correct:\n- " + bad.join("\n- "));
  // the two colours of the brand take turns unless the edit says which
  let shots = 0; out.forEach((s, i) => { if (s.type === "warrior") { s.tone ??= SKIES[Math.floor(shots / 2) % 3]; s.shot ??= SHOTS[shots % 3]; shots++; } else if (s.type === "story") s.tone ??= ["night", "sand", "green", "dawn"].filter((x) => x !== out[i - 1]?.tone)[i % 3]; else s.tone ??= i && out[i - 1].tone === "cream" ? "green" : i ? "cream" : "green"; });
  return out;
}

/** The sounds of a clip: one on each thing that appears, none on a verse, never two at the same instant. */
export function sounds(plan) {
  const all = plan.flatMap((s, i) => {
    if (s.type === "verse" || s.type === "hadith" || s.sfx === false) return [];
    const a = (n, d = 0.25) => ({ t: s.from + d, name: n }), each = (list, name) => list.map((x, k) => ({ t: x?.text !== undefined && x.at !== undefined ? x.at : s.from + 0.4 + k * 0.3, name }));
    const own = { hero: () => [...HEROES[s.hero].sounds.map(([d, name]) => ({ t: s.from + d, name })), ...(HEROES[s.hero].cue ? [s.at ?? []].flat().map((t) => ({ t, name: HEROES[s.hero].cue })) : [])], art: () => [a("draw")], quote: () => [a("land")], number: () => [a("count")], list: () => each(s.items, "pop"), versus: () => each([s.left, s.right], "card"), end: () => [a("drip")], letters: () => [a("page", 0.35)], warrior: () => [a("land", 0.3)], story: () => (s.scale ? [...[s.scale.left ?? []].flat(), ...[s.scale.right ?? []].flat()].map((_, k) => ({ t: s.from + 0.75 + k * 0.45, name: "land" })) : s.do === "row" ? s.things.map((_, k) => ({ t: s.things_at?.[k] ?? (s.at ?? s.from + 0.5) + k * 0.45, name: "pop" })) : ["pile", "fall", "grow"].includes(s.do) ? [0.3, 0.6, 0.95, 1.3].map((d, k) => ({ t: (s.at ?? s.from + 0.5) + d, name: k % 2 ? "tick" : "drip" })) : s.do ? [{ t: s.at ?? s.from + 0.5, name: "open" }] : []).concat([s.ring ?? []].flat().filter((r) => r.at).map((r) => ({ t: r.at, name: r.do === "whole" ? "chime" : "latch" }))), part: () => PARTS[s.part].sounds?.(s) ?? [] }[s.type]?.() ?? [];
    return [...(i ? [{ t: s.from, name: s.sfx ?? (i % 2 ? "open" : "page") }] : []), ...own];
  }).sort((x, y) => x.t - y.t);
  return all.filter((e, i) => !all.slice(0, i).some((b) => e.t - b.t < 0.16 && e.t >= b.t));
}
