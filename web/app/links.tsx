"use client";
import { useState } from "react";
import { site } from "@/lib/links";
import { useDraft } from "@/lib/store";
import { Choices, span, type Choice } from "./add";
import { dir, long, tone, type P, type Row } from "./types";
import { Card, Chips, Icon, Ring, Thumb } from "./ui";

export const SAY: Record<string, string> = { "": "Waiting", New: "Waiting", Preparing: "Downloading and writing down the words", Ready: "Waiting for the editor", Editing: "Being edited", Done: "Done", Failed: "Failed", Archived: "Removed" };
const pc = (s: Row, d: P["d"]) => ((s.Mode || d.config.mode) === "Full audio" ? "whole audio" : `${s.Clips || d.config.clips} × ${span(s.Shortest || d.config.shortest, s.Longest || d.config.longest)}`);

export const making = (s: string) => ["New", "", "Preparing", "Ready", "Editing"].includes(s);
const STEPS: [string, string, string][] = [["Download", "down", "The original is saved in your Drive"], ["Words", "words", "Everything that is said, written down"], ["Montage", "cut", "The editor builds the new video"], ["Video", "clip", "It is rendered and checked"], ["Post", "send", "Instagram, then your other accounts"]];
/** How far a link is: 0 to 5, and whether something moves right now. */
export function step(s: Row, clips: Row[]): [number, boolean] {
  if (["", "New"].includes(s.Status)) return [.2, true]; if (s.Status === "Preparing") return [1.3, true]; if (s.Status === "Ready") return [2.1, true]; if (s.Status === "Editing") return [2.6, true];
  const mine = clips.filter((c) => c.Source === s.id), is = (...x: string[]) => mine.some((c) => x.includes(c.Status));
  if (is("To redo", "Redoing")) return [2.6, true]; if (is("To render", "Rendering")) return [3.5, true]; if (is("Queued", "To approve", "Publishing")) return [4.4, true]; return [s.Status === "Failed" && !s.Media ? .6 : mine.length ? 5 : 2, false];
}
const SHOW: [string, string][] = [["all", "All"], ["work", "Working"], ["done", "Done"], ["bad", "Failed"], ["old", "Removed"]];

export function Links({ d, show, go }: P) {
  const [f, setF] = useState("all"), [q, setQ] = useState(""), of = (s: Row) => (s.Status === "Archived" ? "old" : s.Status === "Failed" ? "bad" : step(s, d.clips)[1] ? "work" : "done"), chips = SHOW.filter(([k]) => ["all", "work", "done"].includes(k) || d.sources.some((s) => of(s) === k)), word = q.trim().toLowerCase();
  const list = d.sources.filter((s) => (f === "all" ? of(s) !== "old" : of(s) === f) && (!word || `${s.Name} ${s.Link} ${s.Creator}`.toLowerCase().includes(word)));
  if (!d.sources.length) return <div className="page"><div className="empty"><Ring v={0} size={96}><Icon n="link" /></Ring><h2>No link yet</h2><p className="soft">Paste one, the rest is done for you.</p><button className="btn main" onClick={() => go("Add")}>Add a link</button></div></div>;
  return <><label className="search"><Icon n="search" /><input type="search" aria-label="Search the links" placeholder="Search links" value={q} onChange={(e) => setQ(e.target.value)} /></label><Chips label="Which links" of={chips} value={f} set={setF} />
    <div className="page">{!list.length && <p className="soft">Nothing here.</p>}{list.map((s) => { const [n, live] = step(s, d.clips), c = d.clips.find((x) => x.Source === s.id && x.Cover); return <button key={s.id} className="card link" onClick={() => show(s.id)}><Thumb c={c} n={s.Status === "Failed" ? "alert" : "link"} /><span className="grow"><strong className="cut" dir="auto">{s.Name || s.Link}</strong><small className="cut">{s.Error || [site(s.Link), long(s.Length)].filter(Boolean).join(", ") || pc(s, d)}</small>{live ? <span className="track"><i style={{ width: `${n * 20}%` }} /></span> : <span className={`pill ${tone(s.Status)}`}>{s.Status || "New"}</span>}{live && <small>{s.Status === "Done" ? "Almost there" : SAY[s.Status]}</small>}</span><Icon n="next" /></button>; })}</div></>;
}

