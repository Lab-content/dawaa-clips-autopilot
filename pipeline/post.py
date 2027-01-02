"""Publishes one clip. The web app decides which clip and when (web/lib/plan.ts); this file only makes sure it is safe.

  python -m pipeline.post --clip ID --slot 2027-01-02T12:00
  python -m pipeline.post --facebook ID    sends a clip that is already on Instagram to the Page
  python -m pipeline.post --send ID --to TikTok,YouTube    sends a clip that is already on Instagram there, through Buffer
  python -m pipeline.post --recover        settles a clip that was left in the middle of a publication
  python -m pipeline.post --check          are the Meta token and the two accounts right?
A clip is never published twice: Notion says "Publishing" BEFORE Meta is asked to publish, and an unclear answer is checked, never guessed.
"""
import argparse
import datetime as dt
import os
import re
import tempfile

from .buffer import PLACES, Buffer, BufferError
from .check import problems
from .ctx import Ctx, clean, iso, now, parse, run_main
from .meta import Meta, MetaError


def tags(text):
    out = []
    for t in re.split(r"[\s,]+", text or ""):
        t = "#" + re.sub(r"[^\w]", "", t)
        if len(t) > 1 and t.lower() not in [x.lower() for x in out]:
            out.append(t)
    return out


def caption(clip, cfg, source=None):
    t = clip["Caption"].strip()
    who = (source or {}).get("Creator", "").strip()
    if cfg["credit"] and who and who.lstrip("@").lower() not in t.lower():
        t += f"\n\n🎙 {who}"
    h = tags(f"{cfg['hashtags']} {clip['Hashtags']}")[:5]  # Instagram takes five at most
    return t + ("\n\n" + " ".join(h) if h else "")


def norm(t):
    return re.sub(r"\s+|#\w+", "", t or "").lower()


