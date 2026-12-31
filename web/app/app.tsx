"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { links } from "@/lib/links";
import { useStore } from "@/lib/store";
import { Add } from "./add";
import { ClipView, Clips } from "./clips";
import { Line } from "./line";
import { Links, SourceView, making } from "./links";
import { Phone } from "./phone";
import { Settings } from "./settings";
import { Stats } from "./stats";
import { count, dir, slotName, when, type P } from "./types";

const TABS: [string, string][] = [["Home", "Home"], ["Links", "Links"], ["Clips", "Clips"], ["Stats", "Stats"], ["Settings", "More"]];
type Place = { tab: string; open: string | null };
/** Where a notification, a shared video or an old address leads. */
function place(q: URLSearchParams): Place { const t = q.get("go") ?? ""; return { tab: ["Add", ...TABS.map((x) => x[0])].includes(t) ? t : "Home", open: q.get("open") }; }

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
  const src = d?.sources.find((s) => s.id === open), clip = d?.clips.find((c) => c.id === open), on = src ? "Links" : clip ? "Clips" : tab === "Add" ? "Home" : tab, p = { d: d!, act, show, go, say };
  const paste = async () => { navigator.vibrate?.(12); const t = await navigator.clipboard?.readText?.().catch(() => "") ?? "", n = links(t); if (n.length) setText(n.join("\n")); go("Add"); };
  const deep = !!(src || clip || tab === "Add");
  return (
    <div className={`shell ${busy ? "busy" : ""}`}>
      <Line />
      {deep && <button className="back" onClick={() => { if (history.length > 1) history.back(); else go("Home"); }}>Back</button>}
      <main className="view" key={open ?? tab}>
        {!d ? <div className="stage"><h1 data-l="top">{err ? "No connection" : "Athar"}</h1><p role="status">{err || "One moment"}</p><div className="wave" data-l="wave" data-at={1} data-live={!err} /></div>
          : src ? <SourceView s={src} {...p} /> : clip ? <ClipView c={clip} {...p} /> : tab === "Home" ? <Home {...p} paste={paste} /> : tab === "Add" ? <Add {...p} text={text} setText={setText} /> : tab === "Links" ? <Links {...p} paste={paste} /> : tab === "Clips" ? <Clips {...p} /> : tab === "Stats" ? <Stats {...p} /> : <Settings {...p} />}
      </main>
      {d && (err || d.error || d.missing.length > 0) && <p className="trouble" role="alert">{err || d.error || `Setup is not finished: ${d.missing.join(", ")} missing in Vercel.`}</p>}
      <nav aria-label="Sections" style={{ "--i": TABS.findIndex((t) => t[0] === on) } as React.CSSProperties}><i className="under" aria-hidden="true" />{TABS.map(([t, name]) => <button key={t} aria-current={on === t ? "page" : undefined} onClick={() => go(t)}>{name}</button>)}</nav>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function Home({ d, act, show, go, say, paste }: P & { paste: () => void }) {
  const is = (...s: string[]) => d.clips.filter((c) => s.includes(c.Status)).length, waiting = d.sources.filter((s) => making(s.Status)).length, bad = is("Failed") + d.sources.filter((s) => s.Status === "Failed").length, yes = is("To approve"), work = is("To render", "Rendering", "To redo", "Redoing") + waiting;
  const next = d.plan.find((x) => x.id), name = (id: string | null) => d.clips.find((c) => c.id === id)?.Name;
  const big = yes ? `${count(yes, "clip waits", "clips wait")} for your yes` : bad ? `${count(bad, "thing needs", "things need")} your help` : work ? `${count(work, "video is", "videos are")} on the way` : is("Queued") ? "Ready to post" : "Paste a link";
  const week = new Date(Date.parse(d.now) - 7 * 864e5).toISOString(), cells: [string, number, string][] = [["Links waiting", waiting, "Links"], ["In the making", is("To render", "Rendering", "To redo", "Redoing"), "Clips"], ["In the queue", is("Queued"), "Clips"], ["Posted this week", d.clips.filter((c) => c.Status === "Published" && c["Published at"] >= week).length, "Stats"], ["Posted in total", is("Published"), "Stats"]];
  const flip = (k: "asap" | "approve") => act("config", { config: { [k]: !d.config[k] } });
  return <>
    <div className="stage tall"><h1>{big}</h1>
      <p data-l="top">{(yes > 0 || bad > 0) ? <button className="link" onClick={() => go(yes || is("Failed") ? "Clips" : "Links")}>{yes ? "Watch them" : "See what happened"}</button> : d.config.paused ? "Posting is paused" : !d.config.live ? "Live is off, nothing is posted" : next ? <>Next post {slotName(next.slot)}</> : "It goes out as soon as it is ready"}</p>
      <button className="dot" data-l="dot" onClick={paste}>Paste</button></div>
    <div className="rest">
      <Phone d={d} say={say} home />
      <div className="stats">{cells.map(([t, v, to]) => <button key={t} onClick={() => go(to)}><b>{v}</b><span>{t}</span></button>)}</div>
      <section><h2>Next posts</h2>{!d.plan.length ? <p>Nothing waits. The next clip leaves as soon as it is ready.</p> : <div className="list">{d.plan.slice(0, 5).map((s) => s.id ? <button className="item" key={s.slot} onClick={() => show(s.id!)}><span className="time">{slotName(s.slot)}</span><span className="grow cut" dir="auto">{name(s.id)}</span></button> : <div className="item" key={s.slot}><span className="time">{slotName(s.slot)}</span><span>Free</span></div>)}</div>}</section>
      <section><h2>Posting</h2>
        <label className="switch">Live, clips really go online<input type="checkbox" role="switch" checked={d.config.live} onChange={(e) => { if (!e.target.checked || confirm("Turn Live on? Clips in the queue will be posted by themselves on Instagram and Facebook.")) act("config", { config: { live: !d.config.live } }, d.config.live ? "Live is off." : "Live is on."); }} /></label>
        <label className="switch">Post as soon as a clip is ready<input type="checkbox" role="switch" checked={d.config.asap} onChange={() => flip("asap")} /></label>
        <label className="switch">Ask me before each post<input type="checkbox" role="switch" checked={d.config.approve} onChange={() => flip("approve")} /></label>
        <label className="switch">Pause<input type="checkbox" role="switch" checked={d.config.paused} onChange={() => act("config", { config: { paused: !d.config.paused } }, d.config.paused ? "Posting goes on." : "Posting is paused.")} /></label></section>
      <section><h2>Messages</h2>{!d.alerts.length && <p>Nothing to report.</p>}
        {d.alerts.map((a) => <div key={a.id} className={`alert ${a.Level}`}><div className="grow"><strong>{a.Name}</strong><div dir={dir(a.Text)}>{a.Text}</div><span className="small">{when(a.created)}</span>{/^https:/.test(a.Link ?? "") && <> <a href={a.Link} target="_blank" rel="noreferrer">Open</a></>}</div><button className="link" aria-label={`Clear: ${a.Name}`} onClick={() => act("dismiss", { id: a.id }, "")}>Clear</button></div>)}</section>
    </div></>;
}
