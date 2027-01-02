"""TikTok and YouTube Shorts, through Buffer's free plan: one key, no app of our own to have approved.

A video is uploaded once, then used for both. Before each post Buffer's own list is read, so the same text never leaves twice on a channel.
"""
import base64
import os
import time
from urllib.parse import urljoin

import requests

from .ctx import clean
from .notion import at

API, UPLOADS = "https://api.buffer.com", "https://uploads.buffer.com/uploads"
PLACES = ("TikTok", "YouTube")
PIECE = 48 << 20  # Buffer takes 100 MB at most in one request
WAITS = (10, 20, 40, 60, 60, 60)  # the free plan counts requests, so few questions
EDUCATION = "27"


class BufferError(RuntimeError):
    def __init__(self, msg):
        super().__init__(clean(msg))


def rest(seconds):
    time.sleep(.02 if os.environ.get("MOCK") else seconds)


def short(text, n):
    """At most n characters, counted as TikTok does: an emoji is two."""
    return text.encode("utf-16-le")[:n * 2].decode("utf-16-le", "ignore").strip()


def plain(text):
    return text.replace("<", "").replace(">", "")  # YouTube refuses both signs


def same(text):
    return "".join((text or "").split())


class Buffer:
    def __init__(self):
        self.key = os.environ.get("BUFFER_KEY", "").strip()
        if not self.key:
            raise BufferError("BUFFER_KEY is not in the GitHub secrets yet. See docs/SETUP.md, step 7.")
        self._channels, self._assets = None, {}

    def ask(self, query, tries=3, **variables):
        for k in range(tries):
            try:
                r = requests.post(at(API), json={"query": query, "variables": variables}, headers={"Authorization": f"Bearer {self.key}"}, timeout=90)
                j = r.json()
            except (requests.RequestException, ValueError) as e:
                if k == tries - 1:
                    raise BufferError(f"no clear answer from Buffer ({type(e).__name__})") from None
                rest(5 * (k + 1))
                continue
            if r.ok and not j.get("errors") and j.get("data"):
                return j["data"]
            if (r.status_code == 429 or r.status_code >= 500) and k < tries - 1:
                wait = r.headers.get("Retry-After", "")
                rest(min(int(wait) if wait.isdigit() else 10 * (k + 1), 120))
                continue
            e = (j.get("errors") or [{}])[0] if isinstance(j, dict) else {}
            code = (e.get("extensions") or {}).get("code", "")
            raise BufferError("Buffer refuses the key. Make a new one and replace BUFFER_KEY in GitHub." if code in ("UNAUTHORIZED", "UNAUTHENTICATED") or r.status_code == 401 else f"Buffer {r.status_code} {code}: {e.get('message', '')}")

    def channel(self, place):
        """The one connected account of this network. Two would be a guess, so they are refused."""
        if self._channels is None:
            orgs = self.ask("query { account { organizations { id } } }")["account"]["organizations"]
            self._channels = [{**c, "org": o["id"]} for o in orgs for c in
                              self.ask("query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name service externalLink isDisconnected isLocked } }", o=o["id"])["channels"]]
        mine = [c for c in self._channels if c["service"] == place.lower()]
        if not mine:
            raise BufferError(f"no {place} account is connected in Buffer")
        if len(mine) > 1:
            raise BufferError(f"Buffer holds {len(mine)} {place} accounts. Keep only the one of this page")
        if mine[0]["isDisconnected"] or mine[0]["isLocked"]:
            raise BufferError(f"Buffer lost its link to {place}. Open Buffer and connect the account again")
        return mine[0]

    def begin(self, org, name, size):
        """Opens an upload -> its address"""
        meta = ",".join(f"{k} {base64.b64encode(v.encode()).decode()}" for k, v in (("filename", name), ("organizationId", org)))
        try:
            r = requests.post(at(UPLOADS), headers={"Authorization": f"Bearer {self.key}", "Tus-Resumable": "1.0.0", "Upload-Length": str(size), "Upload-Metadata": meta}, timeout=90)
        except requests.RequestException as e:
            raise BufferError(f"upload: no answer from Buffer ({type(e).__name__})") from None
        if r.status_code in (401, 403):
            raise BufferError("the Buffer key may not upload videos. Make a new key with assets:read and assets:write, then replace BUFFER_KEY in GitHub")
        if r.status_code != 201 or not r.headers.get("Location"):
            raise BufferError(f"upload {r.status_code}: {r.text[:200]}")
        return urljoin(at(UPLOADS), r.headers["Location"])

    def upload(self, video, org):
        """-> asset id, ready to be used"""
        if org in self._assets:
            return self._assets[org]
        size, pos = os.path.getsize(video), 0
        url = self.begin(org, "clip.mp4", size)
        with open(video, "rb") as f:
            while pos < size:
                f.seek(pos)
                try:
                    r = requests.patch(url, data=f.read(PIECE), headers={"Authorization": f"Bearer {self.key}", "Tus-Resumable": "1.0.0", "Upload-Offset": str(pos), "Content-Type": "application/offset+octet-stream"}, timeout=900)
                except requests.RequestException as e:
                    raise BufferError(f"upload: cut off ({type(e).__name__})") from None
                if r.status_code not in (200, 204):
                    raise BufferError(f"upload {r.status_code}: {r.text[:200]}")
                pos = min(size, pos + PIECE)
        a = r.json()
        if a.get("status") != "ready":
            raise BufferError("Buffer could not read the video")
        self._assets[org] = a["id"]
        return a["id"]

    def seen(self, c, text):
        """Id of a post with this text that Buffer already has for this channel."""
        got = self.ask("query($o: OrganizationId!, $c: [ChannelId!]) { posts(first: 30, input: { organizationId: $o, filter: { channelIds: $c }, sort: [{ field: createdAt, direction: desc }] }) { edges { node { id text status } } } }", o=c["org"], c=[c["id"]])
        return next((p["id"] for p in (e["node"] for e in got["posts"]["edges"]) if p["status"] not in ("error", "draft") and same(p["text"]) == same(text)), None)

    def send(self, place, video, name, text, seconds):
        """Asks Buffer to publish now -> id of the post at Buffer"""
        c, tube = self.channel(place), place == "YouTube"
        text = short(plain(text), 4900) if tube else short(text, 2200)
        old = self.seen(c, text)
        if old:
            return old
        o = {"channelId": c["id"], "text": text, "schedulingType": "automatic", "mode": "shareNow", "needsApproval": False}
        o["assets"] = [{"video": {"id": self.upload(video, c["org"]), **({} if tube else {"metadata": {"thumbnailOffset": 1000}})}}]
        if tube:  # a Short lasts three minutes at most
            o["metadata"] = {"youtube": {"title": short(plain(name), 100), "categoryId": EDUCATION, "type": "short" if seconds <= 180 else "regularVideo", "privacy": "public", "madeForKids": False}}
        try:
            r = self.ask("mutation($i: CreatePostInput!) { createPost(input: $i) { ... on PostActionSuccess { post { id } } ... on MutationError { message } } }", tries=1, i=o)["createPost"]
        except BufferError:  # it may have been taken: the list says
            rest(15)
            old = self.seen(c, text)
            if old:
                return old
            raise
        if not r.get("post"):
            raise BufferError(r.get("message") or "Buffer refused the post")
        return r["post"]["id"]

    def states(self, ids):
        """{place: post id} -> {place: (sent | error | pending, link or reason)}"""
        names = list(ids)
        got = self.ask("query(" + ", ".join(f"$p{i}: PostId!" for i in range(len(names))) + ") { " + " ".join(f"p{i}: post(input: {{ id: $p{i} }}) {{ status externalLink error {{ message }} }}" for i in range(len(names))) + " }", **{f"p{i}": ids[n] for i, n in enumerate(names)})
        out = {}
        for i, n in enumerate(names):
            p = got[f"p{i}"]
            out[n] = ("sent", p["externalLink"] or "") if p["status"] == "sent" else ("error", (p["error"] or {}).get("message") or "the network refused it") if p["status"] == "error" else ("pending", "")
        return out

    def wait(self, ids):
        """Asks a few times until the networks have answered."""
        out, left = {}, dict(ids)
        for s in WAITS:
            if not left:
                break
            rest(s)
            out.update(self.states(left))
            left = {n: i for n, i in left.items() if out[n][0] == "pending"}
        return out

    def check(self, places):
        """-> lines for Settings: [name, right?, detail]"""
        out, orgs = [], set()
        for place in places:
            try:
                c = self.channel(place)
                orgs.add(c["org"])
                out.append([place, True, c["name"]])
            except BufferError as e:
                out.append([place, False, str(e)[:200]])
        try:
            for org in orgs:  # opens an upload and drops it: the key really may send videos
                requests.delete(self.begin(org, "check.mp4", 10), headers={"Authorization": f"Bearer {self.key}", "Tus-Resumable": "1.0.0"}, timeout=60)
        except requests.RequestException:
            pass
        except BufferError as e:
            out = [[n, False, str(e)[:200]] if ok else [n, ok, t] for n, ok, t in out]
        return out
