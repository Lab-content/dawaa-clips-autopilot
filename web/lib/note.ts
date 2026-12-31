// What a message of the app becomes on the phone, and where one tap on it leads. Pure, so that it is tested.
export type Note = { title: string; body: string; url: string; tag: string };
type Line = { Name: string; Text: string; Link?: string };
export const QUESTION = "No video today yet";
const LINK = /link|editor could not|source|download/i;

/** null: this person asked not to be told. */
export function note(a: Line, clips: { id: string; Name: string }[], cfg: { tell_ready: boolean; tell_posted: boolean }): Note | null {
  const text = String(a.Text ?? ""), body = text.slice(0, 180), clip = clips.filter((c) => c.Name && text.startsWith(c.Name)).sort((x, y) => y.Name.length - x.Name.length)[0], to = (url: string, title = a.Name, tag = title + (clip?.id ?? "")): Note => ({ title, body, url, tag });
  if (a.Name === QUESTION) return to("/?go=Add", a.Name, "question");
  if (a.Name === "Clip ready" && !cfg.tell_ready) return null;
  if (a.Name === "Clip published") return cfg.tell_posted ? to(/^https:/.test(a.Link ?? "") ? a.Link! : clip ? `/?open=${clip.id}` : "/?go=Clips", "Posted") : null;
  if (clip) return to(`/?open=${clip.id}`);
  return to(/clip|post|montage/i.test(a.Name) ? "/?go=Clips" : LINK.test(a.Name) ? "/?go=Links" : "/");
}
