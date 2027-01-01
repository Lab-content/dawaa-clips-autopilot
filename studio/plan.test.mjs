import { readFileSync } from "node:fs"; import assert from "node:assert/strict"; import test from "node:test"; import { ART, lines, PARTS, PLACES, scenes, snap, sounds, timeline, verses } from "./plan.mjs"; import { ayah, expand, find, TEXT } from "./quran.mjs";
const w = [[1, 1.4, "one"], [1.5, 2, "two."], [3, 3.4, "three"], [3.5, 4, "four"]];
test("a cut never falls inside a word", () => { const [p] = snap([{ from: 1.1, to: 1.9 }], w, 10); assert.ok(p.from < 1 && p.to > 2 && p.to < 3); assert.throws(() => snap([{ from: 3, to: 2 }], w, 10)); });
test("words follow the cuts, and corrections are applied", () => { const t = timeline([{ from: 3, to: 4 }, { from: 1, to: 2 }], w, { four: "4" }); assert.deepEqual(t.words.map((x) => [x.from, x.text]), [[0, "three"], [.5, "4"], [1, "one"], [1.5, "two."]]); assert.equal(t.seconds, 2); });
test("a line ends with the sentence", () => assert.deepEqual(lines(timeline([{ from: 0, to: 5 }], w).words).map((l) => l.words.map((x) => x.text).join(" ")), ["one two.", "three four"]));
test("holes become words, and every scene stands in its own place", () => { const s = scenes([{ type: "art", art: "drop", from: 2, to: 5 }], 8); assert.deepEqual(s.map((x) => [x.type, x.from, x.to]), [["words", 0, 2], ["art", 2, 5], ["words", 5, 8]]); assert.equal(new Set(s.map((x) => x.place)).size, 3); assert.throws(() => scenes([{ type: "words", from: 0, to: 4, place: "sea" }, { type: "art", art: "drop", from: 4, to: 8, place: "sea" }], 8), /twice in a row/); });
test("the source is never given back as it was", () => { assert.throws(() => scenes([{ type: "footage", from: 0, to: 6 }, { type: "words", from: 6, to: 10 }], 10), /40% at most/); assert.throws(() => scenes([], 10), /new edit/); assert.throws(() => scenes([{ type: "footage", from: 0, to: 2 }], 10, { footage: false }), /no footage/); assert.throws(() => scenes([{ type: "words", from: 0, to: 15 }], 15), /8 s at most/); });
test("a filmed speaker stays on screen, with something of ours beside", () => { const o = { look: "speaker" }, a = { type: "art", art: "drop" }; assert.throws(() => scenes([{ ...a, from: 0, to: 5 }, { type: "words", from: 5, to: 10 }], 10, o), /60% at least/); assert.equal(scenes([{ ...a, from: 0, to: 5, speaker: true }, { type: "footage", shape: "full", art: "path", from: 5, to: 10 }], 10, o).length, 2); assert.throws(() => scenes([{ type: "footage", shape: "full", from: 0, to: 5 }, { ...a, from: 5, to: 10, speaker: true }], 10, o), /40% at most/); });
test("the library is complete", () => { assert.ok(ART.length >= 18 && PLACES.length >= 12); for (const p of Object.values(PARTS)) assert.equal(typeof p.make, "function"); });
test("sounds never fall together, and a verse has none", () => { const p = scenes([{ type: "art", art: "drop", from: 0, to: 3 }, { type: "list", items: ["a", "b"], from: 3, to: 6 }, { type: "verse", ayah: "112:1", from: 6, to: 9 }], 9), s = sounds(p); assert.ok(s.length > 3); s.forEach((x, i) => i && assert.ok(x.t - s[i - 1].t >= .15)); assert.ok(!s.some((x) => x.t > 6)); });