export function SourceView({ s, d, act, show }: P & { s: Row }) {
  const c = d.config, [v, set, clear, changed] = useDraft<Choice>({ mode: s.Mode || c.mode, shortest: s.Shortest || c.shortest, longest: s.Longest || c.longest, clips: s.Clips || c.clips, picture: (s.Picture || c.picture) === "New visuals" ? "New visuals" : "With the speaker", notes: s.Notes || "" }), made = d.clips.filter((x) => x.Source === s.id), busy = ["Preparing", "Editing"].includes(s.Status), over = ["Done", "Failed", "Archived"].includes(s.Status);
  const [n, live] = step(s, d.clips), cover = made.find((x) => x.Cover), bad = s.Status === "Failed";
  return <div className="page">
    <Card className="hero"><Thumb c={cover} n={bad ? "alert" : "link"} /><h2 dir={dir(s.Name || s.Link)}>{s.Name || s.Link}</h2>{s.Creator && <small>{s.Creator}</small>}
      <div className="three"><div><small>Length</small><b>{long(s.Length) || "–"}</b></div><div><small>Videos</small><b>{made.length || (s.Mode === "Full audio" ? 1 : s.Clips || c.clips)}</b></div><div><small>Status</small><b>{s.Status === "Archived" ? "Removed" : s.Status || "New"}</b></div></div></Card>
    {s.Error && <p className="trouble"><Icon n="alert" /><span>{s.Error}</span></p>}
    <Card title="Steps" side={<small>{Math.round(n * 20)}%</small>}><ol className="list steps">{STEPS.map(([t, i, say], k) => { const did = k < Math.floor(n), on = !did && k === Math.floor(n) && live; return <li key={t} className={`item ${did ? "did" : on ? "on" : ""}`}><span className="thumb"><Icon n={i} /></span><span className="grow">{t}<small>{on && s.Status !== "Done" ? SAY[s.Status] : say}</small></span>{did ? <span className="tick"><Icon n="check" /></span> : on ? <span className="spin" /> : null}</li>; })}</ol></Card>
    {made.length > 0 && <Card title="Its clips"><div className="list">{made.map((x) => <button key={x.id} className="item" onClick={() => show(x.id)}><Thumb c={x} /><span className="grow"><span className="cut" dir="auto">{x.Name}</span><small>{x.Status}</small></span><Icon n="next" /></button>)}</div></Card>}
    <Card title="Choices"><Choices v={v} set={set} />{busy && <p className="soft">Work is going on for this one, the choices can be changed when it is finished.</p>}
      <button className="btn main" disabled={busy || (!changed && !over)} onClick={async () => { if (await act("source", { id: s.id, ...v, again: over }, over ? "It goes back to the editor." : "Saved.")) clear(); }}>{over ? (s.Media ? "Edit again with these choices" : "Try the download again") : "Save"}</button>{over && made.length > 0 && <small>The clips that exist stay as they are.</small>}</Card>
    <Card title="More"><div className="list">{/^https?:/.test(s.Link ?? "") && <a className="item" href={s.Link} target="_blank" rel="noreferrer"><span className="grow">Open the original</span><Icon n="next" /></a>}<a className="item" href={s.url || d.notion} target="_blank" rel="noreferrer"><span className="grow">{s.Media ? "Read the transcript in Notion" : "Open in Notion"}</span><Icon n="next" /></a>{s.Status !== "Archived" && <button className="item bad" onClick={() => act("remove", { id: s.id }, "Removed.")}>Remove this link</button>}</div></Card>
  </div>;
}
