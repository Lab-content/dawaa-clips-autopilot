import { NextResponse } from "next/server";
import { Say } from "@/lib/at";
import { guard } from "@/lib/auth";
import { find, dir } from "@/lib/drive";
import { archive, configOf, create, DEFAULTS, get, infoOf, put, query, update, type Config } from "@/lib/notion";
import { running, start } from "@/lib/github";
import { missing } from "@/lib/places";
import { addLinks, between, choices, kick, range } from "@/lib/sources";

export const maxDuration = 60;
type Body = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any


const ACTIONS: Record<string, (b: Body) => Promise<object | void>> = {
  async add(b) {
    if (b.file) { // an uploaded file, already in Drive
      const id = /^[\w.-]+$/.test(b.file) ? await find(b.file, await dir("uploads")) : null;
      if (!id) throw new Say("The file did not arrive. Try the upload again.");
      await create("Sources", { Name: String(b.name || "Upload").slice(0, 120), File: id, Status: "New", ...choices(b) });
    } else {
      return addLinks(String(b.links ?? ""), b, !!b.again);
    }
    await kick("prepare");
  },
  async source(b) { // change the choices before the edit, or start it again
    const s = await get("Sources", b.id);
    if (["Preparing", "Editing"].includes(s.Status)) throw new Say("Work is going on for this one. Wait until it is finished.");
    const again = b.again ? { Status: s.Media ? "Ready" : "New", Error: "", Tries: 0 } : {};
    await update("Sources", s.id, { ...(b.mode ? choices(b) : {}), ...again });
    if (b.again && !s.Media) await kick("prepare");
  },
  async remove(b) { const s = await get("Sources", b.id); await update("Sources", s.id, { Status: "Archived", Claim: "", "Claimed until": "" }); },
  async clip(b) { // texts, place in the queue
    const c = await get("Clips", b.id), o: Record<string, unknown> = {};
    if (["Publishing", "Published"].includes(c.Status)) throw new Say("This clip has already left.");
    if (typeof b.caption === "string") o.Caption = b.caption.slice(0, 2200);
    if (typeof b.hashtags === "string") o.Hashtags = b.hashtags.slice(0, 300);
    if (b.slot === "" || /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(b.slot)) o.Slot = b.slot;
    if (typeof b.priority === "number") o.Priority = b.priority;
    await update("Clips", c.id, o);
  },
  async approve(b) { const c = await get("Clips", b.id); if (!c.Video || !["To approve", "Removed", "Failed"].includes(c.Status)) throw new Say("There is no finished video to approve."); await update("Clips", c.id, { Status: "Queued", Error: "", Tries: 0 }); },
  async take(b) { const c = await get("Clips", b.id); if (["Publishing", "Published", "Rendering", "Redoing"].includes(c.Status)) throw new Say("This clip cannot be removed now."); await update("Clips", c.id, { Status: "Removed", Slot: "" }); },
  async redo(b) {
    const c = await get("Clips", b.id);
    if (["Publishing", "Published", "Rendering", "Redoing"].includes(c.Status)) throw new Say("This clip cannot be changed now.");
    if (!String(b.notes ?? "").trim()) throw new Say("Say what to change.");
    await update("Clips", c.id, { Status: "To redo", "Fix notes": String(b.notes).slice(0, 1800), Error: "", Slot: "" });
  },
  async render(b) { const c = await get("Clips", b.id); if (!c.Project || c.Status !== "Failed") throw new Say("There is nothing to render again."); await update("Clips", c.id, { Status: "To render", Error: "", Tries: 0 }); await kick("render"); },
  async facebook(b) { const c = await get("Clips", b.id); if (c.Status !== "Published" || c["Facebook id"]) throw new Say("There is nothing to send."); await start("post", { facebook: c.id }); return { note: "Sending to Facebook. It takes a few minutes." }; },
  async send(b) { // TikTok and YouTube, through Buffer
    const asked = String(b.to ?? "").split(","), [c, rows] = await Promise.all([get("Clips", b.id), query("System", { Kind: ["Setting", "Info"] })]), to = missing(c, configOf(rows), infoOf<{ tests?: [string, boolean, string][] }>(rows, "meta", {}).tests).filter((p) => asked.includes(p));
    if (!to.length) throw new Say("There is nothing to send.");
    if (await running("post")) throw new Say("A clip is leaving right now. Try again in a few minutes.");
    await start("post", { send: c.id, to: to.join(",") });
    return { note: `Sending to ${to.join(" and ")}. It takes a few minutes.` };
  },
  async settle(b) { // Meta never answered: the owner looked at the account
    const c = await get("Clips", b.id);
    if (c.Status !== "Publishing") throw new Say("This clip is already settled.");
    await update("Clips", c.id, b.online ? { Status: "Published" } : { Status: "Queued", Slot: "", Container: "", "Published at": "" });
  },
  async config(b) {
    const rows = await query("System", { Kind: ["Setting"] }), c = { ...configOf(rows) } as Config;
    for (const k of Object.keys(DEFAULTS) as (keyof Config)[]) if (k in b.config && typeof b.config[k] === typeof DEFAULTS[k]) Object.assign(c, { [k]: b.config[k] });
    c.slots = [...new Set(c.slots)].filter((s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s)).sort();
    if (!c.slots.length) throw new Say("Give at least one hour, for example 12:00.");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.remind_at)) throw new Say("Give the hour of the reminder like this: 19:00.");
    c.nasheeds = c.nasheeds.trim(); if (c.nasheeds && !/\/folders\/[\w-]{15,}/.test(c.nasheeds)) throw new Say("This is not the link of a Drive folder.");
    c.min_gap_minutes = between(c.min_gap_minutes, 30, 1440)!; c.catchup_hours = between(c.catchup_hours, 1, 12)!; [c.shortest, c.longest] = range(c.shortest, c.longest); c.clips = between(c.clips, 1, 20)!;
    await put(rows, "Setting", "settings", c);
  },
  async dismiss(b) { const a = await get("System", b.id); if (a.Kind === "Alert") await archive(a.id); },
  async check() { await start("post", { check: "true" }); return { note: "Checking the accounts. The answer is here in about a minute." }; },
};

export async function POST(req: Request) {
  const no = await guard();
  if (no) return no;
  const b = await req.json().catch(() => ({}));
  if (!Object.hasOwn(ACTIONS, b.type)) return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  try { return NextResponse.json({ ok: true, ...((await ACTIONS[b.type](b)) as object | undefined) }); }
  catch (e) { return NextResponse.json({ error: (e as Error).message.slice(0, 300) }, { status: e instanceof Say ? 400 : 502 }); }
}
