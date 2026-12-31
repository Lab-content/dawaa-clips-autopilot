// Phone notifications. The key pair is made from APP_SECRET, so there is nothing to create; the phones are lines of Notion's System base.
import { createECDH, createHmac } from "node:crypto";
import webpush from "web-push";
import { note, type Note } from "./note";
import { archive, configOf, parse, update, type Row } from "./notion";

export function vapid() {
  const e = createECDH("prime256v1"), key = createHmac("sha256", process.env.APP_SECRET || "").update("key:push").digest();
  e.setPrivateKey(key);
  return { publicKey: e.getPublicKey("base64url"), privateKey: key.toString("base64url") };
}
/** One notification to one phone: "sent", "gone" when the phone took its permission back, or "failed". */
export async function ring(device: string, n: Note, site: string): Promise<"sent" | "gone" | "failed"> {
  try { await webpush.sendNotification(parse(device, { endpoint: "", keys: { p256dh: "", auth: "" } }), JSON.stringify(n), { TTL: 86400, urgency: "high", timeout: 10000, vapidDetails: { subject: site.replace(/^http:/, "https:"), ...vapid() } }); return "sent"; }
  catch (e) { return [404, 410].includes((e as { statusCode?: number }).statusCode ?? 0) ? "gone" : "failed"; }
}
/** Sends every alert that has not been sent yet. */
export async function sendAlerts(rows: Row[], clips: Row[], site: string) {
  const news = rows.filter((r) => r.Kind === "Alert" && !r.Sent), phones = rows.filter((r) => r.Kind === "Device"), gone = new Set<string>(), cfg = configOf(rows);
  for (const a of news) {
    await update("System", a.id, { Sent: true }); // before: rather one lost notification than the same one every five minutes
    const n = note(a as never, clips as never, cfg); if (!n) continue;
    await Promise.all(phones.map(async (p) => { if ((await ring(p.Text, n, site)) === "gone") gone.add(p.id); }));
  }
  for (const id of gone) await archive(id);
  return news.length;
}
