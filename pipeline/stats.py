"""Numbers of the published clips, once a day, and a look at the Meta token. One metric Meta refuses never hides the others."""
import datetime as dt

from .ctx import Ctx, now, parse, run_main
from .meta import Meta, MetaError
from .post import Poster, check

METRICS = {"Views": "views", "Reach": "reach", "Likes": "likes", "Shares": "shares", "Saves": "saved"}


def main():
    c, m = Ctx(), Meta()
    n = 0
    for clip in c.notion.query("Clips", Status="Published"):
        if not clip["Instagram id"] or (clip["Published at"] and now() - parse(clip["Published at"]) > dt.timedelta(days=60)):
            continue
        o = {}
        for name, metric in {**METRICS, "_watch": "ig_reels_avg_watch_time"}.items():
            try:
                d = m.get(f"{clip['Instagram id']}/insights", metric=metric)["data"][0]
                v = d["values"][0]["value"] if d.get("values") else d["total_value"]["value"]
            except (MetaError, KeyError, IndexError):
                continue
            if name == "_watch":
                if clip["Length"]:
                    o["Kept %"] = round(v / 10 / clip["Length"])
            else:
                o[name] = v
        if o:
            c.notion.update("Clips", clip["id"], o)
            n += 1
    Poster(c, m).late()
    print(f"stats: {n} clips updated")
    return check(c, m)


if __name__ == "__main__":
    run_main("stats", main)
