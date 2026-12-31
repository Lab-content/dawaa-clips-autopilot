// What a click changes on screen at once, while the server still saves it. Same rules as app/api/action/route.ts.
import type { Data } from "../app/types.ts";
import { plan, type Clip } from "./plan.ts";
/* eslint-disable @typescript-eslint/no-explicit-any */
const again = (d: Data): Data => ({ ...d, plan: plan(d.config, d.clips as unknown as Clip[], Date.parse(d.now)) });
const clip = (d: Data, id: string, o: object) => again({ ...d, clips: d.clips.map((c) => (c.id === id ? { ...c, ...o } : c)) });
const source = (d: Data, id: string, o: object): Data => ({ ...d, sources: d.sources.map((s) => (s.id === id ? { ...s, ...o } : s)) });
const given = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

export function optimistic(d: Data, type: string, b: Record<string, any>): Data {
  switch (type) {
    case "config": return again({ ...d, config: { ...d.config, ...b.config } });
    case "dismiss": return { ...d, alerts: d.alerts.filter((a) => a.id !== b.id) };
    case "source": { const s = d.sources.find((x) => x.id === b.id); return source(d, b.id, given({ Mode: b.mode, Shortest: b.shortest && Number(b.shortest), Longest: b.longest && Number(b.longest), Clips: b.clips && Number(b.clips), Picture: b.picture, Notes: b.notes, ...(b.again ? { Status: s?.Media ? "Ready" : "New", Error: "" } : {}) })); }
    case "remove": return source(d, b.id, { Status: "Archived" });
    case "clip": return clip(d, b.id, given({ Caption: b.caption, Hashtags: b.hashtags, Slot: b.slot, Priority: b.priority }));
    case "approve": return clip(d, b.id, { Status: "Queued", Error: "" });
    case "take": return clip(d, b.id, { Status: "Removed", Slot: "" });
    case "redo": return clip(d, b.id, { Status: "To redo", "Fix notes": b.notes, Error: "", Slot: "" });
    case "render": return clip(d, b.id, { Status: "To render", Error: "" });
    case "settle": return clip(d, b.id, b.online ? { Status: "Published" } : { Status: "Queued", Slot: "" });
    default: return d;
  }
}
