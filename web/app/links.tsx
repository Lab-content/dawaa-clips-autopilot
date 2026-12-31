"use client";
import { useState } from "react";
import { site } from "@/lib/links";
import { useDraft } from "@/lib/store";
import { Choices, span, type Choice } from "./add";
import { long, tone, type P, type Row } from "./types";

const SAY: Record<string, string> = { "": "Waiting", New: "Waiting", Preparing: "Downloading and writing down the words", Ready: "Waiting for the editor", Editing: "Being edited", Done: "Done", Failed: "Failed", Archived: "Removed" };
const pc = (s: Row, d: P["d"]) => ((s.Mode || d.config.mode) === "Full audio" ? "whole audio" : `${s.Clips || d.config.clips} × ${span(s.Shortest || d.config.shortest, s.Longest || d.config.longest)}`);

export function Links({ d, show, go }: P) {
  const [old, setOld] = useState(false), list = d.sources.filter((s) => old || s.Status !== "Archived");
  if (!d.sources.length) return <div className="stack"><p className="muted">No link yet.</p><button className="btn main" onClick={() => go("Home")}>Add the first one</button></div>;
  return <div className="stack"><section className="card"><div className="list">{list.map((s) => <button key={s.id} className="item" onClick={() => show(s.id)}><span className="grow"><span className="cut" style={{ display: "block" }} dir="auto">{s.Name || s.Link}</span>
    {s.Error ? <span className="err small cut" style={{ display: "block" }}>{s.Error}</span> : <span className="muted small cut" style={{ display: "block" }}>{[site(s.Link), long(s.Length), pc(s, d)].filter(Boolean).join(" · ")}</span>}</span><span className={`pill ${tone(s.Status)}`}>{s.Status || "New"}</span></button>)}</div></section>
    <div className="row"><button className="btn" onClick={() => go("Home")}>Add videos</button>{d.sources.some((s) => s.Status === "Archived") && <button className="btn bad" onClick={() => setOld(!old)}>{old ? "Hide the removed ones" : "Show the removed ones"}</button>}</div></div>;
}

export function SourceView({ s, d, act, show }: P & { s: Row }) {
  const c = d.config, [v, set, clear, changed] = useDraft<Choice>({ mode: s.Mode || c.mode, shortest: s.Shortest || c.shortest, longest: s.Longest || c.longest, clips: s.Clips || c.clips, picture: (s.Picture || c.picture) === "New visuals" ? "New visuals" : "With the speaker", notes: s.Notes || "" }), made = d.clips.filter((x) => x.Source === s.id), busy = ["Preparing", "Editing"].includes(s.Status), over = ["Done", "Failed", "Archived"].includes(s.Status);
  return <div className="stack">
    <section className="card"><div className="row spread"><h2 className="grow" dir="auto" style={{ overflowWrap: "anywhere" }}>{s.Name || s.Link}</h2><span className={`pill ${tone(s.Status)}`}>{s.Status || "New"}</span></div>
      <p>{SAY[s.Status]}{s.Length ? ` · ${long(s.Length)}` : ""}{s.Creator ? ` · ${s.Creator}` : ""}</p>{s.Error && <p className="err">{s.Error}</p>}
      <div className="row">{/^https?:/.test(s.Link ?? "") && <a className="btn" href={s.Link} target="_blank" rel="noreferrer">Open the original</a>}<a className="btn" href={s.url || d.notion} target="_blank" rel="noreferrer">{s.Media ? "Read the transcript in Notion" : "Open in Notion"}</a></div></section>
    {made.length > 0 && <section className="card"><h2>Its clips</h2><div className="list">{made.map((x) => <button key={x.id} className="item" onClick={() => show(x.id)}><span className="grow cut" dir="auto">{x.Name}</span><span className={`pill ${tone(x.Status)}`}>{x.Status}</span></button>)}</div></section>}
    <section className="card"><h2>Choices</h2><Choices v={v} set={set} />{busy && <p className="muted small">Work is going on for this one, the choices can be changed when it is finished.</p>}
      <div className="row"><button className="btn main" disabled={busy || (!changed && !over)} onClick={async () => { if (await act("source", { id: s.id, ...v, again: over }, over ? "It goes back to the editor." : "Saved.")) clear(); }}>{over ? (s.Media ? "Edit again with these choices" : "Try the download again") : "Save"}</button>
        {s.Status !== "Archived" && <button className="btn bad" onClick={() => act("remove", { id: s.id }, "Removed.")}>Remove</button>}</div>{over && made.length > 0 && <p className="muted small">The clips that exist stay as they are.</p>}</section>
  </div>;
}
