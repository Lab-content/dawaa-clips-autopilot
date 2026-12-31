"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { AddForm } from "./add";
import { ClipView, Clips } from "./clips";
import { Icon } from "./icons";
import { Links, SourceView } from "./links";
import { Settings } from "./settings";
import { nb, slotName, when, type P } from "./types";

const TABS = ["Home", "Links", "Clips", "Stats"];
export default function App() {
  const [tab, setTab] = useState("Home"), [open, setOpen] = useState<string | null>(null), [toast, setToast] = useState(""), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = useCallback((t: string) => { setToast(t); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(""), 5000); }, []);
  const { d, err, act, busy } = useStore(say);
  useEffect(() => { navigator.serviceWorker?.register("/sw.js").catch(() => {}); }, []);
  const go = useCallback((t: string) => { setOpen(null); setTab(t); scrollTo(0, 0); }, []), show = useCallback((id: string) => { setOpen(id); scrollTo(0, 0); }, []);
  const p = { d: d!, act, show, go, say }, home = tab === "Home" && !open, src = d?.sources.find((s) => s.id === open), clip = d?.clips.find((c) => c.id === open);
  const item = (t: string, c?: string) => <button key={t} className={c} aria-current={tab === t && !open ? "page" : undefined} onClick={() => go(t)}><Icon n={t} />{t}</button>;
  return (
    <div className="shell">
      <div className={`wash ${busy ? "on" : ""}`} aria-hidden="true" />
      <header className={`top ${home ? "home" : ""}`}>{home ? <p className="label">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</p> : <h1>{src ? "Link" : clip ? "Clip" : tab}</h1>}
        {open ? <button className="btn" onClick={() => setOpen(null)}><Icon n="back" />Back</button> : <button className="btn icon set" aria-label={tab === "Settings" ? "Close settings" : "Settings"} onClick={() => go(tab === "Settings" ? "Home" : "Settings")}><Icon n={tab === "Settings" ? "x" : "Settings"} /></button>}</header>
      {(err || d?.error) && <p className="alert error" role="alert" style={{ marginBottom: 24 }}><span className="grow">{err || d?.error}</span></p>}
      {d && d.missing.length > 0 && tab !== "Settings" && <div className="alert warn" style={{ marginBottom: 24 }}><span className="grow">Setup is not finished: {d.missing.join(", ")} missing in Vercel.</span></div>}
      <main className="view" key={open ?? tab}>{!d ? !err && <div className="stack" role="status" aria-label="Loading"><div className="bone" style={{ height: 320 }} /><div className="bone" style={{ height: 180 }} /></div>
        : src ? <SourceView s={src} {...p} /> : clip ? <ClipView c={clip} {...p} /> : tab === "Home" ? <Home {...p} /> : tab === "Links" ? <Links {...p} /> : tab === "Clips" ? <Clips {...p} /> : tab === "Stats" ? <Stats {...p} /> : <Settings {...p} />}</main>
      <nav aria-label="Sections"><span className="brand"><img src="/mark.svg" alt="" />Dawaa Clips</span>{TABS.map((t) => item(t))}{item("Settings", "set")}</nav>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function Home(p: P) {
  const { d, act, show, go } = p, n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`, is = (...s: string[]) => d.clips.filter((c) => s.includes(c.Status)).length;
  const bad = is("Failed") + d.sources.filter((s) => s.Status === "Failed").length, yes = is("To approve"), work = is("To render", "Rendering", "To redo", "Redoing") + d.sources.filter((s) => ["New", "", "Preparing", "Ready", "Editing"].includes(s.Status)).length, next = d.plan[0], name = (id: string | null) => d.clips.find((c) => c.id === id)?.Name;
  const big = yes ? `${n(yes, "clip waits", "clips wait")} for your yes` : bad ? `${n(bad, "thing needs", "things need")} your help` : work ? `${n(work, "video is", "videos are")} on the way` : is("Queued") ? "Everything is ready to post" : "Paste a link to begin";
  const week = new Date(Date.parse(d.now) - 7 * 864e5).toISOString(), cells: [string, number, string][] = [["Links waiting", d.sources.filter((s) => ["New", "", "Preparing", "Ready", "Editing"].includes(s.Status)).length, "Links"], ["In the making", is("To render", "Rendering", "To redo", "Redoing"), "Clips"], ["In the queue", is("Queued"), "Clips"], ["Posted this week", d.clips.filter((c) => c.Status === "Published" && c["Published at"] >= week).length, "Stats"], ["Posted in total", is("Published"), "Stats"]];
  return (
    <div className="stack">
      <section className="hero"><h1>{big}</h1><ul>
        <li><Icon n="clock" /><span className="cut" dir="auto">{next ? `${slotName(next.slot)} · ${name(next.id) ?? "no clip ready"}` : d.config.asap ? "The next clip leaves as soon as it is ready" : "No posting time"}</span></li>
        <li><Icon n="live" /><span>{d.config.paused ? "Posting is paused" : d.config.live ? "Live is on: clips post by themselves" : "Live is off: nothing is posted"}</span></li></ul>
        {(yes > 0 || bad > 0) && <div className="row"><button className="btn main" onClick={() => go(yes || is("Failed") ? "Clips" : "Links")}>{yes ? "Watch them" : "See what happened"}</button><button className="btn" onClick={() => go("Links")}>See the links</button></div>}</section>
      <AddForm {...p} />
      <div className="two">
        <section className="card"><h2>Posting</h2>
          <label className="switch">Live: clips really go online<input type="checkbox" role="switch" checked={d.config.live} onChange={(e) => { if (!e.target.checked || confirm("Turn Live on? Clips in the queue will be posted by themselves on Instagram and Facebook.")) act("config", { config: { live: !d.config.live } }, d.config.live ? "Live is off." : "Live is on."); }} /></label>
          <label className="switch">Post as soon as a clip is ready<input type="checkbox" role="switch" checked={d.config.asap} onChange={() => act("config", { config: { asap: !d.config.asap } })} /></label>
          <label className="switch">Ask me before each post<input type="checkbox" role="switch" checked={d.config.approve} onChange={() => act("config", { config: { approve: !d.config.approve } })} /></label>
          <label className="switch">Pause<input type="checkbox" role="switch" checked={d.config.paused} onChange={() => act("config", { config: { paused: !d.config.paused } }, d.config.paused ? "Posting goes on." : "Posting is paused.")} /></label></section>
        <section className="card"><h2>Next posts</h2>{!d.plan.length && <p className="muted">Nothing waits. The next clip leaves as soon as it is ready.</p>}<div className="list">{d.plan.slice(0, 5).map((s) => s.id ? <button className="item" key={s.slot} onClick={() => show(s.id!)}><span className="muted num" style={{ width: 118 }}>{slotName(s.slot)}</span><span className="grow cut" dir="auto">{name(s.id)}</span></button>
          : <div className="item" key={s.slot}><span className="muted num" style={{ width: 118 }}>{slotName(s.slot)}</span><span className="muted">Free</span></div>)}</div></section>
      </div>
      <div className="stats">{cells.map(([t, v, to]) => <button key={t} className={v ? "" : "zero"} onClick={() => go(to)}><b>{v}</b><span>{t}</span></button>)}</div>
      <section className="card"><h2>Messages</h2>{!d.alerts.length && <p className="muted">Nothing to report.</p>}
        {d.alerts.map((a) => <div key={a.id} className={`alert ${a.Level}`}><div className="grow"><strong>{a.Name}</strong><div dir="auto">{a.Text}</div><span className="muted small">{when(a.created)}</span>{/^https:/.test(a.Link ?? "") && <> · <a href={a.Link} target="_blank" rel="noreferrer">Open</a></>}</div>
          <button className="x" aria-label={`Clear: ${a.Name}`} onClick={() => act("dismiss", { id: a.id }, "")}><Icon n="x" /></button></div>)}</section>
    </div>
  );
}

function Stats({ d, show }: P) {
  const pub = d.clips.filter((c) => c.Status === "Published"), mid = (k: string) => { const v = pub.map((c) => c[k]).filter((x) => typeof x === "number").sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
  if (!pub.length) return <p className="muted">The numbers appear here the day after the first post.</p>;
  return <div className="stack"><div className="stats">{["Views", "Likes", "Shares", "Saves"].map((k) => <button key={k} disabled><b>{nb(mid(k))}</b><span>{k}, middle clip</span></button>)}<button disabled><b>{mid("Kept %") === null ? "–" : mid("Kept %") + "%"}</b><span>Watched on average</span></button></div>
    <section className="card"><h2>Every post</h2><div className="scroll"><table><thead><tr><th>Clip</th><th>Views</th><th>Likes</th><th>Shares</th><th>Saves</th><th>Watched</th></tr></thead><tbody>{[...pub].sort((a, b) => String(b["Published at"]).localeCompare(a["Published at"])).map((c) => <tr key={c.id}><td><a href="#" onClick={(e) => { e.preventDefault(); show(c.id); }} dir="auto">{c.Name}</a><div className="muted small">{when(c["Published at"])}</div></td>
      <td>{nb(c.Views)}</td><td>{nb(c.Likes)}</td><td>{nb(c.Shares)}</td><td>{nb(c.Saves)}</td><td>{c["Kept %"] ? c["Kept %"] + "%" : "–"}</td></tr>)}</tbody></table></div></section></div>;
}
