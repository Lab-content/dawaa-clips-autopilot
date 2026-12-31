import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { at, now, Say } from "@/lib/at";
import { hasKey } from "@/lib/auth";
import { api, dir, readText, writeText } from "@/lib/drive";
import { running, start } from "@/lib/github";
import { alert, configOf, create, get, parse, put, query, update, type Base, type Row } from "@/lib/notion";
import { addLinks } from "@/lib/sources";

export const maxDuration = 60;
export const dynamic = "force-dynamic";
const HOURS = 3, later = () => new Date(Date.now() + HOURS * 36e5).toISOString();
const allowed = (req: Request) => hasKey("engine", (req.headers.get("authorization") ?? "").replace(/^Bearer /, ""));
type Body = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const baseOf = (kind: string): Base => (kind === "redo" ? "Clips" : "Sources");

/** The job, only for the one who holds it. */
async function mine(b: Body): Promise<Row> {
  const r = await get(baseOf(b.kind), String(b.job));
  if (!b.claim || r.Claim !== b.claim) throw new Say("This job was given to someone else in the meantime. Take the next one.");
  return r;
}

const DO: Record<string, (b: Body) => Promise<object>> = {
  /** Links the owner sent in the editor's chat. What was not said follows Settings. */
  async add(b) {
    const cfg = configOf(await query("System", { Kind: ["Setting"] }));
    return addLinks(String(b.links ?? ""), { mode: b.mode ?? cfg.mode, shortest: b.shortest ?? b.longest ?? cfg.shortest, longest: b.longest ?? b.shortest ?? cfg.longest, clips: b.clips ?? cfg.clips, picture: b.picture ?? cfg.picture, notes: b.notes });
  },
  /** What waits, so that the editor starts by itself when the words are ready. */
  async status() {
    const [sources, redo] = await Promise.all([query("Sources", { Status: ["New", "Preparing", "Ready"] }), query("Clips", { Status: ["To redo"] })]), n = (...l: string[]) => sources.filter((s) => l.includes(s.Status)).length;
    return { ready: n("Ready") + redo.length, preparing: n("New", "Preparing") };
  },
  async next() {
    const [redo, ready, system] = await Promise.all([query("Clips", { Status: ["To redo"] }), query("Sources", { Status: ["Ready"] }), query("System", { Kind: ["Setting", "Info"] })]), cfg = configOf(system);
    await put(system, "Info", "editor", { at: now() });
    const kind = redo.length ? "redo" : "new", job = (redo.length ? redo : ready).at(-1); // the oldest
    if (!job) return { job: null };
    const claim = randomUUID(), base = baseOf(kind);
    await update(base, job.id, { Status: kind === "redo" ? "Redoing" : "Editing", Claim: claim, "Claimed until": later() });
    await new Promise((r) => setTimeout(r, 400));
    if ((await get(base, job.id)).Claim !== claim) return { job: null }; // two editors at the same second: the last one keeps it
    const s = kind === "redo" ? await get("Sources", job.Source) : job;
    return { job: { kind, id: job.id, claim, name: job.Name, link: s.Link, creator: s.Creator, language: s.Language, length_seconds: s.Length, mode: s.Mode || cfg.mode, shortest: s.Shortest || cfg.shortest, longest: s.Longest || cfg.longest, clips: s.Clips || cfg.clips, picture: (s.Picture || cfg.picture) === "New visuals" ? "New visuals" : "With the speaker", notes: s.Notes,
      has_picture: !!s["Has picture"], media_file: s.Media, words_file: s.Words, ...(kind === "redo" ? { fix_notes: job["Fix notes"], previous: job.Project ? parse(await readText(job.Project), null) : null } : {}) } };
  },
  async deliver(b) {
    const job = await mine(b), clips = Array.isArray(b.clips) ? (b.clips as Body[]).slice(0, 20) : [];
    if (!clips.length || (b.kind === "redo" && clips.length !== 1)) throw new Say(b.kind === "redo" ? "A correction gives exactly one clip." : "There is no clip to deliver.");
    const text = clips.map((c) => ({ Name: String(c.name).slice(0, 120), Caption: String(c.caption).slice(0, 2200), Hashtags: String(c.hashtags ?? "").slice(0, 300), Parts: (c.parts ?? []).map((p: Body) => `${p.from}-${p.to}`).join(", ") || "all" }));
    const folder = await dir("projects"), files = await Promise.all(clips.map((c, i) => writeText(`${job.id}-${i + 1}-${Date.now()}.json`, folder, JSON.stringify(c))));
    if (b.kind === "redo") await update("Clips", job.id, { ...text[0], Project: files[0], Status: "To render", Claim: "", "Claimed until": "", Error: "", Tries: 0 });
    else {
      // the job is closed first: if this call is sent twice, the second one is refused instead of making every clip twice
      await update("Sources", job.id, { Status: "Done", Claim: "", "Claimed until": "", Error: "" });
      try { for (let i = clips.length - 1; i >= 0; i--) await create("Clips", { ...text[i], Project: files[i], Source: job.id, Status: "To render" }); }
      catch (e) { await alert(await query("System", { Kind: ["Alert"] }), "Some clips are missing", `${job.Name}: Notion stopped in the middle. Choose “Edit again” on it.`, "error").catch(() => {}); throw e; }
    }
    if (!(await running("render"))) await start("render").catch(() => {}); // the clock starts it otherwise
    return { clips: clips.length };
  },
  async fail(b) {
    const job = await mine(b), why = String(b.why ?? "").slice(0, 500) || "no reason given";
    await update(baseOf(b.kind), job.id, { Status: "Failed", Error: why, Claim: "", "Claimed until": "" });
    await alert(await query("System", { Kind: ["Alert"] }), "The editor could not do one", `${job.Name}: ${why}`, "error");
    return { ok: true };
  },
};

