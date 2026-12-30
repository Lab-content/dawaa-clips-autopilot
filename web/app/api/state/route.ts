import { NextResponse } from "next/server";
import { guard, keyFor } from "@/lib/auth";
import { configOf, DEFAULTS, infoOf, query, type Row } from "@/lib/notion";
import { plan, type Clip } from "@/lib/plan";
import { vapid } from "@/lib/push";

export const maxDuration = 60;
export const dynamic = "force-dynamic";
const NEED = ["NOTION_TOKEN", "NOTION_PAGE", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REFRESH_TOKEN", "GITHUB_TOKEN"];

export async function GET() {
  const no = await guard();
  if (no) return no;
  const missing = NEED.filter((k) => !process.env[k]), ready = !!process.env.NOTION_TOKEN && !!process.env.NOTION_PAGE;
  let sources: Row[] = [], clips: Row[] = [], system: Row[] = [], error = "";
  if (ready) try { [sources, clips, system] = await Promise.all([query("Sources"), query("Clips"), query("System")]); } catch (e) { error = (e as Error).message; }
  const config = ready && !error ? configOf(system) : DEFAULTS;
  return NextResponse.json({ now: new Date().toISOString(), missing, error, config, sources: sources.filter((s) => s.Link || s.File), clips, alerts: system.filter((r) => r.Kind === "Alert").slice(0, 30), plan: plan(config, clips as unknown as Clip[], Date.now()),
    meta: infoOf(system, "meta", null), clock: infoOf<{ at?: string }>(system, "clock", {}).at ?? null, editor: infoOf<{ at?: string }>(system, "editor", {}).at ?? null, phones: system.filter((r) => r.Kind === "Device").length,
    push: vapid().publicKey, tick: keyFor("tick"), engine: keyFor("engine"), notion: ready ? `https://www.notion.so/${process.env.NOTION_PAGE!.split(/[?#]/)[0].replace(/-/g, "").match(/[0-9a-f]{32}$/i)?.[0] ?? ""}` : "" });
}