class Poster:
    def __init__(self, c, meta):
        self.c, self.n, self.m, self.cfg = c, c.notion, meta, c.config()

    def set(self, clip, **o):
        clip.update(self.n.update("Clips", clip["id"], {k.replace("_", " "): v for k, v in o.items()}))

    def text(self, clip):
        return caption(clip, self.cfg, self.n.get(clip["Source"]) if clip["Source"] else None)

    def refuse(self, clip, why):
        tries = (clip["Tries"] or 0) + 1
        self.set(clip, Status="Failed" if tries >= 2 else "Queued", Tries=tries, Error=clean(why)[:500], Slot="", Container="")
        self.c.alert("A post failed", f"{clip['Name']}: {why}" + (" It will be tried once more." if tries < 2 else ""), "error")
        print("not published, the reason is in the web app")
        return 1

    def publish(self, cid, slot):
        if not self.cfg["live"] or self.cfg["paused"]:
            print("Live is off or publishing is paused: nothing left")
            return 0
        self.recover()
        clip, others = self.n.get(cid), self.n.query("Clips", Status=["Publishing", "Published"])
        if clip["Status"] != "Queued":
            print("this clip is not waiting any more")
            return 0
        if any(o["Slot"] == slot for o in others):
            print("this slot is already used")
            return 0
        text = self.text(clip)
        if not clip["Caption"].strip():
            return self.refuse(clip, "the caption is empty")
        if len(text) > 2200:
            return self.refuse(clip, "the caption is longer than 2200 characters")
        if norm(text) in {norm(x.get("caption")) for x in self.m.recent()}:
            return self.refuse(clip, "this caption is already online on the account")
        with tempfile.TemporaryDirectory() as w:
            video = self.c.drive.download(clip["Video"], os.path.join(w, "v.mp4"))
            cover = self.c.drive.download(clip["Cover"], os.path.join(w, "c.jpg")) if clip["Cover"] else None
            bad, m = problems(video)
            if bad:
                return self.refuse(clip, " ; ".join(bad))
            try:
                box = self.m.container(video, cover, text, self.cfg["trial"])
            except (MetaError, RuntimeError) as e:
                return self.refuse(clip, str(e))
            self.set(clip, Status="Publishing", Slot=slot, Container=box, Published_at=iso(now()), Error="")
            try:
                r = self.m.publish(box)
            except MetaError as e:
                if e.code in (None, 1, 2):  # no clear answer: it may be online
                    self.c.alert("Checking a post", f"{clip['Name']}: Meta did not answer clearly. It is checked again in a few minutes.", "warn")
                    return 0
                return self.refuse(clip, str(e))
            self.online(clip, r["id"])
            if self.cfg["facebook"]:
                self.facebook(clip, video, text, m["seconds"])
            self.elsewhere(clip, video, text, m["seconds"], [p for p in PLACES if self.cfg[p.lower()]])
        self.late()
        print("published")
        return 0

    def online(self, clip, media):
        self.set(clip, Status="Published", Instagram_id=media)  # before anything else can fail
        try:
            self.set(clip, Post_link=self.m.get(media, fields="permalink").get("permalink"))
        except MetaError:
            pass
        self.c.alert("Clip published", clip["Name"], "ok", clip["Post link"])

    def said(self, clip, place, why=""):
        """The Error of a clip that is online: one line for each place that refused it."""
        return "\n".join([x for x in (clip["Error"] or "").split("\n") if x and not x.startswith(f"{place}: ")] + ([f"{place}: {' '.join(clean(why).split())[:300]}"] if str(why) else []))

    def facebook(self, clip, video, text, seconds):
        try:
            self.set(clip, Facebook_id=self.m.page_video(video, text, seconds), Error=self.said(clip, "Facebook"))
            return 0
        except Exception as e:  # noqa: BLE001  Instagram is already online: this must never look like a failed post
            self.set(clip, Error=self.said(clip, "Facebook", e))
            self.c.alert("Facebook failed", f"{clip['Name']} is on Instagram. Open it and choose “Send to Facebook again”.", "warn")
            return 1

    def elsewhere(self, clip, video, text, seconds, places):
        """TikTok and YouTube. Instagram is already online: whatever happens here, the post stays a good one."""
        places = [p for p in places if not clip.get(f"{p} id")]
        if not places:
            return 0
        ids, bad = {}, []
        try:
            b = Buffer()
        except BufferError as e:
            b, bad = None, [(p, e) for p in places]
        for p in places if b else []:
            try:
                ids[p] = b.send(p, video, clip["Name"], text, seconds)
                self.set(clip, **{f"{p} id": ids[p], "Error": self.said(clip, p)})
            except Exception as e:  # noqa: BLE001
                bad.append((p, e))
        return self.settle(clip, b, ids, bad, wait=True)

    def settle(self, clip, b, ids, bad=(), wait=False):
        """Writes down what the networks answered. No answer yet: the next post or the daily numbers ask again."""
        bad = list(bad)
        try:
            for p, (state, x) in ((b.wait(ids) if wait else b.states(ids)) if ids else {}).items():
                if state == "sent" and (x or not wait):  # still no link at the second look: the account's own page
                    self.set(clip, **{f"{p} link": x or b.channel(p)["externalLink"]})
                elif state == "error":
                    self.set(clip, **{f"{p} id": ""})
                    bad.append((p, x))
            for p, why in bad:
                self.set(clip, Error=self.said(clip, p, why))
            if bad:
                names = " and ".join(p for p, _ in bad)
                self.c.alert(f"{names} failed", f"{clip['Name']} is on Instagram, not on {names}. Open it: the reason is there, and a button to send it again.", "warn")
        except Exception as e:  # noqa: BLE001
            print(f"TikTok and YouTube: not finished ({type(e).__name__}), asked again later")
        return 1 if bad else 0

    def late(self):
        """Clips that left for TikTok or YouTube and whose link is not known yet."""
        if not os.environ.get("BUFFER_KEY"):
            return
        try:
            for clip in self.n.query("Clips", Status="Published"):
                ids = {p: clip[f"{p} id"] for p in PLACES if clip.get(f"{p} id") and not clip.get(f"{p} link")}
                if ids and clip["Published at"] and now() - parse(clip["Published at"]) < dt.timedelta(days=14):
                    self.settle(clip, Buffer(), ids)
        except Exception as e:  # noqa: BLE001  the post itself went well
            print(f"TikTok and YouTube: links not read ({type(e).__name__})")

    def more(self, cid, to):
        """The button of a clip: the places the owner said yes to, if it is not there yet."""
        clip = self.n.get(cid)
        if clip["Status"] != "Published":
            print("nothing to send")
            return 0
        with tempfile.TemporaryDirectory() as w:
            return self.elsewhere(clip, self.c.drive.download(clip["Video"], os.path.join(w, "v.mp4")), self.text(clip), clip["Length"] or 0, [p for p in PLACES if p in (to or "").split(",")])

    def again(self, cid):
        clip = self.n.get(cid)
        if clip["Status"] != "Published" or clip["Facebook id"]:
            print("nothing to send")
            return 0
        with tempfile.TemporaryDirectory() as w:
            return self.facebook(clip, self.c.drive.download(clip["Video"], os.path.join(w, "v.mp4")), self.text(clip), clip["Length"] or 0)

    def recover(self):
        for clip in self.n.query("Clips", Status="Publishing"):
            state, text = self.m.container_state(clip["Container"]), norm(self.text(clip))
            found = next((x for x in self.m.recent() if norm(x.get("caption")) == text), None)
            if found:
                self.online(clip, found["id"])
            elif state in ("ERROR", "EXPIRED"):
                self.refuse(clip, "the publication was interrupted, nothing went online.")
            else:
                self.c.alert("Look at Instagram", f"{clip['Name']}: I cannot tell if it is online. Check the account, then open the clip here and say if it is.", "error")


