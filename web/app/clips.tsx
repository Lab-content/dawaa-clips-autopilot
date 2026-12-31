"use client";
import { useEffect, useRef, useState } from "react";
import { useDraft } from "@/lib/store";
import { dir, long, slotName, when, type P, type Row } from "./types";

const GROUPS: [string, string[]][] = [["Waiting for your yes", ["To approve"]], ["Failed", ["Failed"]], ["In the queue", ["Queued", "Publishing"]], ["In the making", ["To render", "Rendering", "To redo", "Redoing"]], ["Posted", ["Published"]], ["Removed", ["Removed"]]];
const inOrder = (d: P["d"]) => GROUPS.flatMap(([, st]) => d.clips.filter((c) => st.includes(c.Status)));

/** Nothing leaves by a slip of the thumb: the button fills while it is held. */
export function Hold({ children, done }: { children: string; done: () => void }) {
  const [on, setOn] = useState(false), t = useRef<ReturnType<typeof setTimeout>>(undefined), stop = () => { clearTimeout(t.current); setOn(false); }, start = () => { if (on) return; navigator.vibrate?.(8); setOn(true); t.current = setTimeout(() => { navigator.vibrate?.([20, 40, 30]); setOn(false); done(); }, 850); };
  useEffect(() => () => clearTimeout(t.current), []);
  return <button className={`go hold ${on ? "on" : ""}`} data-l="go" data-t={children} onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => { if (["Enter", " "].includes(e.key) && !e.repeat) { e.preventDefault(); start(); } }} onKeyUp={stop} onBlur={stop}>{children}</button>;
}
const Cover = ({ c }: { c: Row }) => (c.Cover ? <img loading="lazy" src={`/api/file/${c.Cover}`} alt="" /> : <span className="none">{c.Status}</span>);

export function Clips({ d, act, show, go }: P) {
  const all = inOrder(d), reel = useRef<HTMLDivElement>(null), [i, setI] = useState(0), c = all[Math.min(i, all.length - 1)], at = (x: Row) => { const s = d.plan.find((y) => y.id === x.id)?.slot; return [x.Status === "Queued" && s ? slotName(s) : x.Status === "Published" ? when(x["Published at"]) : x.Status, long(x.Length)].filter(Boolean).join(", "); };
  if (!c) return <div className="stage tall"><h1>No clip yet</h1><p data-l="top">They appear here when the editor has worked on a link</p><button className="dot" data-l="dot" onClick={() => go("Add")}>Add a link</button></div>;
  const near = () => { const r = reel.current!; setI(Math.max(0, Math.min(all.length - 1, Math.round(r.scrollLeft / ((r.firstElementChild as HTMLElement).offsetWidth + 18))))); };
  return <>
    <div className="stage"><div className="gate"><div className="frame tele" data-l="frame" /><div className="reel" ref={reel} onScroll={near}>{all.slice(0, 40).map((x) => <button key={x.id} className={x === c ? "on" : ""} aria-label={x.Name} onClick={(e) => { if (x === c) show(x.id); else e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); }}><Cover c={x} /></button>)}</div></div>
      {c.Status === "To approve" && c.Video ? <Hold key={c.id} done={() => act("approve", { id: c.id }, "It is in the queue.")}>Hold to post</Hold> : <button className="go" data-l="go" onClick={() => show(c.id)}>Open</button>}
      <div className="under-name"><strong className="cut" dir={dir(c.Name)}>{c.Name}</strong><span>{at(c)}</span>{c.Status === "To approve" && <button className="link" onClick={() => show(c.id)}>Watch or change it</button>}</div></div>
    <div className="rest">{GROUPS.map(([name, st]) => { const list = d.clips.filter((x) => st.includes(x.Status)); return list.length > 0 && <section key={name}><h2>{name}, {list.length}</h2><div className="list">{list.map((x) => <button key={x.id} className="item" onClick={() => show(x.id)}><span className="grow"><span className="cut" dir="auto">{x.Name}</span><span className="small cut">{x.Error || at(x)}</span></span></button>)}</div></section>; })}</div></>;
}

