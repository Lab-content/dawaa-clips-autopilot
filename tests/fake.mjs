// Fake Notion, Drive, GitHub, Meta and Groq on one local port, so the whole path can be tested without any account.
// Every program sends https://host/path to http://127.0.0.1:PORT/host/path when MOCK is set.
import fs from "node:fs"; import http from "node:http";
export function fake({ source, words, delay = 0 }) {
  let n = 0; const id = () => String(++n).padStart(8, "0") + "-0000-4000-8000-000000000000", db = new Map(), pages = new Map(), blocks = new Map(), files = new Map(), s = { db, pages, files, runs: [], posts: [], trials: [], containers: new Map(), page: [], down: null, unclear: false, MOCK: "" };
  const now = () => new Date().toISOString(), json = (r, o, c = 200) => { r.writeHead(c, { "content-type": "application/json", "access-control-allow-origin": "*" }); r.end(JSON.stringify(o)); };
  const props = (base, given, old = {}) => { const out = { ...old }; for (const [k, t] of Object.entries(db.get(base).properties)) { const type = Object.keys(t).find((x) => x !== "id" && x !== "type" && x !== "name"); if (given[k] === undefined && old[k]) continue; const v = given[k]?.[type];
    if (given[k] !== undefined && !(type in given[k])) throw new Error(`${k} is a ${type}`); if (type === "select" && v && !v.name) throw new Error("select");
    out[k] = { type, [type]: type === "title" || type === "rich_text" ? (v ?? []).map((x) => { if (x.text.content.length > 2000) throw new Error("too long"); return { plain_text: x.text.content }; }) : type === "relation" ? v ?? [] : type === "checkbox" ? !!v : v ?? null }; }
    for (const k of Object.keys(given)) if (!db.get(base).properties[k]) throw new Error(`no property ${k}`); return out; };
  const file = (name, parent, body, mimeType) => { const f = { id: "file" + id(), name, parent, body, mimeType, size: String(body?.length ?? 0) }; files.set(f.id, f); return f; };
  const find = (f) => [...files.values()].filter(f), clean = ({ body, ...f }) => f;
  const srv = http.createServer(async (q, r) => {
    const buf = []; for await (const c of q) buf.push(c); const body = Buffer.concat(buf), u = new URL(q.url, "http://x"), [, host, ...rest] = u.pathname.split("/"), p = "/" + rest.join("/"), m = q.method;
    if (q.url === "/source.mp4") { r.writeHead(200, { "content-type": "video/mp4", "content-length": fs.statSync(source).size }); return m === "HEAD" ? r.end() : fs.createReadStream(source).pipe(r); }
    if (delay) await new Promise((x) => setTimeout(x, delay));
    try {
      if (s.down && host.includes(s.down)) return json(r, {}, 500);
      if (host === "api.notion.com") { const o = body.length ? JSON.parse(body) : {}, [, , kind, pid, sub] = p.split("/"); if (!/^Bearer /.test(q.headers.authorization)) return json(r, {}, 401);
        if (kind === "blocks" && m === "GET") return json(r, { results: blocks.get(pid.replace(/-/g, "")) ?? [], has_more: false });
        if (kind === "blocks" && m === "DELETE") { for (const l of blocks.values()) { const i = l.findIndex((b) => b.id === pid); if (i >= 0) l.splice(i, 1); } return json(r, {}); }
        if (kind === "blocks") { const k = pid.replace(/-/g, ""); blocks.set(k, [...(blocks.get(k) ?? []), ...o.children.map((c) => ({ id: id(), ...c }))]); return json(r, { results: [] }); }
        if (kind === "databases" && m === "POST" && !pid) { const d = { id: id(), title: o.title[0].text.content, properties: o.properties }; db.set(d.id, d); const k = o.parent.page_id.replace(/-/g, ""); blocks.set(k, [...(blocks.get(k) ?? []), { id: d.id, type: "child_database", child_database: { title: d.title } }]); return json(r, d); }
        if (kind === "databases" && sub === "query") { const all = [...pages.values()].filter((x) => x.parent.database_id === pid && !x.archived && (o.filter?.and ?? []).every((a) => a.or.some((e) => x.properties[e.property].select?.name === e.select.equals))).sort((a, b) => (a.n - b.n) * (o.sorts?.[0].direction === "descending" ? -1 : 1)), a = Number(o.start_cursor || 0); return json(r, { results: all.slice(a, a + 100), has_more: all.length > a + 100, next_cursor: String(a + 100) }); }
        if (kind === "databases") { if (m === "PATCH") Object.assign(db.get(pid).properties, o.properties); return json(r, db.get(pid)); }
        if (kind === "pages" && m === "POST") { const x = { id: id(), n, parent: o.parent, url: "https://www.notion.so/x", created_time: now(), last_edited_time: now(), properties: props(o.parent.database_id, o.properties) }; pages.set(x.id, x); return json(r, x); }
        const x = pages.get(pid); if (!x) return json(r, { code: "object_not_found" }, 404); if (m === "PATCH") { if (o.archived) x.archived = true; if (o.properties) x.properties = props(x.parent.database_id, o.properties, x.properties); x.last_edited_time = now(); } return json(r, x); }
      if (host === "oauth2.googleapis.com") return json(r, { access_token: "t", expires_in: 3600 });
      if (host === "www.googleapis.com") { const fid = p.split("/files/")[1], up = p.startsWith("/upload");
        if (q.method === "OPTIONS") { r.writeHead(200, { "access-control-allow-origin": "*", "access-control-allow-methods": "*", "access-control-allow-headers": "*" }); return r.end(); }
        if (p.startsWith("/session/")) { const f = files.get(p.split("/")[2]), a = Number(q.headers["content-range"]?.match(/bytes (\d+)/)?.[1] ?? 0); f.body = Buffer.concat([a ? f.body : Buffer.alloc(0), body]); f.size = String(f.body.length); const total = Number(q.headers["content-range"]?.split("/")[1] ?? f.body.length); if (f.body.length < total) { r.writeHead(308, { Range: `bytes=0-${f.body.length - 1}` }); return r.end(); } return json(r, { id: f.id }); }
        if (up && u.searchParams.get("uploadType") === "resumable") { const o = body.length ? JSON.parse(body) : {}, f = fid ? files.get(fid) : file(o.name, o.parents[0], Buffer.alloc(0), q.headers["x-upload-content-type"]); r.writeHead(200, { Location: `${s.MOCK}/www.googleapis.com/session/${f.id}` }); return r.end(); }
        if (up && !fid) { const t = body.toString(), part = t.split(/\r\n--/)[0].split("\r\n\r\n")[1], o = JSON.parse(part), c = t.split("\r\n\r\n").slice(2).join("\r\n\r\n").replace(/\r\n--[^\r\n]*--\s*$/, ""); return json(r, { id: file(o.name, o.parents[0], Buffer.from(c), "application/json").id }); }
        if (!fid && m === "POST") { const o = JSON.parse(body); return json(r, { id: file(o.name, o.parents[0], undefined, o.mimeType).id }); }
        if (!fid) { const k = u.searchParams.get("q"), name = k.match(/name = '([^']+)'/)?.[1], par = k.match(/'([^']+)' in parents/)?.[1]; return json(r, { files: find((f) => f.parent === par && (!name || f.name === name)).map(clean) }); }
        if (fid === "root") return json(r, { id: "root" }); const f = files.get(fid); if (!f) return json(r, {}, 404);
        if (u.searchParams.get("alt") === "media") { const g = q.headers.range?.match(/bytes=(\d+)-(\d*)/), h = { "content-type": f.mimeType ?? "application/octet-stream" }; if (!g) { r.writeHead(200, { ...h, "content-length": f.body.length }); return r.end(f.body); } const a = Number(g[1]), b = Math.min(f.body.length - 1, g[2] ? Number(g[2]) : Infinity); r.writeHead(206, { ...h, "content-length": b - a + 1, "content-range": `bytes ${a}-${b}/${f.body.length}` }); return r.end(f.body.subarray(a, b + 1)); }
        return json(r, clean(f)); }
      if (host === "api.github.com") { const flow = p.match(/workflows\/(\w+)\.yml/)[1]; if (m === "POST") { s.runs.push({ flow, status: "queued", ...JSON.parse(body).inputs }); r.writeHead(204); return r.end(); } return json(r, { workflow_runs: s.runs.filter((x) => x.flow === flow).slice(-5) }); }
      if (host === "api.groq.com") return json(r, { language: "en", words: words.map(([start, end, word]) => ({ start, end, word })) });
      if (host.startsWith("rupload") || host.startsWith("graph-video")) { s.page.push(body.length); return json(r, { success: true, id: "fb1" }); }
      if (host === "graph.facebook.com") { const o = m === "GET" ? Object.fromEntries(u.searchParams) : Object.fromEntries(new URLSearchParams(body.toString()));
        if (p.endsWith("/media") && m === "POST" && o.trial_params) { s.trials.push(o.caption); return json(r, { error: { code: 10, error_subcode: 2207081, message: "x", error_user_msg: "The Instagram account does not meet the trial reel follower requirement to create trial reels." } }, 400); }
        if (p.endsWith("/media") && m === "POST") { const c = "c" + ++n; s.containers.set(c, { ...o, status: "FINISHED" }); return json(r, { id: c }); }
        if (p.endsWith("/media_publish")) { const c = s.containers.get(o.creation_id); if (s.unclear) { c.status = s.unclear === "online" ? "PUBLISHED" : "FINISHED"; if (s.unclear === "online") s.posts.unshift({ id: "m" + ++n, caption: c.caption }); return json(r, { error: { code: 2, message: "try later" } }, 500); } c.status = "PUBLISHED"; s.posts.unshift({ id: "m" + ++n, caption: c.caption }); return json(r, { id: s.posts[0].id }); }
        if (p.endsWith("/media")) return json(r, { data: s.posts }); if (p.endsWith("/insights")) return json(r, { data: [{ values: [{ value: o.metric === "ig_reels_avg_watch_time" ? 5000 : 120 }] }] });
        if (p.endsWith("/video_reels")) return json(r, { video_id: "fb1", upload_url: "https://rupload.facebook.com/video-upload/fb1" }); if (p === "/debug_token") return json(r, { data: { expires_at: 0, data_access_expires_at: Date.now() / 1000 + 80 * 86400 } });
        const c = s.containers.get(p.slice(1)); if (c) return json(r, { status_code: c.status }); if (p.startsWith("/m")) return json(r, { permalink: "https://www.instagram.com/reel/x/" }); return json(r, { id: p.slice(1), instagram_business_account: { id: "ig1" } }); }
      json(r, {}, 404);
    } catch (e) { console.error("FAKE", m, q.url.slice(0, 120), e.message); json(r, { error: e.message }, 400); }
  });
  s.close = () => { srv.closeAllConnections(); srv.close(); };
  return new Promise((ok) => srv.listen(0, "127.0.0.1", () => { s.port = srv.address().port; s.MOCK = `http://127.0.0.1:${s.port}`; ok(s); }));
}
export const flat = (x) => ({ id: x.id, ...Object.fromEntries(Object.entries(x.properties).map(([k, v]) => { const y = v[v.type]; return [k, Array.isArray(y) ? (v.type === "relation" ? y[0]?.id : y.map((z) => z.plain_text).join("")) : v.type === "select" ? y?.name ?? "" : v.type === "date" ? y?.start ?? "" : y]; })) });
