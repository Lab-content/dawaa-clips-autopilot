"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { links } from "@/lib/links";
import { useStore } from "@/lib/store";
import { Add } from "./add";
import { ClipView, Clips } from "./clips";
import { Links, SAY, SourceView, making, step } from "./links";
import { Phone } from "./phone";
import { Settings } from "./settings";
import { Stats } from "./stats";
import { count, dir, slotName, when, type P } from "./types";
import { Card, Icon, Ring, Switch, Thumb } from "./ui";

const TABS: [string, string][] = [["Home", "home"], ["Links", "link"], ["Add", "plus"], ["Clips", "clip"], ["Stats", "stats"]], PLACES = ["Add", "Home", "Links", "Clips", "Stats", "Settings", "Messages"];
type Place = { tab: string; open: string | null };
/** Where a notification, a shared video or an old address leads. */
function place(q: URLSearchParams): Place { const t = q.get("go") ?? ""; return { tab: PLACES.includes(t) ? t : "Home", open: q.get("open") }; }

export default function App() {
  const [at, setAt] = useState<Place>({ tab: "Home", open: null }), [text, setText] = useState(""), [toast, setToast] = useState(""), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = useCallback((t: string) => { setToast(t); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(""), 5000); }, []);
  const { d, err, act, busy } = useStore(say), { tab, open } = at;
  const move = useCallback((p: Place) => { history.pushState({ ...history.state, ...p }, ""); setAt(p); scrollTo(0, 0); }, []);
  const go = useCallback((t: string) => move({ tab: t, open: null }), [move]), show = useCallback((id: string) => move({ tab, open: id }), [move, tab]);
  const arrive = useCallback((url: string) => {
    const q = new URL(url, location.origin).searchParams, shared = links([q.get("url"), q.get("text"), q.get("title")].filter(Boolean).join(" ")), p = shared.length ? { tab: "Add", open: null } : place(q);
    if (shared.length) setText(shared.join("\n")); setAt(p); history.replaceState({ ...history.state, ...p }, "", "/"); scrollTo(0, 0);
  }, []);
  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    history.scrollRestoration = "manual";
    if (location.search) arrive(location.href); else history.replaceState({ ...history.state, tab: "Home", open: null }, "");
    const back = (e: PopStateEvent) => { setAt({ tab: e.state?.tab ?? "Home", open: e.state?.open ?? null }); scrollTo(0, 0); }, told = (e: MessageEvent) => { if (e.data?.url) arrive(e.data.url); }, seen = () => { if (!document.hidden) (navigator as Navigator & { clearAppBadge?: () => Promise<void> }).clearAppBadge?.().catch(() => {}); };
    seen(); addEventListener("popstate", back); navigator.serviceWorker?.addEventListener("message", told); document.addEventListener("visibilitychange", seen);
    return () => { removeEventListener("popstate", back); navigator.serviceWorker?.removeEventListener("message", told); document.removeEventListener("visibilitychange", seen); };
  }, [arrive]);
  const src = d?.sources.find((s) => s.id === open), clip = d?.clips.find((c) => c.id === open), on = src ? "Links" : clip ? "Clips" : tab, p = { d: d!, act, show, go, say }, deep = !!(src || clip) || ["Add", "Settings", "Messages"].includes(tab);
  const paste = async () => { navigator.vibrate?.(12); const t = await navigator.clipboard?.readText?.().catch(() => "") ?? "", n = links(t); if (n.length) setText(n.join("\n")); go("Add"); }, news = d?.alerts.length ?? 0;
  const title = src ? "Link" : clip ? "Clip" : tab === "Add" ? "New video" : tab;
  return (
    <div className={`shell ${busy ? "busy" : ""}`}>
      <header className="top">{deep ? <button className="round" aria-label="Back" onClick={() => { if (history.length > 1) history.back(); else go("Home"); }}><Icon n="back" /></button> : tab === "Home" ? <div className="hello"><h1>Salam 👋</h1><p>Ready to share?</p></div> : <h1>{title}</h1>}
        {deep && <h1 className="mid">{title}</h1>}
        {deep ? <span className="round ghost" /> : <div className="row"><button className="round" aria-label={news ? `Messages, ${news}` : "Messages"} onClick={() => go("Messages")}><Icon n="bell" />{news > 0 && <i className="badge">{news > 9 ? "9+" : news}</i>}</button><button className="round" aria-label="Settings" onClick={() => go("Settings")}><Icon n="gear" /></button></div>}</header>
      {(err || d?.error || (d && d.missing.length > 0)) && <p className="trouble" role="alert"><Icon n="alert" /><span>{err || d?.error || `Setup is not finished: ${d!.missing.join(", ")} missing in Vercel.`}</span></p>}
      <main className="view" key={open ?? tab}>
        {!d ? !err && <div className="page" role="status" aria-label="Loading"><div className="bone" style={{ height: 64 }} /><div className="bone" style={{ height: 190 }} /><div className="bone" style={{ height: 170 }} /></div>
          : src ? <SourceView s={src} {...p} /> : clip ? <ClipView c={clip} {...p} /> : tab === "Home" ? <Home {...p} paste={paste} /> : tab === "Add" ? <Add {...p} text={text} setText={setText} /> : tab === "Links" ? <Links {...p} /> : tab === "Clips" ? <Clips {...p} /> : tab === "Stats" ? <Stats {...p} /> : tab === "Messages" ? <Messages {...p} /> : <Settings {...p} />}
      </main>
      <nav aria-label="Sections">{TABS.map(([t, n]) => <button key={t} className={t === "Add" ? "add" : ""} aria-label={t === "Add" ? "Paste a link" : undefined} aria-current={on === t ? "page" : undefined} onClick={() => (t === "Add" ? paste() : go(t))}><Icon n={n} />{t !== "Add" && <span>{t}</span>}</button>)}</nav>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function Home({ d, act, show, go, say, paste }: P & { paste: () => void }) {
  const is = (...s: string[]) => d.clips.filter((c) => s.includes(c.Status)).length, waiting = d.sources.filter((s) => making(s.Status)).length, bad = is("Failed") + d.sources.filter((s) => s.Status === "Failed").length, yes = is("To approve"), work = is("To render", "Rendering", "To redo", "Redoing"), clipOf = (id: string | null) => d.clips.find((c) => c.id === id);
  const now = d.sources.find((s) => ["Preparing", "Editing"].includes(s.Status)) ?? d.sources.find((s) => s.Status !== "Archived" && step(s, d.clips)[1]), at = now ? step(now, d.clips)[0] / 5 : 0;
  const today = Date.parse(d.now.slice(0, 10)), pub = d.clips.filter((c) => c.Status === "Published" && c["Published at"]), week = Array.from({ length: 7 }, (_, i) => { const day = new Date(today - (6 - i) * 864e5), key = day.toISOString().slice(0, 10); return { key, name: day.toLocaleDateString("en-GB", { weekday: "narrow", timeZone: "UTC" }), full: day.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" }), n: pub.filter((c) => c["Published at"].slice(0, 10) === key).length }; }), sum = week.reduce((a, x) => a + x.n, 0), top = Math.max(1, ...week.map((x) => x.n)), days = week.filter((x) => x.n).length;
  const facts: [string, number, string, string][] = [["Links waiting", waiting, "Links", "a"], ["In the making", work, "Clips", "b"], ["In the queue", is("Queued"), "Clips", "c"], ["Posted in total", pub.length, "Stats", "d"]];
  const flip = (k: "asap" | "approve") => act("config", { config: { [k]: !d.config[k] } });
  return <div className="page">
    <button className="btn main big" onClick={paste}><Icon n="link" />Paste a link</button>
    {(yes > 0 || bad > 0) && <button className="card call" onClick={() => go(yes || is("Failed") ? "Clips" : "Links")}><span className="dotted"><Icon n={yes ? "play" : "alert"} /></span><span className="grow"><strong>{yes ? `${count(yes, "clip waits", "clips wait")} for your yes` : `${count(bad, "thing needs", "things need")} your help`}</strong><small>{yes ? "Watch and post" : "See what happened"}</small></span><Icon n="next" /></button>}
    <Phone d={d} say={say} home />
    <Card title={now ? "Your video" : "This week"} side={now && <button className="more" onClick={() => show(now.id)}>Details</button>}>
      <div className="progress"><button className="plain" aria-label={now ? `${SAY[now.Status]}. Open` : "See the stats"} onClick={() => (now ? show(now.id) : go("Stats"))}><Ring v={now ? at : days / 7}><b>{now ? `${Math.round(at * 100)}%` : `${days}/7`}</b>{!now && <small>days</small>}</Ring></button>
        <div className="facts">{facts.map(([t, v, to, k]) => <button key={t} onClick={() => go(to)}><i className={k} /><span>{t}</span><b>{v}</b></button>)}</div></div>
      {now && <p className="line" dir={dir(now.Name || now.Link)}>{now.Name || now.Link}</p>}{now && <small>{now.Status === "Done" ? "The video is being finished" : SAY[now.Status]}</small>}</Card>
    <Card title="Weekly activity" side={<small>{count(sum, "post", "posts")}</small>}><div className="bars">{week.map((x, i) => <div key={x.key} className={i === 6 ? "today" : ""} role="img" aria-label={`${x.full}: ${count(x.n, "post", "posts")}`}><span className="bar"><i style={{ height: `${x.n / top * 100}%`, animationDelay: `${i * 50}ms` }} /></span><b>{x.name}</b></div>)}</div></Card>
    <Card title="Quick actions" className="bare"><div className="quick">{([["Paste a link", "link", "a", paste], ["Upload a file", "up", "b", () => go("Add")], ["Watch clips", "play", "c", () => go("Clips")], ["See stats", "stats", "d", () => go("Stats")]] as [string, string, string, () => void][]).map(([t, n, k, f]) => <button key={t} className="card" onClick={f}><span className={`tint ${k}`}><Icon n={n} /></span>{t}</button>)}</div></Card>
    <Card title="Next posts">{!d.plan.length ? <p className="soft">Nothing waits. The next clip leaves as soon as it is ready.</p> : <div className="list">{d.plan.slice(0, 5).map((s) => { const c = clipOf(s.id); return c ? <button className="item" key={s.slot} onClick={() => show(c.id)}><Thumb c={c} /><span className="grow"><span className="cut" dir="auto">{c.Name}</span><small>{slotName(s.slot)}</small></span><Icon n="next" /></button> : <div className="item" key={s.slot}><span className="thumb"><Icon n="clock" /></span><span className="grow"><span className="cut">Free</span><small>{slotName(s.slot)}</small></span></div>; })}</div>}</Card>
    <Card title="Posting">
      <Switch on={d.config.live} set={() => { if (d.config.live || confirm("Turn Live on? Clips in the queue will be posted by themselves on the accounts chosen in Settings.")) act("config", { config: { live: !d.config.live } }, d.config.live ? "Live is off." : "Live is on."); }}>Live<small>Clips really go online</small></Switch>
      <Switch on={d.config.asap} set={() => flip("asap")}>Post as soon as a clip is ready</Switch><Switch on={d.config.approve} set={() => flip("approve")}>Ask me before each post</Switch>
      <Switch on={d.config.paused} set={() => act("config", { config: { paused: !d.config.paused } }, d.config.paused ? "Posting goes on." : "Posting is paused.")}>Pause</Switch></Card>
  </div>;
}

function Messages({ d, act }: P) {
  if (!d.alerts.length) return <div className="page"><div className="empty"><Ring v={1} size={96}><Icon n="check" /></Ring><h2>Nothing to report</h2></div></div>;
  return <div className="page">{d.alerts.map((a) => <div key={a.id} className={`card note ${a.Level}`}><span className={`tint ${a.Level === "error" || a.Level === "warn" ? "b" : "a"}`}><Icon n={a.Level === "error" || a.Level === "warn" ? "alert" : a.Level === "ok" ? "check" : "bell"} /></span><div className="grow"><strong>{a.Name}</strong><p dir={dir(a.Text)}>{a.Text}</p><small>{when(a.created)}</small>{/^https:/.test(a.Link ?? "") && <a className="more" href={a.Link} target="_blank" rel="noreferrer">Open</a>}</div><button className="plain close" aria-label={`Clear: ${a.Name}`} onClick={() => act("dismiss", { id: a.id }, "")}><Icon n="x" /></button></div>)}</div>;
}