export async function POST(req: Request) {
  if (!allowed(req)) return NextResponse.json({ error: "wrong editor key" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  if (!Object.hasOwn(DO, b.do)) return NextResponse.json({ error: "unknown request" }, { status: 400 });
  try { return NextResponse.json(await DO[b.do](b)); }
  catch (e) { return NextResponse.json({ error: (e as Error).message.slice(0, 300) }, { status: e instanceof Say ? 409 : 502 }); }
}

/** One piece of a source file, only while a job that uses this file is open. */
export async function GET(req: Request) {
  if (!allowed(req)) return NextResponse.json({ error: "wrong editor key" }, { status: 401 });
  const q = new URL(req.url).searchParams, id = q.get("file") ?? "", claim = q.get("claim") ?? "", range = req.headers.get("range") ?? "";
  if (!/^[\w-]{8,}$/.test(id) || !claim || !/^bytes=\d+-\d+$/.test(range)) return NextResponse.json({ error: "bad request" }, { status: 400 });
  if (!open.has(claim + id)) {
    const [s, c] = await Promise.all([query("Sources", { Status: ["Editing"] }), query("Clips", { Status: ["Redoing"] })]), src = s.find((r) => r.Claim === claim) ?? (c.some((r) => r.Claim === claim) ? await get("Sources", c.find((r) => r.Claim === claim)!.Source) : null);
    if (!src || ![src.Media, src.Words].includes(id)) return NextResponse.json({ error: "this file is not part of an open job" }, { status: 403 });
    open.add(claim + id);
  }
  const r = await api(at(`https://www.googleapis.com/drive/v3/files/${id}?alt=media&supportsAllDrives=true`), { headers: { Range: range } }).catch(() => null);
  if (!r) return NextResponse.json({ error: "Drive did not answer" }, { status: 502 });
  const h = new Headers({ "Cache-Control": "no-store" });
  for (const k of ["content-type", "content-length", "content-range"]) if (r.headers.get(k)) h.set(k, r.headers.get(k)!);
  return new Response(r.body, { status: r.status, headers: h });
}
const open = new Set<string>();
