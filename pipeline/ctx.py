"""What each GitHub step needs: Notion, Drive, settings, alerts, and errors without secrets in them."""
import datetime as dt
import json
import os
import re
import sys
import traceback

from .drive import Drive
from .notion import SCHEMA, Notion


class Missing(Exception):
    """A secret is not there yet: the step stops quietly, it is not a failure."""


AUDIO = (".mp3", ".wav", ".m4a", ".ogg", ".opus", ".aac", ".flac", ".mp4")


def need(*names):
    gone = [k for k in names if not os.environ.get(k)]
    if gone:
        raise Missing(", ".join(gone))


class Ctx:
    def __init__(self):
        need("NOTION_TOKEN", "NOTION_PAGE", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REFRESH_TOKEN")
        self.notion, self.drive, self._dirs = Notion(os.environ["NOTION_TOKEN"], os.environ["NOTION_PAGE"]), Drive.from_env(), {}

    def config(self):
        rows = [r for r in self.notion.query("System", Kind="Setting") if r["Name"] == "settings"]
        return {**SCHEMA["defaults"], **(json.loads(rows[0]["Text"]) if rows else {})}

    def info(self, name, data):
        rows = [r for r in self.notion.query("System", Kind="Info") if r["Name"] == name]
        o = {"Text": json.dumps(data, ensure_ascii=False)}
        self.notion.update("System", rows[0]["id"], o) if rows else self.notion.create("System", {"Name": name, "Kind": "Info", **o})

    def alert(self, title, text="", level="info", link=""):
        """Shown in the web app, which also sends it to the phone. An alert that is already there is not repeated."""
        text = clean(text)[:1500]
        if not any(r["Name"] == title and r["Text"] == text for r in self.notion.query("System", Kind="Alert")):
            self.notion.create("System", {"Name": title, "Kind": "Alert", "Text": text, "Level": level, "Link": link or None, "Sent": False})

    def dir(self, path):
        """Folder id of dawaa-clips/<path> in Drive, made if missing."""
        if path not in self._dirs:
            up, _, name = f"dawaa-clips/{path}".rstrip("/").rpartition("/")
            parent = self.dir(up[len("dawaa-clips"):].strip("/")) if up else self.drive.root()
            self._dirs[path] = self.drive.folder(name, parent)
        return self._dirs[path]


def now():
    return dt.datetime.now(dt.timezone.utc)


def iso(t):
    return t.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse(s):
    t = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
    return t if t.tzinfo else t.replace(tzinfo=dt.timezone.utc)


def clean(text):
    text = str(text)
    for k, v in os.environ.items():
        if v and len(v) > 7 and re.search(r"TOKEN|SECRET|KEY|PASSWORD|COOKIES|_ID$|_PAGE$", k):
            text = text.replace(v, "***")
    text = re.sub(r"(access_token=|Bearer |OAuth )[\w.\-|%]+", r"\1***", text)
    return re.sub(r"https://[\w-]+\.trycloudflare\.com\S*", "https://***", text)


def mask(value):
    if os.environ.get("GITHUB_ACTIONS"):
        print(f"::add-mask::{value}", flush=True)


def run_main(name, fn):
    try:
        code = fn()
    except Missing as e:
        print(f"{name}: not set up yet, missing {e}. See docs/SETUP.md")
        code = 0
    except Exception as e:  # noqa: BLE001
        where = traceback.extract_tb(e.__traceback__)[-1]
        print(f"{name}: FAILED {type(e).__name__} at {os.path.basename(where.filename)}:{where.lineno} (details in the web app)")
        if not os.environ.get("GITHUB_ACTIONS"):  # the repository is public: its logs never show content
            print(clean(e))
        try:
            Ctx().alert(f"Problem: {name}", str(e), "error")
        except Exception:  # noqa: BLE001, S110
            pass
        code = 1
    sys.exit(code or 0)
