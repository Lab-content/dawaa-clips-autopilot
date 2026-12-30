// Notion, the only database: Sources, Clips and System. Server-only. Same rules as pipeline/notion.py; the fields are in schema.json.
import schema from "../schema.json" with { type: "json" };
import { at, Say } from "./at.ts";
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Base = "Sources" | "Clips" | "System";
export type Row = { id: string; edited: string; created: string; url: string } & Record<string, any>;
export const DEFAULTS = schema.defaults;
const pageId = () => (process.env.NOTION_PAGE || "").split(/[?#]/)[0].toLowerCase().replace(/[^0-9a-f]/g, "").slice(-32);

async function req(method: string, path: string, body?: unknown): Promise<any> {
  for (let k = 0; ; k++) {
    const r = await fetch(at("https://api.notion.com/v1") + path, { method, cache: "no-store", body: body ? JSON.stringify(body) : undefined,
      headers: { Authorization: `Bearer ${process.env.NOTION_TOKEN}`, "Notion-Version": "2022-06-28", "Content-Type": "application/json" } });
    if (r.ok) return r.json();
    if (r.status === 429 && k < 4) { await new Promise((s) => setTimeout(s, Number(r.headers.get("retry-after") || 1) * 1000)); continue; }
    const code = (await r.json().catch(() => ({}))).code || "";
    if (r.status === 401) throw new Say("Notion refuses the token. Check NOTION_TOKEN in Vercel.");
    if (r.status === 404) throw new Say("Notion does not show this page. Open it in Notion, then ••• → Connections, and add the integration.");
    throw new Error(`Notion ${r.status} ${code}`);
  }
}
async function everything(method: "GET" | "POST", path: string, body: object = {}): Promise<any[]> {
  const out: any[] = [];
  for (let cur: string | undefined; ;) {
    const r = method === "GET" ? await req("GET", `${path}?page_size=100${cur ? `&start_cursor=${cur}` : ""}`) : await req("POST", path, { ...body, page_size: 100, start_cursor: cur });
    out.push(...r.results);
    if (!r.has_more) return out;
    cur = r.next_cursor;
  }
}

let ids: Promise<Record<string, string>> | null = null;
/** Ids of the three bases, found by name inside the page. Missing bases and fields are made, so nothing has to be prepared by hand. */
export const bases = () => (ids ??= setup().catch((e) => { ids = null; throw e; }));
async function setup() {
  if (pageId().length !== 32) throw new Say("NOTION_PAGE must be the link of a Notion page.");
  const found: Record<string, string> = Object.fromEntries((await everything("GET", `/blocks/${pageId()}/children`)).filter((b) => b.type === "child_database").map((b) => [b.child_database.title, b.id]));
  for (const base of ["Sources", "Clips", "System"] as Base[]) {
    const make = (k: string, t: string | string[]) => [k, Array.isArray(t) ? { select: { options: t.map((name) => ({ name })) } } : t.startsWith("relation:") ? { relation: { database_id: found[t.slice(9)], type: "single_property", single_property: {} } } : { [t]: {} }];
    const want = Object.entries(schema[base]) as [string, string | string[]][];
    if (!found[base]) found[base] = (await req("POST", "/databases", { parent: { type: "page_id", page_id: pageId() }, title: [{ type: "text", text: { content: base } }], properties: Object.fromEntries(want.map(([k, t]) => make(k, t))) })).id;
    else {
      const have = (await req("GET", `/databases/${found[base]}`)).properties, add = want.filter(([k, t]) => t !== "title" && !have[k]);
      if (add.length) await req("PATCH", `/databases/${found[base]}`, { properties: Object.fromEntries(add.map(([k, t]) => make(k, t))) });
    }
  }
  return found;
}

const rich = (s: string) => (s.match(/[\s\S]{1,1900}/g) || []).slice(0, 100).map((c) => ({ type: "text", text: { content: c } }));
function flat(p: any): Row {
  const out: Row = { id: p.id, edited: p.last_edited_time, created: p.created_time, url: p.url ?? "" };
  for (const [k, v] of Object.entries<any>(p.properties)) {
    const x = v[v.type];
    out[k] = v.type === "title" || v.type === "rich_text" ? x.map((y: any) => y.plain_text).join("") : v.type === "select" ? x?.name ?? "" : v.type === "date" ? x?.start ?? "" : v.type === "relation" ? x[0]?.id ?? "" : x;
  }
  return out;
}
function props(base: Base, o: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => {
    const t = (schema[base] as Record<string, string | string[]>)[k];
    if (!t) throw new Error(`no field ${k} in ${base}`);
    return [k, Array.isArray(t) ? { select: v ? { name: v } : null } : t === "title" || t === "rich_text" ? { [t]: rich(String(v ?? "")) } : t === "date" ? { date: v ? { start: v } : null } : t.startsWith("relation") ? { relation: v ? [{ id: v }] : [] } : { [t]: v === "" || v === undefined ? null : v }];
  }));
}
/** Rows, newest first. query("Clips", { Status: ["Queued"] }) keeps only these. */
export async function query(base: Base, equal: Record<string, string[]> = {}): Promise<Row[]> {
  const and = Object.entries(equal).map(([property, v]) => ({ or: v.map((equals) => ({ property, select: { equals } })) }));
  return (await everything("POST", `/databases/${(await bases())[base]}/query`, { sorts: [{ timestamp: "created_time", direction: "descending" }], ...(and.length ? { filter: { and } } : {}) })).map(flat);
}
/** One row, only if it really belongs to this base. */
export async function get(base: Base, id: string): Promise<Row> {
  const p = /^[\w-]{8,40}$/.test(id) ? await req("GET", `/pages/${id}`) : null, plain = (s: string) => String(s).replace(/-/g, "");
  if (!p || plain(p.parent?.database_id) !== plain((await bases())[base])) throw new Say("This line does not exist any more.");
  return flat(p);
}
export const create = async (base: Base, o: Record<string, unknown>) => flat(await req("POST", "/pages", { parent: { database_id: (await bases())[base] }, properties: props(base, o) }));
export const update = async (base: Base, id: string, o: Record<string, unknown>) => flat(await req("PATCH", `/pages/${id}`, { properties: props(base, o) }));
export const archive = (id: string) => req("PATCH", `/pages/${id}`, { archived: true });

// ---------- System ----------
export type Config = typeof DEFAULTS;
const named = (rows: Row[], kind: string, name: string) => rows.find((r) => r.Kind === kind && r.Name === name);
export const parse = <T,>(t: string | undefined, d: T): T => { try { return t ? JSON.parse(t) : d; } catch { return d; } };
export const configOf = (rows: Row[]): Config => ({ ...DEFAULTS, ...parse<Partial<Config>>(named(rows, "Setting", "settings")?.Text, {}) });
export const infoOf = <T,>(rows: Row[], name: string, d: T): T => parse<T>(named(rows, "Info", name)?.Text, d);
export async function put(rows: Row[], kind: "Setting" | "Info", name: string, data: unknown) {
  const old = named(rows, kind, name), Text = JSON.stringify(data);
  if (old) { await update("System", old.id, { Text }); old.Text = Text; } else rows.push(await create("System", { Name: name, Kind: kind, Text }));
}
export async function alert(rows: Row[], title: string, text: string, level: string) {
  if (!rows.some((r) => r.Kind === "Alert" && r.Name === title && r.Text === text)) rows.push(await create("System", { Name: title, Kind: "Alert", Text: text, Level: level, Sent: false }));
}
