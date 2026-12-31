"use client";
import { useState } from "react";
import { links } from "@/lib/links";
import { useDraft } from "@/lib/store";
import { long, type P } from "./types";

export type Choice = { mode: string; shortest: number | string; longest: number | string; clips: number | string; picture: string; notes: string };
export const Pick = ({ label, of, value, set }: { label: string; of: (string | [string, string])[]; value: string; set: (v: string) => void }) => <div role="group" aria-label={label}><label style={{ marginBottom: 7 }}>{label}</label><div className="pick">{of.map((x) => (typeof x === "string" ? [x, x] : x)).map(([o, name]) => <button type="button" key={o} aria-pressed={o === value} onClick={() => set(o)}>{name}</button>)}</div></div>;

export const MODES: [string, string][] = [["Best parts", "Choose the best parts"], ["Full audio", "Keep the whole audio"]], LOOKS: [string, string][] = [["With the speaker", "Speaker + animation"], ["New visuals", "Animation only"]];
export const span = (a: unknown, b: unknown) => { const [x, y] = [Number(a) || 0, Number(b) || 0].sort((m, n) => m - n); return x === y || !x ? long(y) : `${long(x)} to ${long(y)}`; };

/** What to do with the audio, and how long the videos are. */
export function Audio({ v, set }: { v: Choice; set: (x: Partial<Choice>) => void }) {
  return <>
    <Pick label="Audio" of={MODES} value={v.mode} set={(mode) => set({ mode })} />
    {v.mode === "Full audio" ? <p className="muted">One new video over all of the original audio, 15 minutes at most.</p> : <><div className="fields"><label>Shortest, in seconds<input type="number" inputMode="numeric" min={5} max={900} value={v.shortest} onChange={(e) => set({ shortest: e.target.value })} /></label>
      <label>Longest, in seconds<input type="number" inputMode="numeric" min={5} max={900} value={v.longest} onChange={(e) => set({ longest: e.target.value })} /></label><label>How many videos<input type="number" inputMode="numeric" min={1} max={20} value={v.clips} onChange={(e) => set({ clips: e.target.value })} /></label></div>
      <p className="muted small">Each video lasts {span(v.shortest, v.longest)}.{Number(v.longest) > 90 && " Above 90 seconds, Facebook posts it as a normal video, not a reel."}</p></>}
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

export function AddForm({ d, act, say }: P) {
  const [text, setText] = useState(""), [file, setFile] = useState<File | null>(null), [pc, setPc] = useState<number | null>(null), [key, setKey] = useState(0);
  const [v, set] = useDraft<Choice>({ mode: d.config.mode, shortest: d.config.shortest, longest: d.config.longest, clips: d.config.clips, picture: d.config.picture, notes: "" }), n = links(text).length;
  async function add() {
    if (n) { const t = text; setText(""); if (!(await act("add", { ...v, links: t }, ""))) setText((x) => x || t); else set({ notes: "" }); }
    if (!file) return;
    setPc(0);
    const r = await fetch("/api/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, mime: file.type, size: file.size }) }).catch(() => null), j = await r?.json().catch(() => null);
    if (!r?.ok) { setPc(null); return say(j?.error ?? "The upload did not start. Try again."); }
    const ok = await new Promise<boolean>((done) => { const x = new XMLHttpRequest(); x.open("PUT", j.url); x.upload.onprogress = (e) => setPc(Math.round(e.loaded / e.total * 100)); x.onload = () => done(x.status < 300); x.onerror = () => done(false); x.send(file); });
    setPc(null);
    if (!ok) return say("The upload stopped. Check your connection and try again.");
    if (await act("add", { ...v, file: j.name, name: file.name.replace(/\.\w+$/, "") }, "File added.")) { setFile(null); setKey((k) => k + 1); set({ notes: "" }); }
  }
  return <section className="card"><h2>Add videos</h2>
    <label>Links, one or many<textarea value={text} placeholder={"https://www.youtube.com/watch?v=…\nhttps://www.tiktok.com/@…"} onChange={(e) => setText(e.target.value)} autoCapitalize="off" spellCheck={false} /></label>
    <p className="muted small">YouTube, Instagram, TikTok, Facebook, or any public video or audio address.</p>
    <label>Or a file from this device<input key={key} type="file" accept="video/*,audio/*,.m4b,.mkv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
    <Audio v={v} set={set} />
    <details><summary>Picture and notes: {LOOKS.find(([k]) => k === v.picture)?.[1].toLowerCase() ?? "new edit"}</summary><div className="stack" style={{ paddingTop: 10 }}><Look v={v} set={set} /></div></details>
    {pc !== null && <div role="status"><div className="progress"><i style={{ width: pc + "%" }} /></div><p className="muted small num">Uploading, {pc}%. Keep this page open.</p></div>}
    <div className="row"><button className="btn main" disabled={(!n && !file) || pc !== null} onClick={add}>{n > 1 ? `Add ${n} links` : n ? "Add the link" : file ? "Upload the file" : "Add"}</button></div>
  </section>;
}