def check(c, m):
    out = []
    for name, f in {"Meta token": lambda: m.get(m.page, fields="id"), "Instagram account": lambda: m.get(m.ig, fields="id"),
                    "Page and Instagram are linked": lambda: (m.get(m.page, fields="instagram_business_account").get("instagram_business_account") or {}).get("id") == m.ig or 1 / 0}.items():
        try:
            f()
            out.append([name, True, ""])
        except ZeroDivisionError:
            out.append([name, False, "IG_USER_ID is not the account linked to this Page"])
        except Exception as e:  # noqa: BLE001
            out.append([name, False, clean(e)[:200]])
    try:
        d = m.get("debug_token", input_token=m.tok)["data"]
        ends = [t for t in (d.get("expires_at"), d.get("data_access_expires_at")) if t]
        left = (min(ends) - now().timestamp()) / 86400 if ends else None
        out.append(["Token lasts", left is None or left > 21, "" if left is None else f"{left:.0f} days left"])
        if left is not None and left < 21:
            c.alert("Renew the Meta token", f"{left:.0f} days left. See docs/SETUP.md, step 5.", "error")
    except MetaError:
        pass
    on = [p for p in PLACES if c.config()[p.lower()]]
    if os.environ.get("BUFFER_KEY") or on:
        try:
            lines = Buffer().check(PLACES)
        except BufferError as e:
            lines = [[p, False, str(e)[:200]] for p in PLACES]
        out += [x for x in lines if x[1] or x[0] in on or not any(y[1] for y in lines)]
    c.info("meta", {"at": iso(now()), "tests": out})
    print("\n".join(f"{'ok ' if ok else 'BAD'} {n} {'' if n in PLACES else t}" for n, ok, t in out))  # account names stay out of public logs
    return 0 if all(ok for _, ok, _ in out) else 1


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--clip")
    a.add_argument("--slot")
    a.add_argument("--facebook")
    a.add_argument("--send")
    a.add_argument("--to")
    a.add_argument("--recover", action="store_true")
    a.add_argument("--check", action="store_true")
    a = a.parse_args()
    c, m = Ctx(), Meta()
    if a.check:
        return check(c, m)
    p = Poster(c, m)
    return p.again(a.facebook) if a.facebook else p.more(a.send, a.to) if a.send else p.recover() if a.recover else p.publish(a.clip, a.slot)


if __name__ == "__main__":
    run_main("post", main)
