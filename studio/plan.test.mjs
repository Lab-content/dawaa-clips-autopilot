import assert from "node:assert/strict"; import test from "node:test"; import { lines, snap, timeline } from "./plan.mjs";
const w = [[1, 1.4, "one"], [1.5, 2, "two."], [3, 3.4, "three"], [3.5, 4, "four"]];
test("a cut never falls inside a word", () => { const [p] = snap([{ from: 1.1, to: 1.9 }], w, 10); assert.ok(p.from < 1 && p.to > 2 && p.to < 3); assert.throws(() => snap([{ from: 3, to: 2 }], w, 10)); });
test("words follow the cuts, and corrections are applied", () => { const t = timeline([{ from: 3, to: 4 }, { from: 1, to: 2 }], w, { four: "4" }); assert.deepEqual(t.words.map((x) => [x.from, x.text]), [[0, "three"], [.5, "4"], [1, "one"], [1.5, "two."]]); assert.equal(t.seconds, 2); });
test("a line ends with the sentence", () => assert.deepEqual(lines(timeline([{ from: 0, to: 5 }], w).words).map((l) => l.words.map((x) => x.text).join(" ")), ["one two.", "three four"]));
