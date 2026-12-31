#!/usr/bin/env python3
"""The editor's line to the web app. No Notion or Drive key is needed here, only the editor key (ENGINE_KEY, or added to the requests by the environment).

  engine.py next                   takes the next job -> folder with the source, the words and job.json
  engine.py add <link> [<link>…]   puts links the owner sent in Notion. Options: --whole or --best, --length 45-90 (seconds),
                                   --clips 3, --no-footage, --notes "…"
  engine.py wait                   waits until a job is ready (an hour at most), after a link was added
  engine.py deliver <folder>       sends clip-*.json: GitHub renders them
  engine.py fail <folder> "why"    gives the job back with a reason
"""
import argparse
import glob
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).parent.parent))
WORK = Path(os.environ.get("CLIPS_WORK", Path.home() / "clips-work"))
APP = os.environ.get("APP_URL") or (Path(__file__).parent / "app-url.txt").read_text().strip()
HEAD = {"Authorization": f"Bearer {os.environ.get('ENGINE_KEY', 'added-by-the-environment')}"}
STEP = 8 * 1024 * 1024


def call(do, **kw):
    r = requests.post(f"{APP}/api/engine", json={"do": do, **kw}, headers=HEAD, timeout=120)
    j = r.json() if "json" in r.headers.get("content-type", "") else {}
    if not r.ok:
        sys.exit(f"engine: {j.get('error') or r.status_code}")
    return j


def fetch(fid, claim, dest):
    """In pieces, so a long source never depends on one long connection."""
    pos, size = 0, None
    with open(dest, "wb") as f:
        while size is None or pos < size:
            for k in range(5):
                try:
                    r = requests.get(f"{APP}/api/engine", params={"file": fid, "claim": claim}, headers={**HEAD, "Range": f"bytes={pos}-{pos + STEP - 1}"}, timeout=120)
                    if r.status_code in (200, 206):
                        break
                except requests.RequestException:
                    pass
                time.sleep(2 ** k)
            else:
                sys.exit("engine: the source could not be downloaded")
            f.write(r.content)
            pos += len(r.content)
            size = int(r.headers["Content-Range"].split("/")[1]) if r.status_code == 206 else pos


def take():
    from pipeline.prepare import readable
    j = call("next").get("job")
    if not j:
        print("nothing to do")
        return
    d = WORK / j["claim"]
    d.mkdir(parents=True)
    media = "media.mp4" if j["has_picture"] else "media.m4a"
    fetch(j.pop("media_file"), j["claim"], d / media)
    fetch(j.pop("words_file"), j["claim"], d / "words.json")
    if j.get("previous"):
        (d / "previous.json").write_text(json.dumps({k: v for k, v in j.pop("previous").items() if k != "checked"}, ensure_ascii=False, indent=1))
    (d / "job.json").write_text(json.dumps({**j, "media": media}, ensure_ascii=False, indent=1))
    (d / "transcript.txt").write_text(readable(json.loads((d / "words.json").read_text())["words"]))
    v = subprocess.run(["node", str(Path(__file__).parent / "quran.mjs"), "find", str(d / "words.json")], capture_output=True, text=True)
    (d / "ayat.txt").write_text(v.stdout or v.stderr)
    doubts = json.loads((d / "words.json").read_text()).get("doubts", [])
    (d / "doubts.txt").write_text("\n".join(f"{t:.2f} s: heard \"{x}\"" + (f", or \"{y}\"" if y else ", not sure") for t, x, y in doubts) or "none")
    print(d)


def wait(minutes=60):
    """Ends as soon as a job is ready, or when nothing is being prepared any more."""
    end = time.time() + minutes * 60
    while True:
        try:
            s = call("status")
        except requests.RequestException:
            s = {"ready": 0, "preparing": 1}
        if s["ready"] or not s["preparing"] or time.time() > end:
            print("ready" if s["ready"] else "still being prepared, the next wake-up takes it" if s["preparing"] else "nothing is ready: the link failed, the app says why")
            return
        time.sleep(float(os.environ.get("WAIT_STEP", 20)))


def length(text):
    """"45-90" is a range; "60" alone leaves 10% on each side."""
    a, _, b = text.partition("-")
    return (int(a), int(b)) if b else (round(int(a) * .9), round(int(a) * 1.1))


