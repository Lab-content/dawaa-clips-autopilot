import assert from "node:assert/strict";
import test from "node:test";
import { links, site } from "../lib/links.ts";
import { due, plan, slotTime, type Clip, ask } from "../lib/plan.ts";

const cfg = { live: true, paused: false, slots: ["12:00", "20:00"], min_gap_minutes: 60, catchup_hours: 3 };
const c = (id: string, o: Partial<Clip> = {}): Clip => ({ id, Status: "Queued", Slot: "", Priority: null, Tries: null, created: "2027-01-01T0" + id.slice(-1) + ":00:00Z", "Published at": "", ...o });
const at = (s: string) => slotTime("2027-01-02T" + s);

test("the oldest clip leaves at its hour, and up to three hours late", () => {
  assert.equal(due(cfg, [c("a2"), c("a1")], at("11:59")), null);
  assert.deepEqual(due(cfg, [c("a2"), c("a1")], at("12:00")), { slot: "2027-01-02T12:00", id: "a1" });
  assert.equal(due(cfg, [c("a1")], at("14:59"))?.id, "a1");
  assert.equal(due(cfg, [c("a1")], at("15:00")), null);
});
test("a slot serves once, and two posts keep their distance", () => {
  const gone = c("a1", { Status: "Published", Slot: "2027-01-02T12:00", "Published at": "2027-01-02T12:01:00Z" });
  assert.equal(due(cfg, [gone, c("a2")], at("12:30")), null);
  assert.equal(due(cfg, [gone, c("a2")], at("14:00")), null);
  assert.equal(due(cfg, [c("a1", { Status: "Published", Slot: "x", "Published at": "2027-01-02T11:30:00Z" }), c("a2")], at("12:00")), null);
});
test("live off or paused: nothing leaves", () => { assert.equal(due({ ...cfg, live: false }, [c("a1")], at("12:00")), null); assert.equal(due({ ...cfg, paused: true }, [c("a1")], at("12:00")), null); });
test("as soon as it is ready: at once, then one gap between two posts", () => {
  const now = { ...cfg, asap: true }, gone = c("a0", { Status: "Published", Slot: "2027-01-02T09:00", "Published at": "2027-01-02T09:00:00Z" });
  assert.deepEqual(due(now, [c("a2"), c("a1")], at("03:07")), { slot: "2027-01-02T03:07", id: "a1" });
  assert.equal(due(now, [gone, c("a1")], at("09:30")), null); assert.equal(due(now, [gone, c("a1")], at("10:00"))?.id, "a1");
  assert.equal(due({ ...now, live: false }, [c("a1")], at("12:00")), null); assert.equal(due(now, [c("a1", { Slot: "2027-01-02T20:00" })], at("12:00")), null);
  assert.deepEqual(plan(now, [gone, c("a1"), c("a2"), c("a3", { Slot: "2027-01-02T20:00" })], at("09:30")).map((x) => [x.slot.slice(11), x.id]), [["10:00", "a1"], ["11:00", "a2"], ["20:00", "a3"]]);
});
test("fixed slot first, then never failed, then priority", () => {
  const all = [c("a1", { Tries: 1 }), c("a2"), c("a3", { Priority: 1 }), c("a4", { Slot: "2027-01-02T20:00" })];
  assert.deepEqual(plan(cfg, all, at("11:00"), 1).slice(0, 4).map((x) => x.id), ["a3", "a4", "a2", "a1"]);
});
test("links in any text, once", () => { assert.deepEqual(links("see https://youtu.be/a, https://youtu.be/a and (https://vm.tiktok.com/b)."), ["https://youtu.be/a", "https://vm.tiktok.com/b"]); assert.equal(site("https://m.facebook.com/x"), "Facebook"); });

test("the daily question comes once, at its hour, and only when nothing is on its way", () => {
  const c = { remind: true, remind_at: "19:00", paused: false }, at = (h: string) => Date.parse(`2026-12-31T${h}:00Z`), s = (Status: string, created = "2026-12-30T10:00:00Z") => ({ Status, created }), day = "2026-12-31";
  assert.equal(ask(c, [], [], undefined, at("18:59")), "early"); assert.match(ask(c, [s("Done")], [{ Status: "Published" }], "2026-12-30", at("19:00")), /\w/); assert.notEqual(ask(c, [], [], undefined, at("19:00")), "quiet");
  assert.equal(ask(c, [], [], day, at("20:00")), "early"); assert.equal(ask({ ...c, remind: false }, [], [], undefined, at("20:00")), "early");
  assert.equal(ask(c, [s("Done", "2026-12-31T09:00:00Z")], [], undefined, at("19:05")), "quiet"); assert.equal(ask(c, [s("Editing")], [], undefined, at("19:05")), "quiet"); assert.equal(ask(c, [], [{ Status: "Queued" }], undefined, at("19:05")), "quiet");
});
