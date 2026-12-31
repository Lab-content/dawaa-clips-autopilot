"""New source -> file in Drive + every word with its time. The original sound is never changed here.

  python -m pipeline.prepare               every source that waits
  python -m pipeline.prepare --sites       which sites accept a download from this machine (fixed public examples)
  python -m pipeline.prepare --nasheeds    the links given to this run -> sound only, in the Drive folder hums
"""
import argparse
import base64
import difflib
import glob
import json
import os
import re
import subprocess
import tempfile
import time
import unicodedata
from datetime import datetime
from pathlib import Path

import requests

from .check import probe, sh
from .ctx import AUDIO, Ctx, clean, run_main
from .notion import at

MAX_HOURS = 4
SITES = {"YouTube, 10 minutes": "https://www.youtube.com/watch?v=aqz-KE-bpKQ", "YouTube, 1 hour": "https://www.youtube.com/watch?v=kqtD5dpn9C8", "TikTok": "https://www.tiktok.com/@scout2015/video/6718335390845095173",
         "Direct file": "https://download.samplelib.com/mp4/sample-5s.mp4"}


class Refused(RuntimeError):
    """Nothing to gain from trying again: the owner has to do something."""


class Later(RuntimeError):
    """The site asks to slow down. The link is good: it waits and is tried again by itself."""


WAIT, PATIENCE = 45 * 60, 24 * 3600  # the same 45 minutes as in web/lib/plan.ts
SLOW = re.compile(r"content isn.t available|try again later|too many requests|\b429\b|rate.?limit|failed to extract any player response", re.I)


def age(iso):
    return time.time() - datetime.fromisoformat(iso.replace("Z", "+00:00")).timestamp()


def cookies(raw):
    """The file of cookies as pasted: whole or in base64, with or without its first line. Only the lines YouTube needs are kept."""
    text = raw if "\t" in raw else base64.b64decode(raw).decode()
    lines = [x.strip("\r\n ") for x in text.splitlines()]
    return "# Netscape HTTP Cookie File\n" + "\n".join(x for x in lines if x.count("\t") >= 6 and re.match(r"(#HttpOnly_)?\.?([\w-]+\.)*(youtube|google)\.com\t", x)) + "\n"


def settings(folder):
    """What yt-dlp needs here: the cookies if there are any, and a JavaScript engine for YouTube."""
    o = {"quiet": True, "no_warnings": True, "noplaylist": True, "retries": 3, "sleep_interval_requests": 1, "socket_timeout": 30, "outtmpl": os.path.join(folder, "in.%(ext)s"), "merge_output_format": "mp4",
         "logger": Quiet()}
    if os.environ.get("YT_COOKIES"):
        o["cookiefile"] = os.path.join(folder, "cookies.txt")
        raw = os.environ["YT_COOKIES"]
        with open(o["cookiefile"], "w") as f:
            f.write(cookies(raw))
    try:
        import deno
        o["js_runtimes"] = {"deno": {"path": deno.find_deno_bin()}}  # YouTube asks for a JavaScript engine
    except Exception:  # noqa: BLE001, S110
        pass
    return o