def add(args):
    p = argparse.ArgumentParser(prog="engine.py add")
    p.add_argument("links", nargs="+")
    g = p.add_mutually_exclusive_group()
    g.add_argument("--whole", action="store_true")
    g.add_argument("--best", action="store_true")
    p.add_argument("--length", type=length)
    p.add_argument("--clips", type=int)
    p.add_argument("--no-footage", action="store_true")
    p.add_argument("--notes")
    a = p.parse_args(args)
    # a length or a number of clips means parts, whatever Settings says
    mode = "Full audio" if a.whole else "Best parts" if a.best or a.length or a.clips else None
    low, high = a.length or (None, None)
    o = {"links": "\n".join(a.links), "mode": mode, "shortest": low, "longest": high, "clips": a.clips, "picture": "New visuals" if a.no_footage else None, "notes": a.notes}
    print(call("add", **{k: v for k, v in o.items() if v is not None})["note"])


def exact(text):
    """{{2:153}} becomes the ayah from the verified text, with its reference."""
    r = subprocess.run(["node", str(Path(__file__).parent / "quran.mjs"), "expand"], input=text, capture_output=True, text=True)
    if r.returncode:
        sys.exit("engine: " + r.stderr.strip())
    return r.stdout


def look(f, c, job):
    """Refuses here what would only fail later: a wrong length, or an edit that is not a new one."""
    r = subprocess.run(["node", str(Path(__file__).parent / "render.mjs"), str(f), str(Path(f).parent), "--check"], capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"engine: {os.path.basename(f)}: " + (r.stderr.split("Error: ", 1)[-1].split("\n    at ")[0]).strip())
    sec, low, high = json.loads(r.stdout)["seconds"], min(job["shortest"], job["length_seconds"] or 900), job["longest"]
    if job["mode"] == "Best parts" and not low - 1 <= sec <= high + 1:
        sys.exit(f"engine: {os.path.basename(f)} lasts {sec:.1f} s, the owner asked for {job['shortest']} to {high} s")
    if job["mode"] == "Full audio" and c.get("parts"):
        sys.exit(f"engine: {os.path.basename(f)}: the owner wants the whole audio, leave parts out")


CHECKS = {"words": "every line of doubts.txt was settled, names and numbers are right", "meaning": "the part says what the speaker means, nothing is cut away from it",
          "quran": "every recited ayah is in a verse scene and is the right one, or there is none", "sources": "each hadith or ruling was read on a known site, or there is none on screen",
          "picture": "sheet.jpg was opened: readable, nothing cut, one set of captions, decent, fits the words"}


def checked(f, c):
    """Nobody looks after the editor: the clip is posted by itself. So the look must be done, after the last change."""
    name, sheet = os.path.basename(f), Path(f).parent / f"look-{Path(f).stem.split('-')[1]}" / "sheet.jpg"
    if not sheet.exists() or sheet.stat().st_mtime < os.path.getmtime(f):
        sys.exit(f"engine: {name} was changed after it was looked at, or never looked at. Run --stills into look-{Path(f).stem.split('-')[1]} and open sheet.jpg")
    miss = [f'"{k}" ({v})' for k, v in CHECKS.items() if len(str((c.get("checked") or {}).get(k, "")).strip()) < 4]
    if miss:
        sys.exit(f"engine: {name}: say in \"checked\" what you verified for " + "; ".join(miss))


def deliver(d):
    job, clips = json.loads((d / "job.json").read_text()), []
    for f in sorted(glob.glob(str(d / "clip-*.json"))):
        c = json.loads(Path(f).read_text())
        if not c.get("look"):
            sys.exit(f"engine: {os.path.basename(f)} has no look: cinema, speaker, clean, story, letters or warrior (style/STYLE.md)")
        for k in ("name", "caption"):
            if not str(c.get(k, "")).strip():
                sys.exit(f"engine: {os.path.basename(f)} has no {k}")
        look(f, c, job)
        checked(f, c)
        c["caption"] = exact(c["caption"])
        clips.append({k: v for k, v in c.items() if k not in ("media", "words")})
    if not clips:
        sys.exit("engine: no clip-*.json in this folder")
    print(f"delivered: {call('deliver', claim=job['claim'], job=job['id'], kind=job['kind'], clips=clips)['clips']} clip(s), GitHub renders them")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["next"]:
        take()
    elif a == ["wait"]:
        wait()
    elif a[:1] == ["add"]:
        add(a[1:])
    elif a[:1] == ["deliver"] and len(a) == 2:
        deliver(Path(a[1]))
    elif a[:1] == ["fail"] and len(a) == 3:
        job = json.loads((Path(a[1]) / "job.json").read_text())
        call("fail", claim=job["claim"], job=job["id"], kind=job["kind"], why=a[2])
        print("given back")
    else:
        sys.exit(__doc__)
