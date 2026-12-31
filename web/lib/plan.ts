// When does each clip leave? Pure, shared by the screen and by the clock. Hours are Morocco time, which is UTC all year since September 2026.
export type Cfg = { live: boolean; paused: boolean; slots: string[]; min_gap_minutes: number; catchup_hours: number; asap?: boolean };
export const WAIT = 45 * 6e4; // a site asked to slow down: the same 45 minutes as in pipeline/prepare.py
export type Clip = { id: string; Status: string; Slot: string; Priority: number | null; Tries: number | null; created: string; "Published at": string };

export const slotTime = (s: string) => Date.parse(s + ":00Z");
export function slots(cfg: Cfg, from: number, days: number): string[] {
  const out: string[] = [];
  for (let d = -1; d <= days; d++) { const day = new Date(from + d * 864e5).toISOString().slice(0, 10); for (const h of [...cfg.slots].sort()) out.push(`${day}T${h}`); }
  return out;
}
const used = (clips: Clip[]) => new Set(clips.filter((c) => c.Status === "Published" || c.Status === "Publishing").map((c) => c.Slot));
/** The last post, and the first minute the next one may leave. */
const lastPost = (clips: Clip[]) => Math.max(0, ...clips.filter((c) => c.Status === "Published" || c.Status === "Publishing").map((c) => Date.parse(c["Published at"]) || 0));
const minute = (t: number) => new Date(t).toISOString().slice(0, 16);
/** Best first: a clip fixed on this slot, then never failed, then priority, then the oldest. A clip fixed on a later slot waits for it. */
function pick(waiting: Clip[], slot: string) {
  const free = waiting.filter((c) => !c.Slot || c.Slot <= slot);
  return free.sort((a, b) => Number(b.Slot === slot) - Number(a.Slot === slot) || (a.Tries || 0) - (b.Tries || 0) || (b.Priority || 0) - (a.Priority || 0) || a.created.localeCompare(b.created))[0];
}
export function plan(cfg: Cfg, clips: Clip[], now: number, days = 7): { slot: string; id: string | null }[] {
  let waiting = clips.filter((c) => c.Status === "Queued");
  const busy = used(clips);
  if (cfg.asap) { // no fixed hours: each clip leaves as soon as it is ready, one gap after the other
    const out: { slot: string; id: string | null }[] = [], gap = cfg.min_gap_minutes * 6e4;
    for (let t = Math.max(now, lastPost(clips) + gap); waiting.length; t += gap) {
      const soonest = Math.min(...waiting.map((c) => (c.Slot ? slotTime(c.Slot) : 0))); t = Math.max(t, soonest);
      const got = pick(waiting, minute(t)); if (!got) break;
      waiting = waiting.filter((c) => c !== got); out.push({ slot: minute(t), id: got.id });
    }
    return out;
  }
  return slots(cfg, now, days).filter((s) => !busy.has(s) && slotTime(s) + cfg.catchup_hours * 36e5 > now).map((slot) => {
    const got = pick(waiting, slot);
    if (got) waiting = waiting.filter((c) => c !== got);
    return { slot, id: got?.id ?? null };
  });
}
/** What must leave now, or null. A slot can still be served a few hours late, never twice, and posts keep their distance. */
export function due(cfg: Cfg, clips: Clip[], now: number): { slot: string; id: string } | null {
  if (!cfg.live || cfg.paused) return null;
  if (now - lastPost(clips) < cfg.min_gap_minutes * 6e4) return null;
  if (cfg.asap) { const slot = minute(now), got = used(clips).has(slot) ? undefined : pick(clips.filter((c) => c.Status === "Queued"), slot); return got ? { slot, id: got.id } : null; }
  const busy = used(clips), slot = slots(cfg, now, 0).filter((s) => !busy.has(s) && slotTime(s) <= now && now < slotTime(s) + cfg.catchup_hours * 36e5).at(-1);
  const got = slot && pick(clips.filter((c) => c.Status === "Queued"), slot);
  return got ? { slot: slot!, id: got.id } : null;
}

const TODAY = ["Do you have another one to send?", "One link is enough, the rest is done for you.", "Is there a dars worth sharing today?", "Paste a link and it is on its way.", "A short reminder can reach someone tonight."];
/** Once a day, at the chosen hour: a question if no link came today and nothing is on its way. "quiet": the hour has come but there is nothing to ask. */
export function ask(cfg: { remind: boolean; remind_at: string; paused: boolean }, sources: { Status: string; created: string }[], clips: { Status: string }[], asked: string | undefined, t: number): "early" | "quiet" | string {
  const day = minute(t).slice(0, 10); if (!cfg.remind || cfg.paused || asked === day || minute(t).slice(11) < cfg.remind_at) return "early";
  return moving(sources, clips, day) ? "quiet" : TODAY[Math.floor(t / 864e5) % TODAY.length];
}
/** Did a link come today, or is a video on its way? */
export const moving = (sources: { Status: string; created: string }[], clips: { Status: string }[], day: string) => sources.some((s) => (s.Status !== "Archived" && s.created.slice(0, 10) === day) || ["", "New", "Preparing", "Ready", "Editing"].includes(s.Status)) || clips.some((c) => !["Published", "Removed", "Failed"].includes(c.Status));
