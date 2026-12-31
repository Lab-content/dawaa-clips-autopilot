"use client";
import { useEffect, useState } from "react";
import { forget } from "@/lib/store";
import { Line } from "./line";

export default function Login({ ready }: { ready: boolean }) {
  const [pw, setPw] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useEffect(forget, []); // logged out: nothing private stays on this device
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) }).catch(() => null);
    if (r?.ok) location.reload(); else { setErr(r ? "Wrong password" : "No connection"); setBusy(false); }
  }
  return (
    <div className="shell"><Line /><main className="view"><form className="stage login" onSubmit={go}>
      <h1>Athar</h1><p role={err ? "alert" : undefined}>{!ready ? "Add APP_PASSWORD and APP_SECRET in Vercel, then redeploy." : err || "From a link to a video that is posted"}</p>
      <div className="frame field one" data-l="frame"><input type="password" aria-label="Password" placeholder="Password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
      <button className="go" data-l="go" disabled={busy || !pw}>{busy ? "One moment" : "Sign in"}</button>
      <a className="link" href="/privacy">Privacy</a>
    </form></main></div>
  );
}
