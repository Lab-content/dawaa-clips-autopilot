"use client";
import { useEffect, useState } from "react";
import type { P } from "./types";

type Ask = Event & { prompt: () => Promise<void> };
let asked: Ask | null = null; // Android offers the installation once, sometimes before this part is on the screen
if (typeof window !== "undefined") addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); asked = e as Ask; dispatchEvent(new Event("can-install")); });

/** The app on the home screen, and its notifications. On Home it goes away once both are done. */
export function Phone({ d, say, home }: { d: P["d"]; say: P["say"]; home?: boolean }) {
  const [s, setS] = useState<{ app: boolean; ios: boolean; can: boolean; on: boolean; no: boolean; ask: boolean } | null>(null), [busy, setBusy] = useState(false), [hid, setHid] = useState(true);
  useEffect(() => {
    const look = async () => {
      const can = "PushManager" in window && "Notification" in window, w = can ? await navigator.serviceWorker.getRegistration().catch(() => undefined) : undefined;
      setS({ app: matchMedia("(display-mode: standalone)").matches || !!(navigator as Navigator & { standalone?: boolean }).standalone, ios: /iPhone|iPad/.test(navigator.userAgent), can, on: can && Notification.permission === "granted" && !!(await w?.pushManager.getSubscription().catch(() => null)), no: can && Notification.permission === "denied", ask: !!asked });
    };
    try { setHid(localStorage.getItem("phone:later") === "1"); } catch { setHid(false); }
    look(); addEventListener("can-install", look); return () => removeEventListener("can-install", look);
  }, []);
  async function turn() {
    setBusy(true);
    try {
      if ((await Notification.requestPermission()) !== "granted") { setS((x) => x && { ...x, no: Notification.permission === "denied" }); return say("Notifications are blocked. Allow them for this app in the settings of the phone."); }
      const w = await navigator.serviceWorker.ready, key = Uint8Array.from(atob(d.push.replace(/-/g, "+").replace(/_/g, "/")), (x) => x.charCodeAt(0));
      const sub = (await w.pushManager.getSubscription()) ?? (await w.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })), r = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub) }), j = await r.json().catch(() => ({}));
      if (!r.ok) return say("It could not be saved. Try again.");
      setS((x) => x && { ...x, on: true }); say(j.sent ? "Done. A first notification is arriving." : "Saved, but the first notification did not leave. Try again in a minute.");
    } catch { say("This browser refused the notifications."); } finally { setBusy(false); }
  }
  if (!s || (home && (hid || (s.on && s.app)))) return null;
  const later = () => { setHid(true); try { localStorage.setItem("phone:later", "1"); } catch { /* storage is off */ } }, first = s.ios && !s.app;
  return <section className={home ? "card invite" : "phone"}>{home && <h2>{first || !s.app ? "Put Athar on your home screen" : "Let Athar write to you"}</h2>}
    {!s.app && (s.ask ? <><p>It opens full screen, like any app.</p><button className="btn" onClick={async () => { await asked?.prompt(); asked = null; setS({ ...s, ask: false }); }}>Install the app</button></> : <p>{s.ios ? "In Safari, tap Share, then Add to Home Screen. Open Athar from its new icon to turn on the notifications." : "In the menu of the browser, choose Install or Add to Home Screen."}</p>)}
    {!first && (s.no ? <p>Notifications are blocked. Allow them for this app in the settings of the phone.</p> : s.can ? <>{home && s.app && <p>When a clip is posted, when something needs you, and once a day if no video came.</p>}<button className="btn main" disabled={busy} onClick={turn}>{busy ? "One moment" : s.on ? "Send me a test" : "Turn on notifications"}</button></> : <p>This browser has no notifications.</p>)}
    {home ? <button className="more" onClick={later}>Not now</button> : d.phones > 0 && <p className="soft">{d.phones} device{d.phones > 1 ? "s" : ""} registered.</p>}</section>;
}
