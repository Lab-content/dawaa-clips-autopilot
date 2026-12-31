import { NextResponse } from "next/server";
import { now } from "@/lib/at";
import { hasKey } from "@/lib/auth";
import { running, start, type Flow } from "@/lib/github";
import { archive, alert, configOf, infoOf, put, query, update } from "@/lib/notion";
import { WAIT, ask, moving, due, type Clip } from "@/lib/plan";
import { QUESTION } from "@/lib/note";
import { sendAlerts } from "@/lib/push";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** The clock, called every five minutes by cron-job.org. It looks at Notion and starts only what has something to do. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  if (!hasKey("tick", u.searchParams.get("key") ?? "")) return NextResponse.json({ error: "wrong key" }, { status: 401 });
  try {
    const [sources, clips, system] = await Promise.all([query("Sources"), query("Clips"), query("System")]), cfg = configOf(system), t = Date.now(), did: string[] = [];
    const once = async (flow: Flow, inputs: Record<string, string> = {}) => { if (!(await running(flow))) { await start(flow, inputs); did.push(flow); } };
    // the editor stopped in the middle: its job goes back in the line
    for (const [base, rows, from, to] of [["Sources", sources, "Editing", "Ready"], ["Clips", clips, "Redoing", "To redo"]] as const)
      for (const r of rows) if (r.Status === from && Date.parse(r["Claimed until"] || "0") < t) { await update(base, r.id, { Status: to, Claim: "", "Claimed until": "" }); did.push("released"); }
    // a link typed in Notion a moment ago may still be half written
    if (sources.some((s) => (s.Link || s.File) && (["", "New"].includes(s.Status) ? t - Date.parse(s.edited) > (s.Error?.startsWith("Waiting") ? WAIT : 6e4) : s.Status === "Preparing"))) await once("prepare");
    const left = clips.filter((c) => c.Status === "Rendering");
    if (left.length && !(await running("render"))) for (const c of left) { const tries = (c.Tries || 0) + 1; await update("Clips", c.id, tries > 2 ? { Status: "Failed", Error: "The render stopped three times." } : { Status: "To render", Tries: tries }); c.Status = tries > 2 ? "Failed" : "To render"; }
    if (clips.some((c) => c.Status === "To render")) await once("render");
    const go = due(cfg, clips as unknown as Clip[], t);
    if (go) await once("post", { clip: go.id, slot: go.slot });
    else if (clips.some((c) => c.Status === "Publishing" && t - Date.parse(c.edited) > 12e5 && t - Date.parse(c["Published at"]) < 6 * 36e5)) await once("post", { recover: "true" });
    const day = now().slice(0, 10), stats = infoOf<{ day?: string }>(system, "stats", {});
    if (new Date().getUTCHours() >= 6 && stats.day !== day && clips.some((c) => c.Status === "Published")) { await put(system, "Info", "stats", { day }); await once("stats"); }
    const ready = sources.filter((s) => s.Status === "Ready" && t - Date.parse(s.edited) > 12 * 36e5).length;
    if (ready) await alert(system, "The editor is asleep", `${ready} source${ready > 1 ? "s have" : " has"} waited more than 12 hours. Open the Claude Code session. (${day})`, "warn");
    // the daily question; it goes away as soon as a link comes
    const say = ask(cfg, sources as unknown as Clip[], clips as unknown as Clip[], infoOf<{ day?: string }>(system, "remind", {}).day, t);
    if (say !== "early") await put(system, "Info", "remind", { day });
    const old = system.filter((r) => r.Kind === "Alert" && r.Name === QUESTION);
    if (old.length && (!["early", "quiet"].includes(say) || moving(sources as unknown as Clip[], clips as unknown as Clip[], day))) for (const r of old) { await archive(r.id); system.splice(system.indexOf(r), 1); }
    if (!["early", "quiet"].includes(say)) { await alert(system, QUESTION, say, "info"); did.push("asked"); }
    const sent = await sendAlerts(system, clips, u.origin);
    if (t - Date.parse(infoOf<{ at?: string }>(system, "clock", {}).at ?? "2000-01-01") > 18e5) await put(system, "Info", "clock", { at: now() });
    return NextResponse.json({ ok: true, did, sent });
  } catch (e) { return NextResponse.json({ error: (e as Error).message.slice(0, 200) }, { status: 502 }); }
}
