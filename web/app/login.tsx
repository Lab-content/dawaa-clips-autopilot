"use client";
import { useEffect, useState } from "react";
import { forget } from "@/lib/store";

export default function Login({ ready }: { ready: boolean }) {
  const [pw, setPw] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useEffect(forget, []); // logged out: nothing private stays on this device
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) }).catch(() => null);
    if (r?.ok) location.reload(); else { setErr(r ? "Wrong password" : "No connection"); setBusy(false); }
  }
  return (
    <main className="login"><form className="card" onSubmit={go}>
      <img src="/mark.svg" alt="" /><h1>Dawaa Clips</h1>
      {!ready && <p className="err">Add APP_PASSWORD and APP_SECRET in Vercel, then redeploy.</p>}
      <label>Password<input type="password" autoFocus autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
      <button className="btn main" disabled={busy || !pw}>{busy ? "Signing in…" : "Sign in"}</button>
      {err && <p className="err" role="alert">{err}</p>}
      <a className="muted" href="/privacy">Privacy</a>
    </form></main>
  );
}
