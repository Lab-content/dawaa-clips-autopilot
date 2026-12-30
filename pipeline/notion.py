"""Notion, the only database: Sources (what goes in), Clips (what goes out), System (settings, alerts, devices).

The three bases live inside one page and are found by their name. web/schema.json describes them; web/lib/notion.ts is the same thing for the web app.
"""
import json
import os
import re
import time
from pathlib import Path

import requests

SCHEMA = json.loads((Path(__file__).parent.parent / "web" / "schema.json").read_text())
API = "https://api.notion.com/v1"


def at(url):
    """The address to call; tests send everything to a local fake server."""
    mock = os.environ.get("MOCK")
    return url.replace("https://", f"{mock}/", 1) if mock else url


def rich(text, n=1900):
    return [{"type": "text", "text": {"content": text[i:i + n]}} for i in range(0, len(text), n)][:100]


def to_prop(kind, v):
    if isinstance(kind, list):
        return {"select": {"name": v} if v else None}
    if kind in ("title", "rich_text"):
        return {kind: rich(str(v if v is not None else ""))}
    if kind == "date":
        return {"date": {"start": v} if v else None}
    if kind.startswith("relation"):
        return {"relation": [{"id": v}] if v else []}
    if kind == "checkbox":
        return {kind: bool(v)}
    return {kind: None if v == "" else v}


def from_prop(p):
    t, v = p["type"], p[p["type"]]
    if t in ("title", "rich_text"):
        return "".join(x["plain_text"] for x in v)
    if t == "select":
        return v["name"] if v else ""
    if t == "date":
        return v["start"] if v else ""
    if t == "relation":
        return v[0]["id"] if v else ""
    return v


class Notion:
    def __init__(self, token, page):
        self.token, self.page, self._ids = token, re.sub(r"[^0-9a-f]", "", page.split("?")[0].split("#")[0].lower())[-32:], None

    def req(self, method, path, body=None):
        for k in range(6):
            try:
                r = requests.request(method, at(API) + path, json=body, timeout=60, headers={"Authorization": f"Bearer {self.token}", "Notion-Version": "2022-06-28"})
            except requests.RequestException:
                if k == 5 or (method == "POST" and not path.endswith("/query")):  # a create that timed out may have worked: never sent twice
                    raise RuntimeError("Notion: no answer") from None
                time.sleep(2 ** k)
                continue
            if r.ok:
                return r.json()
            if (r.status_code == 429 or (r.status_code >= 500 and method != "POST")) and k < 5:
                time.sleep(float(r.headers.get("Retry-After", 2 ** k)))
                continue
            raise RuntimeError(f"Notion {method} {path.split('/')[1]} -> {r.status_code} {r.json().get('code', '') if 'json' in r.headers.get('content-type', '') else ''}")

    def pages(self, method, path, body=None):
        cur = None
        while True:
            if method == "GET":
                r = self.req("GET", f"{path}?page_size=100" + (f"&start_cursor={cur}" if cur else ""))
            else:
                r = self.req("POST", path, {**(body or {}), "page_size": 100, **({"start_cursor": cur} if cur else {})})
            yield from r["results"]
            if not r.get("has_more"):
                return
            cur = r["next_cursor"]

    def db(self, name):
        if self._ids is None:
            self._ids = {b["child_database"]["title"]: b["id"] for b in self.pages("GET", f"/blocks/{self.page}/children") if b["type"] == "child_database"}
        if name not in self._ids:
            raise RuntimeError(f"The Notion base {name} does not exist yet: open the web app, it creates it")
        return self._ids[name]

    def flat(self, p):
        return {"id": p["id"], "edited": p["last_edited_time"], "created": p["created_time"], **{k: from_prop(v) for k, v in p["properties"].items()}}

    def props(self, base, o):
        return {k: to_prop(SCHEMA[base][k], v) for k, v in o.items()}

    def query(self, base, **equal):
        """query("Clips", Status="Queued"); a list means any of them."""
        flt = [{"or": [{"property": k, "select": {"equals": x}} for x in (v if isinstance(v, list) else [v])]} for k, v in equal.items()]
        return [self.flat(p) for p in self.pages("POST", f"/databases/{self.db(base)}/query", {"filter": {"and": flt}} if flt else {})]

    def get(self, page):
        return self.flat(self.req("GET", f"/pages/{page}"))

    def create(self, base, o):
        return self.flat(self.req("POST", "/pages", {"parent": {"database_id": self.db(base)}, "properties": self.props(base, o)}))

    def update(self, base, page, o):
        return self.flat(self.req("PATCH", f"/pages/{page}", {"properties": self.props(base, o)}))

    def write_body(self, page, title, text):
        """Replaces the whole text of a page."""
        for b in list(self.pages("GET", f"/blocks/{page}/children")):
            self.req("DELETE", f"/blocks/{b['id']}")
        kids = [{"type": "heading_2", "heading_2": {"rich_text": rich(title)}}] + [{"type": "paragraph", "paragraph": {"rich_text": rich(p)}} for p in text.split("\n\n") if p.strip()]
        for i in range(0, len(kids), 90):
            self.req("PATCH", f"/blocks/{page}/children", {"children": kids[i:i + 90]})
