// Starts the GitHub workflows. Server-only. The repository is public: inputs hold ids only, never a link or a text.
import { at, Say } from "./at.ts";
const repo = () => process.env.GITHUB_REPO || "Lab-content/dawaa-clips-autopilot";
const headers = () => ({ Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" });
export type Flow = "prepare" | "render" | "post" | "stats";

export async function start(flow: Flow, inputs: Record<string, string> = {}) {
  if (!process.env.GITHUB_TOKEN) throw new Say("GITHUB_TOKEN is missing in Vercel.");
  const r = await fetch(at(`https://api.github.com/repos/${repo()}/actions/workflows/${flow}.yml/dispatches`), { method: "POST", headers: headers(), body: JSON.stringify({ ref: "main", inputs }), cache: "no-store" });
  if (!r.ok) throw new Say(r.status === 401 || r.status === 403 || r.status === 404 ? "GitHub refuses GITHUB_TOKEN. It needs Actions: Read and write on this repository." : `GitHub did not start ${flow} (${r.status}).`);
}
/** Is one of these already waiting or running? If GitHub does not answer, say yes: nothing is started twice. */
export async function running(flow: Flow): Promise<boolean> {
  const r = await fetch(at(`https://api.github.com/repos/${repo()}/actions/workflows/${flow}.yml/runs?per_page=5`), { headers: headers(), cache: "no-store" }).catch(() => null);
  if (!r?.ok) return true;
  return ((await r.json()).workflow_runs as { status: string }[]).some((x) => x.status !== "completed");
}
