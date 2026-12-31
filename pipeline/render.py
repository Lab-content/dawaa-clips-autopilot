"""Edit project (made by the Claude Code session) -> finished video, at full quality, shared between GitHub's machines.

  python -m pipeline.render --list              what waits, cut in pieces for up to 20 machines
  python -m pipeline.render --draw ID I N DIR   draws piece I of N, without sound, and locks it (artifacts of a public repository can be read by anyone)
  python -m pipeline.render --finish ID DIR     joins the pieces, adds the sound, checks, and puts the clip in the queue
  python -m pipeline.render ID                  the same on one machine
"""
import hashlib
import json
import math
import os
import re
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

from .check import problems
from .ctx import AUDIO, Ctx, clean, need, run_main

MACHINES, SHORTEST = 20, 8  # pieces at the same time, seconds in the smallest piece
ROOT = Path(__file__).parent.parent


def node(*args):
    r = subprocess.run(["node", *map(str, args)], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError("render: " + (r.stderr or r.stdout).split("Error: ", 1)[-1][:400])
    return r.stdout


def lock(src, dest, back=False):
    need("GOOGLE_CLIENT_SECRET")
    r = subprocess.run(["openssl", "enc", "-aes-256-cbc", "-pbkdf2", *(["-d"] if back else []), "-in", str(src), "-out", str(dest), "-pass", "env:GOOGLE_CLIENT_SECRET"], capture_output=True)
    if r.returncode:
        raise RuntimeError("a piece could not be " + ("opened" if back else "locked"))


def files(c, clip, w, media=True):
    """Puts the edit project and what it needs in the folder w."""
    src, project = c.notion.get(clip["Source"]), json.loads(c.drive.read_text(clip["Project"]))
    path, edit = os.path.join(w, "media" + (".mp4" if src["Has picture"] else ".m4a")), os.path.join(w, "edit.json")
    if media:
        c.drive.download(src["Media"], path)
    c.drive.download(src["Words"], os.path.join(w, "words.json"))
    # the text of the post was checked before delivery and is not drawn: its {{2:153}} is already the exact ayah here, which the render would take for one typed by hand
    hum = {} if c.config().get("hum", True) else {"hum": False}
    Path(edit).write_text(json.dumps({**project, "caption": "", **hum, "media": path, "words": os.path.join(w, "words.json")}))
    return edit


def waiting(c):
    """The clips that wait, cut in pieces: a long clip gets more machines than a short one."""
    clips, places = [], set()
    for r in c.notion.query("Clips", Status="To render")[:200]:  # GitHub runs 256 machines at most from one list
        c.notion.update("Clips", r["id"], {"Status": "Rendering"})
        try:
            with tempfile.TemporaryDirectory() as w:
                clips.append((r["id"], json.loads(node(ROOT / "studio/render.mjs", files(c, r, w, media=False), w, "--plan"))))
                places |= set(clips[-1][1]["places"])
        except Exception as e:  # noqa: BLE001
            failed(c, r, e)
    size, pieces = max(SHORTEST, sum(p["seconds"] for _, p in clips) / MACHINES), []
    for i, p in clips:
        n = min(math.ceil(p["seconds"] / size), max(1, 250 // len(clips)))
        for k in range(n):
            a, b = p["seconds"] * k / n, p["seconds"] * (k + 1) / n
            pieces.append({"id": i, "i": k, "n": n, "media": any(x < b and y > a for x, y in p["footage"])})
    todo = json.loads(node(ROOT / "studio/places.mjs", "missing", *([] if os.environ.get("FILM") == "true" else [",".join(sorted(places))]))) if places or os.environ.get("FILM") == "true" else []
    return {"ids": [i for i, _ in clips], "pieces": pieces, "places": todo}


def failed(c, clip, e):
    c.notion.update("Clips", clip["id"], {"Status": "Failed", "Error": clean(e)[:500]})
    c.alert("A montage failed", f"{clip['Name']}: {e}", "error")


def draw(c, clip, i, n, dest, media):
    with tempfile.TemporaryDirectory() as w:
        out = os.path.join(w, "out")
        node(ROOT / "studio/render.mjs", files(c, clip, w, media), out, "--piece", f"{i}/{n}")
        with tarfile.open(os.path.join(w, "p.tar"), "w") as t:
            for f in os.listdir(out):
                t.add(os.path.join(out, f), f)
        os.makedirs(dest, exist_ok=True)
        lock(os.path.join(w, "p.tar"), os.path.join(dest, f"{i}-{n}.bin"))


def nasheeds(c):
    """The owner's nasheeds: the Drive folder dawaa-clips/hums and the one given in Settings. A folder that does not open never stops a clip."""
    link = re.search(r"/folders/([\w-]{15,})|^([\w-]{15,})$", c.config().get("nasheeds", "").strip())
    found = c.drive.children(c.dir("hums"))
    try:
        found = found + (c.drive.children(link[1] or link[2]) if link else [])
    except Exception as e:  # noqa: BLE001
        print(f"the nasheed folder did not open ({type(e).__name__}), only the hums folder is used")
        c.alert("The nasheed folder does not open", "Only the nasheeds already in dawaa-clips/hums are used. In Drive, share the folder with “Anyone with the link”, or correct the link in Settings.", "warn")
    return sorted((f for f in found if f["name"].lower().endswith(AUDIO)), key=lambda f: f["name"])


def finish(c, clip, w, pieces=None):
    edit, out = files(c, clip, w), os.path.join(w, "out")
    own = nasheeds(c)
    if own:  # one per clip, always the same for the same clip; studio/sound.mjs muffles it
        f = own[int(hashlib.sha256(clip["id"].encode()).hexdigest(), 16) % len(own)]
        path = os.path.join(w, "hum" + os.path.splitext(f["name"])[1].lower())
        c.drive.download(f["id"], path)
        Path(edit).write_text(json.dumps({**json.loads(Path(edit).read_text()), "hum_file": path, "hum_muffled": bool(re.search(r"muffled|مكتوم", f["name"], re.I))}))
    if pieces:
        found = sorted(Path(pieces).rglob("*.bin")) if os.path.isdir(pieces) else []
        n = int(found[0].stem.split("-")[1]) if found else 0
        if not n or len(found) != n:
            raise RuntimeError("a machine stopped while drawing. Start this clip again.")
        os.makedirs(out)
        for f in found:
            lock(f, os.path.join(w, "p.tar"), back=True)
            with tarfile.open(os.path.join(w, "p.tar")) as t:
                t.extractall(out, filter="data")
        node(ROOT / "studio/render.mjs", edit, out, "--join", n)
    else:
        node(ROOT / "studio/render.mjs", edit, out)
    video = os.path.join(out, "video.mp4")
    bad, m = problems(video)
    if bad:
        raise RuntimeError(" ; ".join(bad))
    folder = c.dir(f"clips/{clip['id']}")
    ids = c.drive.upload(video, folder, mime="video/mp4"), c.drive.upload(os.path.join(out, "cover.jpg"), folder, mime="image/jpeg")
    ask = c.config()["approve"]
    c.notion.update("Clips", clip["id"], {"Status": "To approve" if ask else "Queued", "Video": ids[0], "Cover": ids[1], "Length": m["seconds"], "Error": "", "Tries": 0})
    c.alert("A clip waits for your yes" if ask else "Clip ready", clip["Name"], "ok")


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 1
    c, cmd = Ctx(), sys.argv[1]
    if cmd == "--list":
        text = "\n".join(f"{k}={json.dumps(v)}" for k, v in waiting(c).items())
        if os.environ.get("GITHUB_OUTPUT"):
            with open(os.environ["GITHUB_OUTPUT"], "a") as f:
                f.write(text + "\n")
        else:
            print(text)
        return 0
    args = sys.argv[2:] if cmd.startswith("--") else [cmd]
    clip = c.notion.get(args[0])
    if clip["Status"] not in ("To render", "Rendering"):
        print("this clip does not wait for a render any more")
        return 0
    try:
        if cmd == "--draw":
            draw(c, clip, int(args[1]), int(args[2]), args[3], os.environ.get("MEDIA") != "false")
        else:
            with tempfile.TemporaryDirectory() as w:
                finish(c, clip, w, args[1] if cmd == "--finish" else None)
    except Exception as e:  # noqa: BLE001
        failed(c, clip, e)
        print(f"render: failed ({type(e).__name__}), the reason is in the web app")
        return 1
    print("render: ready")
    return 0


if __name__ == "__main__":
    run_main("render", main)
