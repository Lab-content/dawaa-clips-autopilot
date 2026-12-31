"use client";
import { useEffect, useState } from "react";
import { forget, useDraft } from "@/lib/store";
import { LOOKS, MODES, Pick, span } from "./add";
import { Phone } from "./phone";
import { when, type P } from "./types";

function Copy({ label, value, secret, say }: { label: string; value: string; secret?: boolean; say: P["say"] }) {
  const [see, setSee] = useState(!secret);
  return <label>{label}<span className="copy"><input readOnly type={see ? "text" : "password"} autoComplete="off" value={value} onFocus={(e) => { setSee(true); e.target.select(); }} /><button type="button" className="btn" onClick={() => navigator.clipboard.writeText(value).then(() => say("Copied."), () => say("Select the text and copy it."))}>Copy</button></span></label>;
}
const ago = (s: string | null, h: number, now: string) => !!s && Date.parse(now) - Date.parse(s) < h * 36e5;

export function Settings({ d, act, say }: P) {
  const c = d.config, [v, set, clear, changed] = useDraft({ slots: c.slots.join(", "), hashtags: c.hashtags, nasheeds: c.nasheeds, min_gap_minutes: String(c.min_gap_minutes), mode: c.mode, shortest: String(c.shortest), longest: String(c.longest), clips: String(c.clips), picture: c.picture === "New visuals" ? c.picture : "With the speaker" }), [origin, setOrigin] = useState("");
  useEffect(() => { setOrigin(location.origin); }, []);
  const flip = (k: "hum" | "tell_ready" | "tell_posted" | "remind" | "facebook" | "credit" | "trial") => act("config", { config: { [k]: !c[k] } });
  const lines: [string, boolean, string][] = [["Vercel values", !d.missing.length, d.missing.length ? `missing: ${d.missing.join(", ")}` : "all there"], ["Notion", !d.error && !d.missing.some((m) => m.startsWith("NOTION")), d.error || "connected, the only database"],
    ["Clock", ago(d.clock, 1.2, d.now), d.clock ? `last sign of life ${when(d.clock)}` : "never started: create the cron-job.org job"], ["Editor (Claude Code)", ago(d.editor, 26, d.now), d.editor ? `last came ${when(d.editor)}` : "has not come yet"],
    ...(d.meta?.tests ?? [["Instagram and Facebook", false, "not checked yet"]] as [string, boolean, string][])];
  return <>
    <div className="stage short"><h1 data-l="loose">Settings</h1></div>
    <div className="rest">
    <section><h2>Notifications</h2><Phone d={d} say={say} />
      <label className="switch">Ask me each day if there is another video<input type="checkbox" role="switch" checked={c.remind} onChange={() => flip("remind")} /></label>
      {c.remind && <label>At what time<input type="time" value={c.remind_at} onChange={(e) => { if (e.target.value) act("config", { config: { remind_at: e.target.value } }, ""); }} /></label>}<p className="small">Only when no link came today and nothing is on its way.</p>
      <label className="switch">When a clip is ready<input type="checkbox" role="switch" checked={c.tell_ready} onChange={() => flip("tell_ready")} /></label><label className="switch">When a clip is posted<input type="checkbox" role="switch" checked={c.tell_posted} onChange={() => flip("tell_posted")} /></label><p className="small">When something fails or waits for your yes, you are always told.</p></section>
    <section><h2>Posting</h2><label>Hours, Morocco time{c.asap ? " (not used while “Post as soon as a clip is ready” is on)" : ""}<input value={v.slots} onChange={(e) => set({ slots: e.target.value })} placeholder="12:00, 20:00" /></label><label>Shortest time between two posts, in minutes<input type="number" min={30} value={v.min_gap_minutes} onChange={(e) => set({ min_gap_minutes: e.target.value })} /></label>
      <label>Hashtags on every post<input dir="auto" value={v.hashtags} onChange={(e) => set({ hashtags: e.target.value })} placeholder="#one #two" /></label>
      <label>Nasheed folder, Google Drive link<input dir="ltr" inputMode="url" value={v.nasheeds} onChange={(e) => set({ nasheeds: e.target.value })} placeholder="https://drive.google.com/drive/folders/…" /></label>
      <h3>Usual choice for new links</h3><Pick label="Audio" of={MODES} value={v.mode} set={(mode) => set({ mode })} /><div className="fields"><label>Shortest video, in seconds<input type="number" min={5} max={900} value={v.shortest} onChange={(e) => set({ shortest: e.target.value })} /></label><label>Longest video, in seconds<input type="number" min={5} max={900} value={v.longest} onChange={(e) => set({ longest: e.target.value })} /></label><label>Videos per link<input type="number" min={1} max={20} value={v.clips} onChange={(e) => set({ clips: e.target.value })} /></label></div><p className="small">Best parts: each video lasts {span(v.shortest, v.longest)}.</p>
      <Pick label="Picture, always a new edit" of={LOOKS} value={v.picture} set={(picture) => set({ picture })} />
      <div className="row"><button className="btn main" disabled={!changed} onClick={async () => { if (await act("config", { config: { ...v, slots: v.slots.split(/[\s,;]+/).filter(Boolean).map((s) => s.padStart(5, "0")), shortest: Number(v.shortest), longest: Number(v.longest), clips: Number(v.clips), min_gap_minutes: Number(v.min_gap_minutes) } })) clear(); }}>Save</button></div>
      <label className="switch">Soft nasheed or humming when nothing plays behind the voice<input type="checkbox" role="switch" checked={c.hum} onChange={() => flip("hum")} /></label><p className="small">Muffled and very low, never under a verse. With a folder here, one of its nasheeds is used; new files in it are found by themselves. A file with “muffled” in its name is used as it is.</p><label className="switch">Post on the Facebook Page too<input type="checkbox" role="switch" checked={c.facebook} onChange={() => flip("facebook")} /></label><label className="switch">Name the creator in the caption<input type="checkbox" role="switch" checked={c.credit} onChange={() => flip("credit")} /></label>
      <label className="switch">Post as trial reels<input type="checkbox" role="switch" checked={c.trial} onChange={() => flip("trial")} /></label><p className="small">Trial reels are shown to people who do not follow you. Instagram offers them to some accounts only; leave this off if posts fail.</p></section>
    <section><h2>Is everything connected?</h2><div className="list">{lines.map(([n, ok, t]) => <div className="item" key={n}><span className="grow">{n}<span className="small">{t}</span></span><span className={`pill ${ok ? "ok" : "bad"}`}>{ok ? "OK" : "To do"}</span></div>)}</div>
      <div className="row"><button className="btn" onClick={() => act("check")}>Check Instagram and Facebook</button>{d.notion && <a className="btn" href={d.notion} target="_blank" rel="noreferrer">Open Notion</a>}</div></section>
    <section><h2>Keys for the setup</h2><p className="small">Made for you by this app. Paste them only where docs/SETUP.md says, never in a chat.</p><Copy say={say} secret label="Address for cron-job.org, every 5 minutes" value={`${origin}/api/tick?key=${d.tick}`} /><Copy say={say} secret label="Editor key, for the Claude Code session" value={d.engine} /></section>
    <section><h2>Session</h2><div className="row"><button className="btn" onClick={async () => { await fetch("/api/logout", { method: "POST" }); forget(); location.reload(); }}>Sign out</button></div></section>
    </div></>;
}
