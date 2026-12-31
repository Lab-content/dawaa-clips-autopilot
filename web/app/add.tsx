"use client";
import { useState } from "react";
import { links, site } from "@/lib/links";
import { useDraft } from "@/lib/store";
import { count, long, type P } from "./types";
import { Card, Icon, Stepper } from "./ui";

export type Choice = { mode: string; shortest: number | string; longest: number | string; clips: number | string; picture: string; notes: string };
export const Pick = ({ label, of, value, set }: { label: string; of: [string, string][]; value: string; set: (v: string) => void }) => <div role="group" aria-label={label}><span className="name">{label}</span><div className="pick">{of.map(([o, name]) => <button type="button" key={o} aria-pressed={o === value} onClick={() => set(o)}>{name}</button>)}</div></div>;

export const MODES: [string, string][] = [["Best parts", "Choose the best parts"], ["Full audio", "Keep the whole audio"]], LOOKS: [string, string][] = [["With the speaker", "Speaker + animation"], ["New visuals", "Animation only"]];
export const span = (a: unknown, b: unknown) => { const [x, y] = [Number(a) || 0, Number(b) || 0].sort((m, n) => m - n); return x === y || !x ? long(y) : `${long(x)} to ${long(y)}`; };

/** What to do with the audio, and how long the videos are. */
export function Audio({ v, set }: { v: Choice; set: (x: Partial<Choice>) => void }) {
  return <>
    <Pick label="Audio" of={MODES} value={v.mode} set={(mode) => set({ mode })} />
    {v.mode === "Full audio" ? <p className="soft">One new video over all of the original audio, 15 minutes at most.</p> : <div>
      <Stepper label="How many videos" min={1} max={20} value={v.clips} set={(clips) => set({ clips })} /><Stepper label="Shortest" unit="seconds" by={5} min={5} max={900} value={v.shortest} set={(shortest) => set({ shortest })} /><Stepper label="Longest" unit="seconds" by={5} min={5} max={900} value={v.longest} set={(longest) => set({ longest })} />
      {Number(v.longest) > 90 && <p className="soft">Above 90 seconds, Facebook posts it as a normal video, not a reel.</p>}</div>}
  </>;
}
/** The choices of one link: used when it is added, and later to change them. */
export function Choices({ v, set }: { v: Choice; set: (x: Partial<Choice>) => void }) {
  return <><Audio v={v} set={set} /><Look v={v} set={set} /></>;
}
function Look({ v, set }: { v: Choice; set: (x: Partial<Choice>) => void }) {
  return <><Pick label="Always a new edit" of={LOOKS} value={v.picture} set={(picture) => set({ picture })} />
    <label>Notes for the editor (optional)<textarea dir="auto" value={v.notes} placeholder="For example: only the part about patience" onChange={(e) => set({ notes: e.target.value })} /></label></>;
}


/** One link or many, or a file. */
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
  return <div className="page">
    <Card title={n ? count(n, "link found", "links found") : "Paste it here"} side={from && <span className="pill ok">{from}</span>}>
      <textarea aria-label="Links, one or many" value={text} placeholder="https://…" onChange={(e) => setText(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode="url" />
      {!n && <small>YouTube, Instagram, TikTok, Facebook, or any public video address</small>}
      <label className="btn file"><Icon n="up" />{file ? file.name : "Or choose a file"}<input key={key} type="file" accept="video/*,audio/*,.m4b,.mkv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
      {pc !== null && <div role="status"><div className="track"><i style={{ width: pc + "%" }} /></div><small>Uploading, {pc}%. Keep this page open.</small></div>}</Card>
    <Card title="Your videos" side={<small>{v.mode === "Full audio" ? "One video" : `${Number(v.clips) || 0} × ${span(v.shortest, v.longest)}`}</small>}><Audio v={v} set={set} /></Card>
    <Card title="Picture"><Look v={v} set={set} /></Card>
    <div className="dock"><button className="btn main big" disabled={(!n && !file) || pc !== null} onClick={add}>{n > 1 ? `Send ${n} links` : !n && file ? "Upload the file" : "Send"}<Icon n="send" /></button></div>
  </div>;
}
