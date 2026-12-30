"""Publishes one clip. The web app decides which clip and when (web/lib/plan.ts); this file only makes sure it is safe.

  python -m pipeline.post --clip ID --slot 2027-01-02T12:00
  python -m pipeline.post --facebook ID    sends a clip that is already on Instagram to the Page
  python -m pipeline.post --recover        settles a clip that was left in the middle of a publication
  python -m pipeline.post --check          are the Meta token and the two accounts right?
A clip is never published twice: Notion says "Publishing" BEFORE Meta is asked to publish, and an unclear answer is checked, never guessed.
"""
import argparse
import os
import re
import tempfile

from .check import problems
from .ctx import Ctx, clean, iso, now, run_main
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
        print("published")
        return 0

    def online(self, clip, media):
        self.set(clip, Status="Published", Instagram_id=media)  # before anything else can fail
        try:
            self.set(clip, Post_link=self.m.get(media, fields="permalink").get("permalink"))
        except MetaError:
            pass
        self.c.alert("Clip published", clip["Name"], "ok", clip["Post link"])

    def facebook(self, clip, video, text, seconds):
        try:
            self.set(clip, Facebook_id=self.m.page_video(video, text, seconds), Error="")
            return 0
        except Exception as e:  # noqa: BLE001  Instagram is already online: this must never look like a failed post
            self.set(clip, Error=f"Facebook: {clean(e)[:300]}")
            self.c.alert("Facebook failed", f"{clip['Name']} is on Instagram. Open it and choose “Send to Facebook again”.", "warn")
            return 1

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
    c.info("meta", {"at": iso(now()), "tests": out})
    print("\n".join(f"{'ok ' if ok else 'BAD'} {n} {t}" for n, ok, t in out))
    return 0 if all(ok for _, ok, _ in out) else 1


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--clip")
    a.add_argument("--slot")
    a.add_argument("--facebook")
    a.add_argument("--recover", action="store_true")
    a.add_argument("--check", action="store_true")
    a = a.parse_args()
    c, m = Ctx(), Meta()
    if a.check:
        return check(c, m)
    p = Poster(c, m)
    return p.again(a.facebook) if a.facebook else p.recover() if a.recover else p.publish(a.clip, a.slot)


if __name__ == "__main__":
    run_main("post", main)
