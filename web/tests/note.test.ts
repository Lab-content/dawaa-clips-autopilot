import assert from "node:assert/strict";
import test from "node:test";
import { note, QUESTION } from "../lib/note.ts";

const clips = [{ id: "c1", Name: "Patience" }, { id: "c2", Name: "Patience at night" }], cfg = { tell_ready: true, tell_posted: true }, a = (Name: string, Text = "x", Link = "") => ({ Name, Text, Link });
test("one tap on a notification leads to the right place", () => {
  assert.equal(note(a(QUESTION), clips, cfg)?.url, "/?go=Add"); assert.equal(note(a("A clip waits for your yes", "Patience at night"), clips, cfg)?.url, "/?open=c2"); assert.equal(note(a("A post failed", "Patience: no answer"), clips, cfg)?.url, "/?open=c1");
  assert.deepEqual(note(a("Clip published", "Patience", "https://ig/p"), clips, cfg), { title: "Posted", body: "Patience", url: "https://ig/p", tag: "Postedc1" }); assert.equal(note(a("A link could not be downloaded", "dead"), clips, cfg)?.url, "/?go=Links"); assert.equal(note(a("Renew the Meta token"), clips, cfg)?.url, "/");
});
test("what was turned off is not sent, a failure always is", () => {
  const off = { tell_ready: false, tell_posted: false };
  assert.equal(note(a("Clip ready", "Patience"), clips, off), null); assert.equal(note(a("Clip published", "Patience"), clips, off), null); assert.ok(note(a("A post failed", "Patience: x"), clips, off)); assert.ok(note(a("A clip waits for your yes", "Patience"), clips, off));
});