export function ClipView({ c, d, act, show }: P & { c: Row }) {
  const [v, set, clear, changed] = useDraft({ caption: c.Caption as string, hashtags: c.Hashtags as string, slot: c.Slot as string }), [fix, setFix] = useState("");
  const out = ["Publishing", "Published"].includes(c.Status), working = ["To render", "Rendering", "Redoing"].includes(c.Status), at = d.plan.find((x) => x.id === c.id)?.slot, src = d.sources.find((s) => s.id === c.Source), free = d.plan.filter((x) => !x.id || x.id === c.id);
  const yes = () => act("approve", { id: c.id }, "It is in the queue."), again = c.Status === "Failed" && c.Project;
  return <>
    <div className="stage"><div className="frame film" data-l="frame">{c.Video ? <video key={c.Video} controls playsInline preload="metadata" poster={c.Cover ? `/api/file/${c.Cover}` : undefined} src={`/api/file/${c.Video}`} /> : <p>{c.Status === "Failed" ? "There is no video" : "It is being made, this takes a few minutes"}</p>}</div>
      {c.Status === "To approve" && c.Video ? <Hold done={yes}>Hold to post</Hold> : c.Status === "Removed" && c.Video ? <button className="go" data-l="go" onClick={yes}>Put it back in the queue</button> : c.Status === "Failed" && c.Video ? <button className="go" data-l="go" onClick={yes}>Try to post it again</button> : again ? <button className="go" data-l="go" onClick={() => act("render", { id: c.id }, "Rendering again.")}>Render it again</button>
        : c["Post link"] ? <a className="go" data-l="go" href={c["Post link"]} target="_blank" rel="noreferrer">Open on Instagram</a> : <button className="go" data-l="go" onClick={() => document.getElementById("change")?.scrollIntoView({ behavior: "smooth" })}>Change something</button>}
      <div className="under-name"><strong dir={dir(c.Name)}>{c.Name}</strong><span>{[c.Status === "Queued" && at ? `Leaves ${slotName(at)}${d.config.live ? "" : " if Live is on"}` : c.Status === "Published" ? `Posted ${when(c["Published at"])}` : c.Status, long(c.Length)].filter(Boolean).join(", ")}</span></div></div>
    <div className="rest">
      {c.Error && <p className="err">{c.Error}</p>}
      {c.Status === "Publishing" && <div className="alert warn"><div className="grow">Meta is working on it. If this stays here for more than half an hour, look at the account: is the clip online?<div className="row"><button className="btn" onClick={() => act("settle", { id: c.id, online: true })}>Yes, it is online</button><button className="btn" onClick={() => { if (confirm("Are you sure it is not online? It will be posted again.")) act("settle", { id: c.id, online: false }); }}>No, post it again</button></div></div></div>}
      {((again && c.Video) || src || (c.Status === "Published" && !c["Facebook id"] && d.config.facebook)) && <div className="row">{again && c.Video && <button className="btn" onClick={() => act("render", { id: c.id }, "Rendering again.")}>Render it again</button>}{c.Status === "Published" && !c["Facebook id"] && d.config.facebook && <button className="btn" onClick={() => act("facebook", { id: c.id })}>Send to Facebook again</button>}{src && <button className="btn" onClick={() => show(src.id)}>See its link</button>}</div>}
        <section id="change"><h2>Post</h2><label>Caption<textarea dir="auto" style={{ minHeight: 170 }} disabled={out} value={v.caption} onChange={(e) => set({ caption: e.target.value })} /></label>
          <label>Hashtags of this clip<input dir="auto" disabled={out} value={v.hashtags} onChange={(e) => set({ hashtags: e.target.value })} /></label><p className="small">Added by itself: {[d.config.credit && src?.Creator && "the name of the creator", d.config.hashtags].filter(Boolean).join(", ") || "nothing"}. Instagram takes 5 hashtags at most.</p>
          {!out && <><label>When<select value={v.slot} onChange={(e) => set({ slot: e.target.value })}><option value="">Next free time</option>{v.slot && !free.some((x) => x.slot === v.slot) && <option value={v.slot}>{slotName(v.slot)}</option>}{free.map((x) => <option key={x.slot} value={x.slot}>{slotName(x.slot)}</option>)}</select></label>
            <div className="row"><button className="btn main" disabled={!changed} onClick={async () => { if (await act("clip", { id: c.id, ...v })) clear(); }}>Save</button>{!working && c.Status !== "Removed" && <button className="btn" onClick={() => act("take", { id: c.id }, "Taken out of the queue.")}>Do not post</button>}</div></>}</section>
        {!out && !working && <section><h2>Change the montage</h2>{c.Status === "To redo" ? <p>Waiting for the editor: {c["Fix notes"]}</p> : <><label>What to change<textarea dir="auto" value={fix} placeholder="For example: start two seconds later, larger text" onChange={(e) => setFix(e.target.value)} /></label>
          <div className="row"><button className="btn" disabled={!fix.trim()} onClick={async () => { if (await act("redo", { id: c.id, notes: fix }, "The editor will change it.")) setFix(""); }}>Send to the editor</button></div></>}</section>}
    </div></>;
}