def download(url, folder, only_info=False, sound=False):
    """-> (path, details). Any public page yt-dlp knows (YouTube, Instagram, TikTok, Facebook...) or a direct file."""
    import yt_dlp
    if not re.match(r"https?://", url or ""):
        raise Refused("this is not a web address")
    o = settings(folder)
    try:
        with yt_dlp.YoutubeDL(o) as y:
            d = y.extract_info(url, download=False)
        if d.get("entries") is not None:
            d = next((e for e in d["entries"] if e), None)
            if not d:
                raise Refused("there is no video at this address")
        if (d.get("duration") or 0) > MAX_HOURS * 3600:
            raise Refused(f"longer than {MAX_HOURS} hours")
        if only_info:
            return None, d
        h = 1080 if (d.get("duration") or 0) <= 1200 else 720  # a long source stays light
        o["format"] = f"bv*[height<=?{h}][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=?{h}]+ba/b[height<=?{h}]/b/ba"
        if sound:
            o["format"] = "ba[ext=m4a]/ba/b"
        page, tube = d.get("webpage_url") or url, "youtube" in (d.get("extractor") or "").lower()
        # asked again from the start: YouTube refuses the file (400) when the first answer is used twice. Then in other ways, it changes often.
        for k, client in enumerate([None, "web_embedded", "tv", "mweb"] if tube else [None]):
            try:
                with yt_dlp.YoutubeDL(o | ({"extractor_args": {"youtube": {"player_client": [client]}}} if client else {})) as y:
                    y.extract_info(page)
                break
            except yt_dlp.utils.DownloadError as e:
                for f in glob.glob(os.path.join(folder, "in.*")):
                    os.remove(f)
                if not tube or k == 3 or SLOW.search(str(e)):
                    raise
    except yt_dlp.utils.DownloadError as e:
        t = re.sub(r"\x1b\[[\d;]*m", "", str(e))
        if SLOW.search(t):
            raise Later("the site asks to wait") from None
        if re.search(r"not a bot|sign in|log ?in|cookies|403|blocked|private|unavailable|removed|empty media", t, re.I):
            raise Refused("the site refused the download. Save the video on your device and use Upload" + (", or renew YT_COOKIES: they no longer work" if os.environ.get("YT_COOKIES") and "youtu" in url else "") + ". Detail: " + clean(t)[:200]) from None
        raise RuntimeError(t[:300]) from None
    got = [f for f in glob.glob(os.path.join(folder, "in.*")) if not f.endswith((".part", ".ytdl"))]
    if not got:
        raise RuntimeError("the download gave no file")
    return max(got, key=os.path.getsize), d


class Quiet:
    def debug(self, *_): pass
    info = warning = error = debug


def normalize(path, folder):
    """One simple format for the editor. Sound is copied as it is when it already is AAC. -> (path, seconds, has picture)"""
    p = probe(path)
    a = next((s for s in p["streams"] if s["codec_type"] == "audio"), None)
    v = next((s for s in p["streams"] if s["codec_type"] == "video" and not s.get("disposition", {}).get("attached_pic")), None)
    if not a:
        raise Refused("there is no sound in this file")
    out = os.path.join(folder, "media.mp4" if v else "media.m4a")
    cmd = ["ffmpeg", "-nostdin", "-y", "-v", "error", "-i", path, "-map", f"0:{a['index']}"] + (["-c:a", "copy"] if a["codec_name"] == "aac" else ["-c:a", "aac", "-b:a", "256k"])
    if v:
        cmd += ["-map", f"0:{v['index']}"] + (["-c:v", "copy"] if v["codec_name"] == "h264" and v.get("pix_fmt") == "yuv420p" else
                                              ["-vf", "scale='min(1920,iw)':-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p"])
    sh([*cmd, "-movflags", "+faststart", out])
    return out, float(probe(out)["format"]["duration"]), bool(v)


