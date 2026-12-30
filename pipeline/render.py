"""Edit project (made by the Claude Code session) -> finished video, at full quality, on GitHub's machines.

  python -m pipeline.render --list     ids of the clips that wait, for the workflow
  python -m pipeline.render ID         renders one clip, checks it, and puts it in the queue
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from .check import problems
from .ctx import Ctx, clean, run_main

ROOT = Path(__file__).parent.parent


def one(c, clip, w):
    src = c.notion.get(clip["Source"])
    project = json.loads(c.drive.read_text(clip["Project"]))
    media, edit = os.path.join(w, "media" + (".mp4" if src["Has picture"] else ".m4a")), os.path.join(w, "edit.json")
    c.drive.download(src["Media"], media)
    c.drive.download(src["Words"], os.path.join(w, "words.json"))
    Path(edit).write_text(json.dumps({**project, "media": media, "words": os.path.join(w, "words.json")}))
    r = subprocess.run(["node", str(ROOT / "studio/render.mjs"), edit, os.path.join(w, "out")], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError("render: " + (r.stderr or r.stdout)[-400:])
    video = os.path.join(w, "out", "video.mp4")
    bad, m = problems(video)
    if bad:
        raise RuntimeError(" ; ".join(bad))
    folder = c.dir(f"clips/{clip['id']}")
    ids = c.drive.upload(video, folder, mime="video/mp4"), c.drive.upload(os.path.join(w, "out", "cover.jpg"), folder, mime="image/jpeg")
    ask = c.config()["approve"]
    c.notion.update("Clips", clip["id"], {"Status": "To approve" if ask else "Queued", "Video": ids[0], "Cover": ids[1], "Length": m["seconds"], "Error": "", "Tries": 0})
    c.alert("A clip waits for your yes" if ask else "Clip ready", clip["Name"], "ok")


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 1
    c = Ctx()
    if sys.argv[1] == "--list":
        ids = [r["id"] for r in c.notion.query("Clips", Status="To render")][:200]  # GitHub runs 256 machines at most from one list
        for i in ids:
            c.notion.update("Clips", i, {"Status": "Rendering"})
        line = f"ids={json.dumps(ids)}"
        if os.environ.get("GITHUB_OUTPUT"):
            with open(os.environ["GITHUB_OUTPUT"], "a") as f:
                f.write(line + "\n")
        else:
            print(line)
        return 0
    clip = c.notion.get(sys.argv[1])
    if clip["Status"] not in ("To render", "Rendering"):
        print("this clip does not wait for a render any more")
        return 0
    try:
        with tempfile.TemporaryDirectory() as w:
            one(c, clip, w)
    except Exception as e:  # noqa: BLE001
        c.notion.update("Clips", clip["id"], {"Status": "Failed", "Error": clean(e)[:500]})
        c.alert("A montage failed", f"{clip['Name']}: {e}", "error")
        print(f"render: failed ({type(e).__name__}), the reason is in the web app")
        return 1
    print("render: ready")
    return 0


if __name__ == "__main__":
    run_main("render", main)