import { groups } from "../style/athar/warrior.js";
import { createHash } from "node:crypto"; const plainOf = (s) => s.replace(/[^\u0621-\u064A\u0671]/g, "");
const at = (text, from = 1) => text.split(" ").map((x, i) => ({ text: x, from: from + i * .5, to: from + i * .5 + .4 })), said = at("قال تعالى يا أيها الذين آمنوا استعينوا بالصبر والصلاه ان الله مع الصابرين فاصبر"), rest = { type: "art", art: "drop", from: 0, to: 2 };
test("the Qur'an is complete and exact, and only a real reference opens it", () => { assert.equal(TEXT.size, 6236); assert.equal(createHash("sha256").update([...TEXT.values()].join("\n")).digest("hex").length, 64); assert.equal(plainOf(ayah("112:1").text), "قلهوٱللهأحد"); assert.equal(ayah("2:153").ar, "سورة البقرة، الآية ١٥٣"); assert.ok(ayah("2:153").text.endsWith(ayah("2:153", [7, 10]).text)); assert.equal(plainOf(ayah("2:153", [7, 10]).text), "إنٱللهمعٱلصـبرين"); assert.match(ayah("2:153", [7, 10]).ar, /من الآية/); for (const k of ["2:287", "115:1", "2", "0:1"]) assert.throws(() => ayah(k), /no ayah/); assert.equal(expand("a {{112:1}}"), `a ﴿${ayah("112:1").text}﴾ [الإخلاص: 1]`); });
test("a recited ayah is recognised, ordinary words are not", () => { assert.deepEqual(find(said.map((x) => x.text)).map((h) => [h.first, h.ayah]), [[2, "2:153"]]); assert.deepEqual(find("بسم الله الرحمن الرحيم الحمد لله رب العالمين اليوم نتكلم عن الصبر في البيت".split(" ")), []); });
test("a recitation must be shown from the verified text", () => {
  assert.throws(() => verses(scenes([rest, { type: "words", from: 2, to: 8 }], 8), said, {}), /cover it with .*2:153/); assert.throws(() => verses(scenes([rest, { type: "verse", ayah: "3:200", from: 2, to: 8 }], 8), said, {}), /the voice recites 2:153/);
  verses(scenes([rest, { type: "verse", ayah: "2:153", from: 2, to: 8 }], 8), said, {}); verses(scenes([rest, { type: "words", from: 2, to: 8 }], 8), said, { not_verse: [4] });
  assert.throws(() => scenes([rest, { type: "verse", ayah: "2:153", text: "typed", from: 2, to: 8 }], 8), /only "ayah"/); assert.throws(() => verses([], at("كلام"), { caption: "قال الله استعينوا بالصبر والصلاة إن الله مع الصابرين" }), /typed by hand/); verses([], at("كلام"), { caption: "{{2:153}}" });
});
test("ayat of six words or more are found again, one word misheard", () => { let n = 0, ok = 0; readFileSync(new URL("../style/quran/simple-clean.txt", import.meta.url), "utf8").split("\n").forEach((l, i) => { const [a, b, t] = l.split("|"), x = t?.split(" "); if (i % 20 || !x || x.length < 7 || b === "1") return; n++; x[x.length - 1] = "كلمه"; if (find(x).length) ok++; }); assert.ok(n > 150 && ok / n > 0.97, `${ok} of ${n}`); });
test("the clean look has no place behind, the cinema look has real footage", () => { const l = [{ type: "art", art: "drop", from: 0, to: 4 }, { type: "words", from: 4, to: 8 }]; assert.ok(scenes(l, 8, { look: "clean" }).every((s) => !s.place)); assert.ok(scenes(l, 8, { look: "cinema" }).every((s) => s.place)); assert.throws(() => scenes(l, 8, { look: "neon" }), /no look/); });
test("the story and its words are checked before anything is drawn", () => { assert.throws(() => scenes([{ type: "story", pose: "fly", things: ["gun"], do: "pile", from: 0, to: 4 }], 4), /no pose "fly"[\s\S]*no thing "gun"/); });
test("the salutation becomes its sign", () => { const t = timeline([{ from: 0, to: 9 }], "قال صلى الله عليه وسلم من".split(" ").map((x, i) => [i, i + .5, x])); assert.deepEqual(t.words.map((x) => x.text), ["قال", "ﷺ", "من"]); });
test("never two captions at once", () => { const o = { look: "speaker", burned: [19, 62] }, a = { type: "art", art: "drop", from: 0, to: 4 }; assert.throws(() => scenes([{ ...a, speaker: true }, { type: "words", from: 4, to: 8 }], 8, o), /second edit/); assert.equal(scenes([{ ...a, speaker: true }, { type: "footage", shape: "full", text: "x", from: 4, to: 8 }], 8, o).length, 2); assert.throws(() => scenes([{ ...a, speaker: true }], 4, { ...o, burned: 62 }), /burned/); });
test("the warrior changes his distance, and never more than four groups of words stand around him", () => {
  const l = scenes([0, 4, 8].map((from) => ({ type: "warrior", from, to: from + 4 })), 12, { look: "warrior" }); assert.deepEqual(l.map((s) => s.shot), ["full", "far", "close"]); assert.ok(l.every((s) => !s.place));
  assert.throws(() => scenes([{ type: "warrior", tone: "pink", from: 0, to: 4 }], 4), /no tone "pink"/);
  const say = "أين من ملك الأرض وولى وعزل", g = groups(say.split(" ").map((text) => ({ text }))); assert.ok(g.length <= 4); assert.equal(g.flat().map((w) => w.text).join(" "), say);
});
test("a nasheed starts on steady singing, not on its silent opening", async () => {
  const { stretch } = await import("./sound.mjs"), R = 800, x = new Float32Array(60 * R * 2).map((_, i) => { const s = Math.floor(i / 2 / R); return Math.sin(i / 9) * (s < 12 ? .002 : s > 45 ? (s % 2 ? .02 : .4) : s === 12 ? .1 : .3); });
  const at = stretch(x, R, 20); assert.ok(at >= 9 && at <= 25, String(at)); assert.equal(stretch(x, R, 80), 0);
});

