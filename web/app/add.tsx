"use client";
import { useState } from "react";
import { links, site } from "@/lib/links";
import { useDraft } from "@/lib/store";
import { count, long, type P } from "./types";

export type Choice = { mode: string; shortest: number | string; longest: number | string; clips: number | string; picture: string; notes: string };
export const Pick = ({ label, of, value, set }: { label: string; of: (string | [string, string])[]; value: string; set: (v: string) => void }) => <div role="group" aria-label={label}><span className="name">{label}</span><div className="pick">{of.map((x) => (typeof x === "string" ? [x, x] : x)).map(([o, name]) => <button type="button" key={o} aria-pressed={o === value} onClick={() => set(o)}>{name}</button>)}</div></div>;

export const MODES: [string, string][] = [["Best parts", "Choose the best parts"], ["Full audio", "Keep the whole audio"]], LOOKS: [string, string][] = [["With the speaker", "Speaker + animation"], ["New visuals", "Animation only"]];
export const span = (a: unknown, b: unknown) => { const [x, y] = [Number(a) || 0, Number(b) || 0].sort((m, n) => m - n); return x === y || !x ? long(y) : `${long(x)} to ${long(y)}`; };

/** What to do with the audio, and how long the videos are. */
export function Audio({ v, set }: { v: Choice; set: (x: Partial<Choice>) => void }) {
  return <>
    <Pick label="Audio" of={MODES} value={v.mode} set={(mode) => set({ mode })} />
    {v.mode === "Full audio" ? <p className="small">One new video over all of the original audio, 15 minutes at most.</p> : <><div className="fields"><label>Shortest, in seconds<input type="number" inputMode="numeric" min={5} max={900} value={v.shortest} onChange={(e) => set({ shortest: e.target.value })} /></label>
      <label>Longest, in seconds<input type="number" inputMode="numeric" min={5} max={900} value={v.longest} onChange={(e) => set({ longest: e.target.value })} /></label><label>How many videos<input type="number" inputMode="numeric" min={1} max={20} value={v.clips} onChange={(e) => set({ clips: e.target.value })} /></label></div>
      <p className="small">Each video lasts {span(v.shortest, v.longest)}.{Number(v.longest) > 90 && " Above 90 seconds, Facebook posts it as a normal video, not a reel."}</p></>}
  </>;
}
/** The choices of one link: used when it is added, and later to change them. */
export function Choices({ v, set }: { v: Choice; set: (x: Partial<Choice>) => void }) {
  return <><Audio v={v} set={set} /><Look v={v} set={set} /></>;
}
function Look({ v, set }: { v: Choice; set: (x: Partial<Choice>) => void }) {
  return <><Pick label="Picture, always a new edit" of={LOOKS} value={v.picture} set={(picture) => set({ picture })} />
    <label>Notes for the editor (optional)<textarea dir="auto" value={v.notes} placeholder="For example: only the part about patience" onChange={(e) => set({ notes: e.target.value })} /></label></>;
}


/** One link or many, or a file: the line frames what was pasted, then becomes the button. */
export function Add({ d, act, say, go, text, setText }: P & { text: string; setText: (t: string) => void }) {
  const [file, setFile] = useState<File | null>(null), [pc, setPc] = useState<number | null>(null), [key, setKey] = useState(0);
  const [v, set] = useDraft<Choice>({ mode: d.config.mode, shortest: d.config.shortest, longest: d.config.longest, clips: d.config.clips, picture: d.config.picture, notes: "" }), found = links(text), n = found.length, from = [...new Set(found.map(site).filter(Boolean))].join(", ");
  async function add() {
    navigator.vibrate?.(12);
    if (n) { const t = text; setText(""); if (!file) go("Links"); const r = await act("add", { ...v, links: t }, n > 1 ? `${n} links sent.` : "Sent."); if (!r) { setText(t); if (!file) go("Add"); return; } }
    if (!file) return;
    setPc(0);
    const r = await fetch("/api/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, mime: file.type, size: file.size }) }).catch(() => null), j = await r?.json().catch(() => null);
    if (!r?.ok) { setPc(null); return say(j?.error ?? "The upload did not start. Try again."); }
    const ok = await new Promise<boolean>((done) => { const x = new XMLHttpRequest(); x.open("PUT", j.url); x.upload.onprogress = (e) => setPc(Math.round(e.loaded / e.total * 100)); x.onload = () => done(x.status < 300); x.onerror = () => done(false); x.send(file); });
    setPc(null);
    if (!ok) return say("The upload stopped. Check your connection and try again.");
    if (await act("add", { ...v, file: j.name, name: file.name.replace(/\.\w+$/, "") }, "File sent.")) { setFile(null); setKey((k) => k + 1); go("Links"); }
  }
  return <>
    <div className="stage"><h1>{pc !== null ? `Uploading, ${pc}%` : n || file ? "Ready to send" : "Paste it here"}</h1><p role="status">{pc !== null ? "Keep this page open" : n ? [n > 1 && count(n, "link", "links"), from].filter(Boolean).join(", ") || "One link" : file ? file.name : "YouTube, Instagram, TikTok, Facebook"}</p>
      <div className="frame field" data-l="frame"><textarea aria-label="Links, one or many" value={text} placeholder="https://…" onChange={(e) => setText(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode="url" /></div>
      <p className="sum">{v.mode === "Full audio" ? "One video over the whole audio" : `${count(Number(v.clips) || 0, "video", "videos")} of ${span(v.shortest, v.longest)}`}</p>
      <button className="go" data-l="go" data-at=".88" disabled={(!n && !file) || pc !== null} onClick={add}>{n > 1 ? `Send ${n} links` : !n && file ? "Upload the file" : "Send"}</button></div>
    <div className="rest">
      <section><h2>Change the choices</h2><Audio v={v} set={set} /></section>
      <section><h2>Picture and notes</h2><Look v={v} set={set} /></section>
      <section><h2>Or a file from this device</h2><label className="btn file">{file ? file.name : "Choose a video or an audio"}<input key={key} type="file" accept="video/*,audio/*,.m4b,.mkv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label></section>
    </div></>;
}
