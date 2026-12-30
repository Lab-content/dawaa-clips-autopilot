import { Say } from "./at";
import { running, start } from "./github";
import { links, site } from "./links";
import { create, query } from "./notion";

type Body = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export const between = (v: unknown, a: number, b: number) => (Number.isFinite(Number(v)) ? Math.min(b, Math.max(a, Math.round(Number(v)))) : null);
export const kick = async (flow: "prepare" | "render") => { if (!(await running(flow))) await start(flow); };

/** The choices of one link: how it is cut, how long, how many. */
export const choices = (b: Body) => ({ Mode: b.mode === "Full audio" ? "Full audio" : "Best parts", Seconds: between(b.seconds, 5, 900), Clips: between(b.clips, 1, 20), Picture: ["Original video", "New visuals"].includes(b.picture) ? b.picture : "Auto", Notes: String(b.notes ?? "").slice(0, 1800) });

/** Puts every new address of a text in Notion and starts the download. Used by the app and by the editor's chat. */
export async function addLinks(text: string, b: Body, again = false): Promise<{ added: number; note: string }> {
  const list = links(text);
  if (!list.length) throw new Say("Paste at least one link that starts with https://");
  if (list.length > 40) throw new Say("40 links at a time at most.");
  const old = new Set((await query("Sources")).filter((s) => s.Status !== "Failed").map((s) => s.Link)), fresh = again ? list : list.filter((l) => !old.has(l));
  if (!fresh.length) throw new Say(list.length > 1 ? "These links are already here." : "This link is already here.");
  for (const Link of [...fresh].reverse()) await create("Sources", { Name: `${site(Link)} · ${new URL(Link).pathname.slice(1, 60) || "link"}`, Link, Status: "New", ...choices(b) });
  await kick("prepare").catch(() => {}); // the clock starts it otherwise
  return { added: fresh.length, note: `${fresh.length} link${fresh.length > 1 ? "s" : ""} added.${fresh.length < list.length ? " The others were already here." : ""}` };
}
