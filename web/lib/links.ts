/** Every address in a pasted text, once. */
export function links(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.match(/https?:\/\/[^\s<>"',]+/g) || []) { try { const u = new URL(m.replace(/[).;]+$/, "")); if (u.hostname.includes(".")) out.add(u.href); } catch { /* not an address */ } }
  return [...out];
}
export const site = (url?: string | null) => { if (!url) return "Upload"; const h = new URL(url).hostname.replace(/^(www|m|vm|vt|web)\./, ""); return ({ "youtube.com": "YouTube", "youtu.be": "YouTube", "instagram.com": "Instagram", "tiktok.com": "TikTok", "facebook.com": "Facebook", "fb.watch": "Facebook" } as Record<string, string>)[h] ?? h; };
