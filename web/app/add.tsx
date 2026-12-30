"use client";
import { useState } from "react";
import { links } from "@/lib/links";
import { useDraft } from "@/lib/store";
import { long, type P } from "./types";

export type Choice = { mode: string; seconds: number | string; clips: number | string; picture: string; notes: string };
export const Pick = ({ label, of, value, set }: { label: string; of: string[]; value: string; set: (v: string) => void }) => <div role="group" aria-label={label}><label style={{ marginBottom: 7 }}>{label}</label><div className="pick">{of.map((o) => <button type="button" key={o} aria-pressed={o === value} onClick={() => set(o)}>{o}</button>)}</div></div>;

/** The choices of one link: used when it is added, and later to change them. */
export function Choices({ v, set }: { v: Choice; set: (x: Partial<Choice>) => void }) {
  const total = Number(v.seconds) || 0;
  return <>
    <Pick label="What to use" of={["Best parts", "Full audio"]} value={v.mode} set={(mode) => set({ mode })} />
    {v.mode === "Best parts" ? <div className="fields"><label>Seconds per video<input type="number" inputMode="numeric" min={5} max={900} value={v.seconds} onChange={(e) => set({ seconds: e.target.value })} /></label>
      <label>How many videos<input type="number" inputMode="numeric" min={1} max={20} value={v.clips} onChange={(e) => set({ clips: e.target.value })} /></label></div> : <p className="muted">One video with all of the sound, 15 minutes at most.</p>}
    {v.mode === "Best parts" && total > 90 && <p className="muted small">{long(total)}: Facebook posts it as a normal video, reels stop at 90 seconds there.</p>}
    <Pick label="On screen" of={["Auto", "Original video", "New visuals"]} value={v.picture} set={(picture) => set({ picture })} />
    <label>Notes for the editor (optional)<textarea dir="auto" value={v.notes} placeholder="For example: only the part about patience" onChange={(e) => set({ notes: e.target.value })} /></label>
  </>;
}

export function AddForm({ d, act, say }: P) {
  const [text, setText] = useState(""), [file, setFile] = useState<File | null>(null), [pc, setPc] = useState<number | null>(null), [key, setKey] = useState(0);
  const [v, set, , changed] = useDraft<Choice>({ mode: d.config.mode, seconds: d.config.seconds, clips: d.config.clips, picture: d.config.picture, notes: "" }), n = links(text).length;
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
    <details><summary>{v.mode === "Full audio" ? "Full audio, one video" : `Best parts, ${v.clips} × ${v.seconds} s`}{v.picture !== "Auto" && `, ${v.picture.toLowerCase()}`}{changed ? "" : " (usual choice)"}</summary><div className="stack" style={{ paddingTop: 10 }}><Choices v={v} set={set} /></div></details>
    {pc !== null && <div role="status"><div className="progress"><i style={{ width: pc + "%" }} /></div><p className="muted small num">Uploading, {pc}%. Keep this page open.</p></div>}
    <div className="row"><button className="btn main" disabled={(!n && !file) || pc !== null} onClick={add}>{n > 1 ? `Add ${n} links` : n ? "Add the link" : file ? "Upload the file" : "Add"}</button></div>
  </section>;
}
