"use client";
import { useState } from "react";
import { site } from "@/lib/links";
import { useDraft } from "@/lib/store";
import { Choices, span, type Choice } from "./add";
import { arabic, count, dir, long, tone, type P, type Row } from "./types";

const SAY: Record<string, string> = { "": "Waiting", New: "Waiting", Preparing: "Downloading and writing down the words", Ready: "Waiting for the editor", Editing: "Being edited", Done: "Done", Failed: "Failed", Archived: "Removed" };
const pc = (s: Row, d: P["d"]) => ((s.Mode || d.config.mode) === "Full audio" ? "whole audio" : `${s.Clips || d.config.clips} × ${span(s.Shortest || d.config.shortest, s.Longest || d.config.longest)}`);

export const making = (s: string) => ["New", "", "Preparing", "Ready", "Editing"].includes(s);
const STEPS = ["Download", "Words", "Montage", "Video", "Post"];
/** How far a link is: 0 to 5, and whether something moves right now. */
function step(s: Row, clips: Row[]): [number, boolean] {
  if (["", "New"].includes(s.Status)) return [.2, true]; if (s.Status === "Preparing") return [1.3, true]; if (s.Status === "Ready") return [2.1, true]; if (s.Status === "Editing") return [2.6, true];
  const mine = clips.filter((c) => c.Source === s.id), is = (...x: string[]) => mine.some((c) => x.includes(c.Status));
  if (is("To redo", "Redoing")) return [2.6, true]; if (is("To render", "Rendering")) return [3.5, true]; if (is("Queued", "To approve", "Publishing")) return [4.4, true]; return [s.Status === "Failed" && !s.Media ? .6 : mine.length ? 5 : 2, false];
}
function Voice({ s, d, show }: { s: Row; d: P["d"]; show?: (id: string) => void }) {
  const [n, live] = step(s, d.clips), t = s.Name || s.Link;
  return <><div className="wave" data-l="wave" data-at={(n / 5).toFixed(3)} data-live={live} /><ol className="steps">{STEPS.map((x, i) => <li key={x} aria-current={live && i === Math.floor(n) ? "step" : undefined} className={i < Math.floor(n) ? "did" : ""}>{x}</li>)}</ol>
    {show ? <button className={`words ${arabic(t) ? "ar" : ""}`} dir={dir(t)} onClick={() => show(s.id)}>{t}</button> : <h2 className={`words ${arabic(t) ? "ar" : ""}`} dir={dir(t)}>{t}</h2>}</>;
}

export function Links({ d, show, paste }: P & { paste: () => void }) {
  const [old, setOld] = useState(false), list = d.sources.filter((s) => old || s.Status !== "Archived"), here = d.sources.filter((s) => s.Status !== "Archived"), now = here.find((s) => ["Preparing", "Editing"].includes(s.Status)) ?? here.find((s) => step(s, d.clips)[1]) ?? here[0], live = now && step(now, d.clips)[1], more = here.filter((s) => s !== now && making(s.Status)).length;
  return <>
    <div className="stage">{now ? <><h1>{live ? (now.Status === "Done" ? "Almost there" : SAY[now.Status]) : now.Status === "Failed" ? "This one failed" : "All done"}</h1><p>{more ? `${count(more, "more link waits", "more links wait")} behind it` : live ? "It goes on by itself, you can close the app" : now.Error || "Send another one when you like"}</p><Voice s={now} d={d} show={show} /></>
      : <><h1>No link yet</h1><p>Paste one, the rest is done for you</p><div className="wave" data-l="wave" data-at={0} /></>}</div>
    <div className="rest"><button className="btn main" onClick={paste}>{now ? "Paste another" : "Paste a link"}</button>
      {list.length > 0 && <section><h2>Every link</h2><div className="list">{list.map((s) => <button key={s.id} className="item" onClick={() => show(s.id)}><span className="grow"><span className="cut" dir="auto">{s.Name || s.Link}</span><span className="small cut">{s.Error || [site(s.Link), long(s.Length), pc(s, d)].filter(Boolean).join(", ")}</span></span><span className={`pill ${tone(s.Status)}`}>{s.Status || "New"}</span></button>)}</div>
        {d.sources.some((s) => s.Status === "Archived") && <button className="link" onClick={() => setOld(!old)}>{old ? "Hide the removed ones" : "Show the removed ones"}</button>}</section>}</div></>;
}

export function SourceView({ s, d, act, show }: P & { s: Row }) {
  const c = d.config, [v, set, clear, changed] = useDraft<Choice>({ mode: s.Mode || c.mode, shortest: s.Shortest || c.shortest, longest: s.Longest || c.longest, clips: s.Clips || c.clips, picture: (s.Picture || c.picture) === "New visuals" ? "New visuals" : "With the speaker", notes: s.Notes || "" }), made = d.clips.filter((x) => x.Source === s.id), busy = ["Preparing", "Editing"].includes(s.Status), over = ["Done", "Failed", "Archived"].includes(s.Status);
  return <>
    <div className="stage"><h1>{SAY[s.Status]}</h1><p>{s.Error || [long(s.Length), s.Creator].filter(Boolean).join(", ") || pc(s, d)}</p><Voice s={s} d={d} /></div>
    <div className="rest">
      <div className="row">{/^https?:/.test(s.Link ?? "") && <a className="btn" href={s.Link} target="_blank" rel="noreferrer">Open the original</a>}<a className="btn" href={s.url || d.notion} target="_blank" rel="noreferrer">{s.Media ? "Read the transcript in Notion" : "Open in Notion"}</a></div>
      {made.length > 0 && <section><h2>Its clips</h2><div className="list">{made.map((x) => <button key={x.id} className="item" onClick={() => show(x.id)}><span className="grow cut" dir="auto">{x.Name}</span><span className={`pill ${tone(x.Status)}`}>{x.Status}</span></button>)}</div></section>}
      <section><h2>Choices</h2><Choices v={v} set={set} />{busy && <p className="small">Work is going on for this one, the choices can be changed when it is finished.</p>}
        <div className="row"><button className="btn main" disabled={busy || (!changed && !over)} onClick={async () => { if (await act("source", { id: s.id, ...v, again: over }, over ? "It goes back to the editor." : "Saved.")) clear(); }}>{over ? (s.Media ? "Edit again with these choices" : "Try the download again") : "Save"}</button>
          {s.Status !== "Archived" && <button className="btn" onClick={() => act("remove", { id: s.id }, "Removed.")}>Remove</button>}</div>{over && made.length > 0 && <p className="small">The clips that exist stay as they are.</p>}</section>
    </div></>;
}
