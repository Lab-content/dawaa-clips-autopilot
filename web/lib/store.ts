"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Act, Data } from "../app/types";
import { optimistic } from "./optimistic";

const KEY = "clips:v1";
type Job = { type: string; body: Record<string, unknown> };
/** Private data kept on this device so the app opens at once. Removed at logout. */
export const forget = () => { try { localStorage.removeItem(KEY); } catch { /* storage is off */ } };

/** The data of the whole app. It opens with the last data seen here, then refreshes. A click shows at once and is saved behind; a refused change goes back and says why. */
export function useStore(say: (t: string) => void) {
  const base = useRef<Data | null>(null), jobs = useRef<Job[]>([]), chain = useRef<Promise<unknown>>(Promise.resolve()), gen = useRef(0), soon = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [d, setD] = useState<Data | null>(null), [err, setErr] = useState(""), [saving, setSaving] = useState(0), [loading, setLoading] = useState(false);
  const show = useCallback(() => { setSaving(jobs.current.length); if (base.current) setD(jobs.current.reduce((x, j) => optimistic(x, j.type, j.body), base.current)); }, []);
  const load = useCallback(async () => {
    const g = gen.current;
    setLoading(true);
    const r = await fetch("/api/state").catch(() => null), j = r?.ok ? await r.json().catch(() => null) : null;
    setLoading(false);
    if (r?.status === 401) { forget(); return location.reload(); }
    if (!j) return setErr("No answer from the server. Trying again in a minute.");
    setErr("");
    if (g !== gen.current) return; // something was changed meanwhile: this answer is already old
    base.current = j;
    show();
    try { localStorage.setItem(KEY, JSON.stringify(j)); } catch { /* full or off */ }
  }, [show]);

  useEffect(() => {
    try { const old = localStorage.getItem(KEY); if (old) { base.current = JSON.parse(old); show(); } } catch { /* first visit */ }
    load();
    const back = () => { if (!document.hidden && !jobs.current.length) load(); }, t = setInterval(back, 45000), leave = (e: BeforeUnloadEvent) => { if (jobs.current.length) e.preventDefault(); };
    document.addEventListener("visibilitychange", back); addEventListener("beforeunload", leave);
    return () => { clearInterval(t); clearTimeout(soon.current); document.removeEventListener("visibilitychange", back); removeEventListener("beforeunload", leave); };
  }, [load, show]);

  const act: Act = useCallback((type, body = {}, done = "Saved.") => {
    const job = { type, body };
    jobs.current.push(job); gen.current++; clearTimeout(soon.current); show();
    const run = async () => {
      const r = await fetch("/api/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, ...body }) }).catch(() => null), j = r ? await r.json().catch(() => ({})) : {};
      if (r?.ok && base.current) base.current = optimistic(base.current, type, body);
      jobs.current = jobs.current.filter((x) => x !== job); gen.current++; show();
      if (!jobs.current.length) { clearTimeout(soon.current); soon.current = setTimeout(load, type === "add" ? 600 : 2500); } // Notion's search is a moment late
      if (r?.status === 401) { forget(); location.reload(); return null; }
      if (!r?.ok) { say(j.error || "That did not work. Check your connection and try again."); return null; }
      if (done || j.note) say(j.note || done);
      return j;
    };
    const p = chain.current.then(run);
    chain.current = p.catch(() => {});
    return p;
  }, [load, say, show]);
  return { d, err, act, busy: saving > 0 || loading };
}

/** A form that follows the saved value until someone types. The third value empties the draft after a save, unless something was typed again meanwhile. */
export function useDraft<T extends object>(src: T): [T, (x: Partial<T>) => void, () => void, boolean] {
  const [v, setV] = useState<Partial<T>>({});
  return [{ ...src, ...v }, (x) => setV((o) => ({ ...o, ...x })), () => setV((o) => (o === v ? {} : o)), Object.keys(v).length > 0];
}