test("a 3D object is known, has what it needs, and moves inside its scene", () => {
  const w = { type: "words", from: 4, to: 8 }, h = (o) => () => scenes([{ type: "hero", from: 0, to: 4, ...o }, w], 8, { footage: false, look: "cinema" });
  assert.equal(h({ hero: "sword", act: "fall", at: 2 })()[0].hero, "sword");
  assert.throws(h({ hero: "dragon" }), /no hero/); assert.throws(h({ hero: "coin" }), /needs "faces"/); assert.throws(h({ hero: "door", at: 6 }), /outside the scene/);
  assert.ok(sounds(h({ hero: "door", at: 2 })()).some((e) => e.t === 2));
});

test("a word is corrected only beside its neighbour, and a clean band puts a 3D object above the speaker", () => {
  const w = [[0, 1, "a"], [1, 2, "b"], [2, 3, "c"], [3, 4, "b"]], t = timeline([{ from: 0, to: 4 }], w, { "c b": "c d" });
  assert.deepEqual(t.words.map((x) => x.text), ["a", "b", "c", "d"]); assert.throws(() => timeline([{ from: 0, to: 4 }], w, { "c b": "d" }), /as many words/);
  const s = [{ type: "hero", hero: "heart", speaker: true, from: 0, to: 5 }];
  assert.throws(() => scenes(s, 5, { look: "speaker" }), /"speaker" is for/); assert.equal(scenes(s, 5, { look: "speaker", band: [21, 61] }).length, 1);
  assert.throws(() => scenes(s, 5, { look: "speaker", band: [0, 90] }), /"band" is/);
  const o = { look: "speaker", band: [0, 80, 49, 100] }; assert.equal(scenes(s, 5, { ...o, wide: true }).length, 1); assert.throws(() => scenes(s, 5, o), /"band" is/); assert.equal(scenes(s, 5, { ...o, known: false }).length, 1);
});
