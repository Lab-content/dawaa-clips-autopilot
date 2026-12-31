"use client";
import { useEffect, useState } from "react";
import { forget } from "@/lib/store";
import { Icon } from "./ui";

export default function Login({ ready }: { ready: boolean }) {
  const [pw, setPw] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useEffect(forget, []); // logged out: nothing private stays on this device
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) }).catch(() => null);
    if (r?.ok) location.reload(); else { setErr(r ? "Wrong password" : "No connection"); setBusy(false); }
  }
  return (
    <main className="shell login"><form onSubmit={go}>
      <div className="art" aria-hidden="true"><span className="orb a" /><span className="orb b" /><div className="card glass one"><span className="tint a"><Icon n="link" /></span><span className="track"><i style={{ width: "100%" }} /></span></div><div className="card glass two"><Icon n="play" /><span className="voice">{[3, 6, 9, 5, 8, 12, 7, 10, 6, 4, 8, 5, 3].map((h, i) => <i key={i} style={{ height: h * 3, animationDelay: `${i * 90}ms` }} />)}</span></div><div className="card glass done"><span className="tick"><Icon n="check" /></span>Posted</div></div>
      <h1>Your next<br /><em>reminder</em><br />starts here</h1><p className="soft">Paste a link. The video is made and posted for you.</p>
      {(err || !ready) && <p className="trouble" role="alert"><Icon n="alert" /><span>{!ready ? "Add APP_PASSWORD and APP_SECRET in Vercel, then redeploy." : err}</span></p>}
      <input type="password" aria-label="Password" placeholder="Password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      <button className="btn main big" disabled={busy || !pw}>{busy ? "One moment" : "Get started"}<Icon n="next" /></button>
      <a className="more" href="/privacy">Privacy</a>
    </form></main>
  );
}
