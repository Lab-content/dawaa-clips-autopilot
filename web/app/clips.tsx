"use client";
import { useState } from "react";
import { useDraft } from "@/lib/store";
import { long, slotName, tone, when, type P, type Row } from "./types";

const GROUPS: [string, string[]][] = [["Waiting for your yes", ["To approve"]], ["Failed", ["Failed"]], ["In the queue", ["Queued", "Publishing"]], ["In the making", ["To render", "Rendering", "To redo", "Redoing"]], ["Posted", ["Published"]], ["Removed", ["Removed"]]];
export function Clips({ d, show }: P) {
  if (!d.clips.length) return <p className="muted">Clips appear here when the editor has worked on a link.</p>;
  return <div className="stack">{GROUPS.map(([name, st]) => { const list = d.clips.filter((c) => st.includes(c.Status)); return list.length > 0 && <section className="card" key={name}><h2>{name} <span className="muted">{list.length}</span></h2><div className="clips">{list.map((c) => { const at = d.plan.find((x) => x.id === c.id)?.slot;
    return <button key={c.id} onClick={() => show(c.id)}>{c.Cover ? <img className="cover" loading="lazy" src={`/api/file/${c.Cover}`} alt="" /> : <span className="cover">{c.Status}</span>}<span style={{ minWidth: 0 }}><span className="cut" style={{ display: "block" }} dir="auto">{c.Name}</span><span className="muted small">{c.Status === "Queued" && at ? slotName(at) : c.Status === "Published" ? when(c["Published at"]) : c.Status}{c.Length ? ` · ${long(c.Length)}` : ""}</span></span></button>; })}</div></section>; })}</div>;
}

export function ClipView({ c, d, act, show }: P & { c: Row }) {
  const [v, set, clear, changed] = useDraft({ caption: c.Caption as string, hashtags: c.Hashtags as string, slot: c.Slot as string }), [fix, setFix] = useState("");
  const out = ["Publishing", "Published"].includes(c.Status), working = ["To render", "Rendering", "Redoing"].includes(c.Status), at = d.plan.find((x) => x.id === c.id)?.slot, src = d.sources.find((s) => s.id === c.Source), free = d.plan.filter((x) => !x.id || x.id === c.id);
  return <div className="stack">
    <section className="card"><div className="row spread"><h2 className="grow" dir="auto">{c.Name}</h2><span className={`pill ${tone(c.Status)}`}>{c.Status}</span></div>
      <p className="muted">{[c.Status === "Queued" && at && `Leaves ${slotName(at)}${d.config.live ? "" : " if Live is on"}`, c.Status === "Published" && `Posted ${when(c["Published at"])}`, long(c.Length)].filter(Boolean).join(" · ")}</p>
      {c.Error && <p className="err">{c.Error}</p>}
      {c.Status === "Publishing" && <div className="alert warn"><div className="grow">Meta is working on it. If this stays here for more than half an hour, look at the account: is the clip online?<div className="row" style={{ marginTop: 12 }}><button className="btn" onClick={() => act("settle", { id: c.id, online: true })}>Yes, it is online</button><button className="btn" onClick={() => { if (confirm("Are you sure it is not online? It will be posted again.")) act("settle", { id: c.id, online: false }); }}>No, post it again</button></div></div></div>}
      <div className="row">{["To approve", "Removed"].includes(c.Status) && c.Video && <button className="btn main" onClick={() => act("approve", { id: c.id }, "It is in the queue.")}>{c.Status === "Removed" ? "Put it back in the queue" : "Yes, post it"}</button>}
        {c.Status === "Failed" && c.Video && <button className="btn main" onClick={() => act("approve", { id: c.id }, "It is in the queue.")}>Try to post it again</button>}{c.Status === "Failed" && c.Project && <button className="btn" onClick={() => act("render", { id: c.id }, "Rendering again.")}>Render it again</button>}
        {c["Post link"] && <a className="btn main" href={c["Post link"]} target="_blank" rel="noreferrer">Open on Instagram</a>}{c.Status === "Published" && !c["Facebook id"] && d.config.facebook && <button className="btn" onClick={() => act("facebook", { id: c.id })}>Send to Facebook again</button>}
        {src && <button className="btn" onClick={() => show(src.id)}>See its link</button>}</div></section>
    <div className="two">
      <section className="card"><h2>Video</h2>{c.Video ? <video key={c.Video} className="player" controls playsInline preload="metadata" poster={c.Cover ? `/api/file/${c.Cover}` : undefined} src={`/api/file/${c.Video}`} /> : <p className="muted">{c.Status === "Failed" ? "There is no video." : "It is being made. This takes a few minutes."}</p>}</section>
      <div className="stack">
        <section className="card"><h2>Post</h2><label>Caption<textarea dir="auto" style={{ minHeight: 170 }} disabled={out} value={v.caption} onChange={(e) => set({ caption: e.target.value })} /></label>
          <label>Hashtags of this clip<input dir="auto" disabled={out} value={v.hashtags} onChange={(e) => set({ hashtags: e.target.value })} /></label><p className="muted small">Added by itself: {[d.config.credit && src?.Creator && "the name of the creator", d.config.hashtags].filter(Boolean).join(", ") || "nothing"}. Instagram takes 5 hashtags at most.</p>
          {!out && <><label>When<select value={v.slot} onChange={(e) => set({ slot: e.target.value })}><option value="">Next free time</option>{v.slot && !free.some((x) => x.slot === v.slot) && <option value={v.slot}>{slotName(v.slot)}</option>}{free.map((x) => <option key={x.slot} value={x.slot}>{slotName(x.slot)}</option>)}</select></label>
            <div className="row"><button className="btn main" disabled={!changed} onClick={async () => { if (await act("clip", { id: c.id, ...v })) clear(); }}>Save</button>{!working && c.Status !== "Removed" && <button className="btn bad" onClick={() => act("take", { id: c.id }, "Taken out of the queue.")}>Do not post</button>}</div></>}</section>
        {!out && !working && <section className="card"><h2>Change the montage</h2>{c.Status === "To redo" ? <p className="muted">Waiting for the editor: {c["Fix notes"]}</p> : <><label>What to change<textarea dir="auto" value={fix} placeholder="For example: start two seconds later, larger text" onChange={(e) => setFix(e.target.value)} /></label>
          <div className="row"><button className="btn" disabled={!fix.trim()} onClick={async () => { if (await act("redo", { id: c.id, notes: fix }, "The editor will change it.")) setFix(""); }}>Send to the editor</button></div></>}</section>}
      </div>
    </div>
  </div>;
}