def words_of(path, seconds, folder):
    """-> (language, [[start, end, word], ...], doubts). Groq if its key is there (an hour in about a minute), else Whisper on this machine."""
    if os.environ.get("GROQ_API_KEY"):
        try:
            return groq(path, seconds, folder)
        except Exception as e:  # noqa: BLE001
            print(f"groq did not work ({type(e).__name__}), transcribing here")
    from faster_whisper import WhisperModel
    import numpy as np
    # the sound is opened by ffmpeg, not by PyAV: a new version of PyAV broke faster-whisper
    raw = os.path.join(folder, "a.f32")
    sh(["ffmpeg", "-nostdin", "-y", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", raw])
    wav = np.fromfile(raw, dtype=np.float32)
    model = os.environ.get("WHISPER_MODEL") or ("large-v3" if seconds <= 1200 else "large-v3-turbo")  # the best one, or the fast one for a long source
    segs, info = WhisperModel(model, device="cpu", compute_type="int8").transcribe(wav, word_timestamps=True, vad_filter=True, beam_size=5)
    got = [w for s in segs for w in s.words if w.word.strip()]
    return info.language, [[round(w.start, 2), round(w.end, 2), w.word.strip()] for w in got], [[round(w.start, 2), w.word.strip(), ""] for w in got if w.probability < .45]


def letters(w):
    """The word without what two transcriptions may write differently."""
    w = re.sub(r"[\u064b-\u065f\u0670\u0640]", "", w.lower())
    return re.sub(r"[^\w]", "", w.translate(str.maketrans("أإآٱىة", "ااااية".replace("ة", "ه"))))


def differ(words, other):
    """Where two transcriptions of the same sound do not agree: [[start, heard, or], ...]. The editor settles each one."""
    a, b, out = [letters(w[2]) for w in words], [letters(w[2]) for w in other], []
    for tag, i, j, k, m in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tag != "equal" and "".join(a[i:j]) != "".join(b[k:m]):
            at_ = words[min(i, len(words) - 1)][0] if words else other[k][0]
            out.append([at_, " ".join(w[2] for w in words[i:j]) or "(nothing)", " ".join(w[2] for w in other[k:m]) or "(nothing)"])
    return out


def groq(path, seconds, folder):
    lang, words = groq_words(path, seconds, folder, "whisper-large-v3")
    try:  # a second opinion: a misheard word is often heard differently by the other model
        return lang, words, differ(words, groq_words(path, seconds, folder, "whisper-large-v3-turbo")[1])
    except Exception as e:  # noqa: BLE001
        print(f"no second transcription ({type(e).__name__})")
        return lang, words, []


def groq_words(path, seconds, folder, model, step=1200):
    lang, words = "", []
    for k in range(int(seconds // step) + 1):
        f = os.path.join(folder, f"g{k}.mp3")
        sh(["ffmpeg", "-nostdin", "-y", "-v", "error", "-ss", str(k * step), "-t", str(step), "-i", path, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "64k", f])
        if os.path.getsize(f) < 2000:
            continue
        with open(f, "rb") as h:
            r = requests.post(at("https://api.groq.com/openai/v1/audio/transcriptions"), headers={"Authorization": f"Bearer {os.environ['GROQ_API_KEY'].strip()}"}, timeout=600, files={"file": h},
                              data={"model": model, "response_format": "verbose_json", "timestamp_granularities[]": "word"})
        r.raise_for_status()
        j = r.json()
        lang = lang or j.get("language", "")
        words += [[round(w["start"] + k * step, 2), round(w["end"] + k * step, 2), w["word"].strip()] for w in j.get("words", []) if w["word"].strip()]
    return lang, words


def readable(words, gap=.7, most=14):
    """[00:12] lines for a person, cut where the voice pauses."""
    out, line = [], []
    for i, w in enumerate(words):
        line.append(w)
        if i + 1 == len(words) or words[i + 1][0] - w[1] > gap or (len(line) >= most and re.search(r"[.!?؟،,…]$", w[2])) or len(line) >= most * 2:
            m, s = divmod(int(line[0][0]), 60)
            out.append(f"[{m:02d}:{s:02d}] " + " ".join(x[2] for x in line))
            line = []
    groups = [out[i:i + 12] for i in range(0, len(out), 12)]
    return "\n\n".join("\n".join(g) for g in groups)


def one(c, r):
    with tempfile.TemporaryDirectory() as w:
        if r["File"]:
            path, d = c.drive.download(r["File"], os.path.join(w, "in")), {}
        else:
            path, d = download(r["Link"], w)
        media, seconds, picture = normalize(path, w)
        lang, words, doubts = words_of(media, seconds, w)
        if not words and seconds > 900:
            raise Refused("no speech was found in this file")
        folder = c.dir(f"sources/{r['id']}")
        with open(os.path.join(w, "words.json"), "w", encoding="utf8") as f:
            json.dump({"language": lang, "seconds": round(seconds, 2), "words": words, "doubts": doubts}, f, ensure_ascii=False)
        ids = [c.drive.upload(media, folder, mime="video/mp4" if picture else "audio/mp4"), c.drive.upload(os.path.join(w, "words.json"), folder, mime="application/json")]
        c.notion.write_body(r["id"], "Transcript", readable(words) or "No speech.")
        name = r["Name"] if r["Name"] and r["Name"] != r["Link"] else (d.get("title") or d.get("description") or r["Link"] or "Source")[:120]
        c.notion.update("Sources", r["id"], {"Name": name, "Status": "Ready", "Media": ids[0], "Words": ids[1], "Has picture": picture, "Length": round(seconds), "Language": lang, "Error": "",
                                             "Creator": r["Creator"] or d.get("uploader_id") or d.get("channel") or d.get("uploader") or ""})


def loud(path, above):
    cut = ",".join([f"highpass=f={above}:p=2"] * 2 + ["volumedetect"]) if above else "volumedetect"
    r = subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-i", path, "-vn", "-af", cut, "-f", "null", "-"], capture_output=True, text=True)
    return float(re.search(r"mean_volume: (-?[\d.]+)", r.stderr)[1])


def nasheeds(links):
    """Links of nasheeds, or of a shared Drive folder of them -> sound files in dawaa-clips/hums. Only numbers are printed."""
    c, got, left = Ctx(), 0, 0
    there = {re.sub(r"\.\w+$", "", f["name"]) for f in c.drive.children(c.dir("hums"))}
    for k, link in enumerate(links):
        with tempfile.TemporaryDirectory() as w:
            try:
                shared = re.search(r"drive\.google\.com/.*folders/([\w-]{15,})", link)
                if shared:
                    for i, f in enumerate(c.drive.children(shared[1])):
                        if f["name"].lower().endswith(AUDIO) and re.sub(r"\.\w+$", "", f["name"]) not in there:
                            path = os.path.join(w, f"{i}{os.path.splitext(f['name'])[1].lower()}")
                            c.drive.download(f["id"], path)
                            c.drive.upload(path, c.dir("hums"), f["name"], "audio/mpeg")
                            got += 1
                    continue
                if k:
                    time.sleep(10)
                path, d = download(link, w, sound=True)
                name = " ".join("".join(x if unicodedata.category(x)[0] in "LMN" or x in "()-" else " " for x in unicodedata.normalize("NFKC", d.get("title") or f"nasheed {k + 1}")).split())[:90]
                out = os.path.join(w, "nasheed.m4a")
                sh(["ffmpeg", "-nostdin", "-y", "-v", "error", "-i", path, "-vn", "-map_metadata", "-1", *(["-c:a", "copy"] if path.endswith(".m4a") else ["-c:a", "aac", "-b:a", "192k"]), out])
                c.drive.upload(out, c.dir("hums"), name + ".m4a", "audio/mp4")
                got += 1
            except Exception as e:  # noqa: BLE001
                left += 1
                print(f"nasheed {k + 1}: no ({type(e).__name__})")
                if isinstance(e, Later):
                    print("the site asks to wait: start this again in an hour")
                    break
    for k, f in enumerate(x for x in c.drive.children(c.dir("hums")) if re.search("muffled", x["name"], re.I)):  # how closed a ready-made muffled one is, to compare with studio/muffle.mjs
        with tempfile.TemporaryDirectory() as w:
            path = c.drive.download(f["id"], os.path.join(w, "x")) or os.path.join(w, "x")
            print(f"muffled {k + 1}, dB above 0, 250, 500, 1000, 2000, 4000 Hz:", *(loud(path, h) for h in (0, 250, 500, 1000, 2000, 4000)))
    print(f"nasheeds: {got} added, {left} not, {len(c.drive.children(c.dir('hums')))} in the folder")
    return 1 if left else 0


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--sites", action="store_true")
    a.add_argument("--nasheeds", action="store_true")
    a = a.parse_args()
    if a.nasheeds:  # read from the event, never from the command line: this repository is public
        return nasheeds(json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text())["inputs"]["nasheeds"].split())
    if a.sites:
        if os.environ.get("GROQ_API_KEY"):
            try:
                r = requests.get(at("https://api.groq.com/openai/v1/models"), headers={"Authorization": f"Bearer {os.environ['GROQ_API_KEY'].strip()}"}, timeout=30)
                have = {m["id"] for m in r.json().get("data", [])} if r.ok else set()
                print("Groq key:", "ok" if {"whisper-large-v3", "whisper-large-v3-turbo"} <= have else f"no, answer {r.status_code}")
            except Exception as e:  # noqa: BLE001
                print(f"Groq key: no ({type(e).__name__})")
        else:
            print("Groq key: not there")
        for name, url in SITES.items():
            t = time.time()
            with tempfile.TemporaryDirectory() as w:
                try:
                    f, d = download(url, w)
                    print(f"{name}: ok, {(d.get('duration') or 0) / 60:.0f} min, {os.path.getsize(f) / 1e6:.1f} MB in {time.time() - t:.0f} s")
                except Exception as e:  # noqa: BLE001
                    print(f"{name}: no, {clean(e)[:300]}")
        return 0
    c, n = Ctx(), {"ready": 0, "failed": 0, "waiting": 0}
    # only one of these runs exists at a time, so a source still "Preparing" was left by a run that died
    todo = [r for r in c.notion.query("Sources") if r["Status"] in ("", "New", "Preparing") and (r["Link"] or r["File"])]
    todo = [r for r in todo if not (r["Error"].startswith("Waiting") and age(r["edited"]) < WAIT)]
    slow = asked = False
    for r in sorted(todo, key=lambda r: r["created"]):
        tube = bool(re.search(r"youtu\.?be", r["Link"] or ""))
        if tube and slow:  # it asked to wait: not one more question in this run
            continue
        if tube and asked:
            time.sleep(10)
        asked = asked or tube
        tries = (r["Tries"] or 0) + 1
        try:
            if tries > 3:
                raise Refused(r["Error"] or "it stopped three times without an answer")
            c.notion.update("Sources", r["id"], {"Status": "Preparing", "Tries": tries, "Error": ""})
            one(c, r)
            n["ready"] += 1
        except Later as e:
            slow = slow or tube
            if age(r["created"]) < PATIENCE:
                c.notion.update("Sources", r["id"], {"Status": "New", "Tries": tries - 1, "Error": "Waiting: the site asks to slow down. Tried again by itself in about 45 minutes."})
                n["waiting"] += 1
                continue
            c.notion.update("Sources", r["id"], {"Status": "Failed", "Error": "The site still refuses after a day. Save the video on your device and use Upload."})
            n["failed"] += 1
            c.alert("A link could not be used", f"{r['Name'] or r['Link']}: {e}, for a day already. Save the video on your device and use Upload.", "error", r["Link"])
        except Exception as e:  # noqa: BLE001  one bad link must not stop the others
            last = isinstance(e, Refused) or tries >= 3
            c.notion.update("Sources", r["id"], {"Status": "Failed" if last else "New", "Error": clean(e)[:500]})
            if last:
                n["failed"] += 1
                c.alert("A link could not be used", f"{r['Name'] or r['Link']}: {e}", "error", r["Link"])
    print(f"prepare: {n['ready']} ready, {n['failed']} failed, {n['waiting']} waiting, {len(todo) - n['ready'] - n['failed'] - n['waiting']} to try again")
    return 0


if __name__ == "__main__":
    run_main("prepare", main)
