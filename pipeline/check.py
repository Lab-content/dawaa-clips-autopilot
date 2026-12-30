"""Technical checks of a finished video. The editor runs them before delivering, the publisher runs them again before posting.

  python3 -m pipeline.check video.mp4
"""
import json
import re
import subprocess
import sys


def sh(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(f"{cmd[0]}: {r.stderr[-400:]}")
    return r.stdout + r.stderr


def probe(path):
    return json.loads(sh(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path]))


def problems(path):
    """-> (list of problems, measures)"""
    p = probe(path)
    v, a = (next((s for s in p["streams"] if s["codec_type"] == k), None) for k in ("video", "audio"))
    if not v or not a:
        return ["no picture or no sound"], {}
    num, den = map(int, v["avg_frame_rate"].split("/"))
    fps, dur = num / (den or 1), float(p["format"]["duration"])
    rate = int(p["format"]["size"]) * 8 / dur / 1e6
    out = sh(["ffmpeg", "-hide_banner", "-nostats", "-nostdin", "-i", path, "-vf", "scale=270:-2,blackdetect=d=1:pix_th=0.02", "-af", "ebur128=peak=true", "-f", "null", "-"])
    lufs, peak = float(re.findall(r"\n\s+I:\s+(-?[\d.]+|-inf|nan) LUFS", out)[-1]), float(re.findall(r"Peak:\s+(-?[\d.]+|-inf|nan) dBFS", out)[-1])
    black = re.findall(r"black_start:\s*([\d.]+)", out)
    tests = [
        ((v["width"], v["height"]) == (1080, 1920), f"size {v['width']}x{v['height']} instead of 1080x1920"),
        (abs(fps - 30) < .05, f"{fps:.2f} frames per second instead of 30"),
        (3 <= dur <= 900, f"{dur:.1f} s long: Instagram takes 3 s to 15 min"),
        (rate <= 25, f"{rate:.1f} Mbps, the maximum is 25"),
        (v["codec_name"] == "h264" and v.get("pix_fmt") == "yuv420p", f"picture is {v['codec_name']} {v.get('pix_fmt')} instead of h264 yuv420p"),
        (a["codec_name"] == "aac", f"sound is {a['codec_name']} instead of aac"),
        (abs(float(a.get("duration", dur)) - float(v.get("duration", dur))) < .5, "sound and picture do not have the same length"),
        (not black, f"black picture at {black[0] if black else 0} s"),
        (-16 <= lufs <= -12, f"volume {lufs} LUFS instead of about -14"),
        (peak < 0, f"peak at {peak} dBFS, it must stay under 0"),
    ]
    return [m for ok, m in tests if not ok], {"seconds": round(dur, 2), "mbps": round(rate, 1), "lufs": lufs, "peak": peak}


if __name__ == "__main__":
    bad, m = problems(sys.argv[1])
    print(json.dumps({"ok": not bad, "problems": bad, **m}, indent=1))
    sys.exit(1 if bad else 0)
