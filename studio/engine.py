#!/usr/bin/env python3
"""The editor's line to the web app. No Notion or Drive key is needed here, only the editor key (ENGINE_KEY, or added to the requests by the environment).

  engine.py next                   takes the next job -> folder with the source, the words and job.json
  engine.py add <link> [<link>…]   puts links the owner sent in Notion. Options: --whole or --best, --length 45-90 (seconds),
                                   --clips 3, --no-footage, --notes "…"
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
        (d / "previous.json").write_text(json.dumps(j.pop("previous"), ensure_ascii=False, indent=1))
    (d / "job.json").write_text(json.dumps({**j, "media": media}, ensure_ascii=False, indent=1))
    (d / "transcript.txt").write_text(readable(json.loads((d / "words.json").read_text())["words"]))
    v = subprocess.run(["node", str(Path(__file__).parent / "quran.mjs"), "find", str(d / "words.json")], capture_output=True, text=True)
    (d / "ayat.txt").write_text(v.stdout or v.stderr)
    print(d)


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


def deliver(d):
    job, clips = json.loads((d / "job.json").read_text()), []
    for f in sorted(glob.glob(str(d / "clip-*.json"))):
        c = json.loads(Path(f).read_text())
        if not c.get("look"):
            sys.exit(f"engine: {os.path.basename(f)} has no look: cinema, speaker, clean, story or letters (style/STYLE.md)")
        for k in ("name", "caption"):
            if not str(c.get(k, "")).strip():
                sys.exit(f"engine: {os.path.basename(f)} has no {k}")
        look(f, c, job)
        c["caption"] = exact(c["caption"])
        clips.append({k: v for k, v in c.items() if k not in ("media", "words")})
    if not clips:
        sys.exit("engine: no clip-*.json in this folder")
    print(f"delivered: {call('deliver', claim=job['claim'], job=job['id'], kind=job['kind'], clips=clips)['clips']} clip(s), GitHub renders them")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["next"]:
        take()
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
