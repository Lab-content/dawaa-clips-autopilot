// Phone notifications. The key pair is made from APP_SECRET, so there is nothing to create; the phones are lines of Notion's System base.
import { createECDH, createHmac } from "node:crypto";
import webpush from "web-push";
import { archive, parse, update, type Row } from "./notion";

export function vapid() {
  const e = createECDH("prime256v1"), key = createHmac("sha256", process.env.APP_SECRET || "").update("key:push").digest();
  e.setPrivateKey(key);
  return { publicKey: e.getPublicKey("base64url"), privateKey: key.toString("base64url") };
}
/** Sends every alert that has not been sent yet. */
export async function sendAlerts(rows: Row[], site: string) {
  const news = rows.filter((r) => r.Kind === "Alert" && !r.Sent), phones = rows.filter((r) => r.Kind === "Device"), gone = new Set<string>();
  for (const a of news) {
    await update("System", a.id, { Sent: true }); // before: rather one lost notification than the same one every five minutes
    await Promise.all(phones.map((p) => webpush.sendNotification(parse(p.Text, { endpoint: "", keys: { p256dh: "", auth: "" } }), JSON.stringify({ title: a.Name, body: String(a.Text).slice(0, 180), url: a.Link || "/" }), { TTL: 86400, vapidDetails: { subject: site, ...vapid() } })
      .catch((e: { statusCode?: number }) => { if (e.statusCode === 404 || e.statusCode === 410) gone.add(p.id); })));
  }
  for (const id of gone) await archive(id);
  return news.length;
}
