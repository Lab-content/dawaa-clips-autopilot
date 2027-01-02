// TikTok and YouTube: where a posted clip can still go. Pure, shared by the page and the server.
export const PLACES = ["TikTok", "YouTube"] as const;
type Tests = [string, boolean, string][];
/** A place counts when its switch is on, or when the last check found its account: one clip can be tried before the switch is turned on. */
export const missing = (c: Record<string, unknown>, cfg: { tiktok: boolean; youtube: boolean }, tests: Tests = []) =>
  c.Status !== "Published" ? [] : PLACES.filter((p) => !c[`${p} id`] && (cfg[p.toLowerCase() as "tiktok" | "youtube"] || tests.some(([n, ok]) => n === p && ok)));
