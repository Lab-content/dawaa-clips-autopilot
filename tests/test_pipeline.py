import os
import sys
import tempfile
import unittest
from unittest import mock
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))
from pipeline.ctx import clean  # noqa: E402
from pipeline.notion import Notion, to_prop  # noqa: E402
from pipeline.buffer import Buffer, BufferError  # noqa: E402
from pipeline.post import caption, norm, tags  # noqa: E402
from pipeline.prepare import Refused, cookies, differ, download, readable  # noqa: E402

CFG = {"credit": True, "hashtags": "#one, two"}


class Tests(unittest.TestCase):
    def test_site_asks_to_wait(self):
        from datetime import datetime, timedelta, timezone
        from types import SimpleNamespace as N
        from unittest import mock
        from pipeline import prepare as p
        def ago(m):
            return (datetime.now(timezone.utc) - timedelta(minutes=m)).isoformat().replace("+00:00", "Z")
        def row(i, link, made=5, error="", edited=5):
            return {"id": i, "Status": "New", "Link": link, "File": "", "Tries": 0, "Error": error, "Name": "", "created": ago(made), "edited": ago(edited)}
        y, seen, saved, told = "https://youtu.be/", [], {}, []
        rows = [row("a", y + "a", 9), row("b", y + "b", 8), row("c", "https://tiktok.com/c", 7), row("d", y + "d", 6, "Waiting: x", 10), row("old", y + "o", 1600, "Waiting: x", 60)]
        c = N(notion=N(query=lambda b: rows, update=lambda b, i, v: saved.setdefault(i, []).append(v)), alert=lambda *a: told.append(a))
        def one(_, r):
            seen.append(r["id"])
            if "youtu" in r["Link"]:
                raise p.Later("wait")
        with mock.patch.multiple(p, Ctx=lambda: c, one=one), mock.patch("sys.argv", ["x"]):
            p.main()
            self.assertEqual(seen, ["old", "c"])  # after the first refusal YouTube is left alone; the others go on
            self.assertEqual((saved["old"][-1]["Status"], len(told)), ("Failed", 1))
            rows.pop()
            seen.clear()
            p.main()
        self.assertEqual(seen, ["a", "c"])
        self.assertEqual((saved["a"][-1]["Status"], saved["a"][-1]["Tries"], "b" in saved, "d" in saved), ("New", 0, False, False))
        for t in ("Video unavailable. This content isn\u2019t available.", "HTTP Error 429: Too Many Requests"):
            self.assertTrue(p.SLOW.search(t))
        for t in ("Private video. Sign in", "Video unavailable. This video has been removed", "Sign in to confirm you\u2019re not a bot", "HTTP Error 404"):
            self.assertFalse(p.SLOW.search(t))

    def test_cookies(self):
        good = "#HttpOnly_.youtube.com\tTRUE\t/\tTRUE\t1\tSID\tx"
        self.assertEqual(cookies("# something\r\n" + good + "\r\n.bank.com\tTRUE\t/\tTRUE\t1\tA\tb\r\n"), "# Netscape HTTP Cookie File\n" + good + "\n")

    def test_nasheed_folder(self):
        from types import SimpleNamespace as N
        from pipeline.render import nasheeds
        asked, told = [], []
        def ctx(link, fail=False):
            def children(i):
                asked.append(i)
                if fail and i != "own-hums":
                    raise RuntimeError("404")
                return [{"id": "2", "name": "b.MP3"}, {"id": "1", "name": "a.mp4"}, {"id": "3", "name": "list.txt"}]
            return N(config=lambda: {"nasheeds": link}, dir=lambda p: "own-" + p, drive=N(children=children), alert=lambda *a: told.append(a))
        self.assertEqual([f["id"] for f in nasheeds(ctx("https://drive.google.com/drive/folders/1abcDEF_ghi-jklmnop?usp=sharing"))], ["1", "1", "2", "2"])
        nasheeds(ctx(""))
        self.assertEqual(asked, ["own-hums", "1abcDEF_ghi-jklmnop", "own-hums"])
        self.assertEqual((len(nasheeds(ctx("https://drive.google.com/drive/folders/1abcDEF_ghi-jklmnop", True))), len(told)), (2, 1))

    def test_doubts(self):
        def w(t): return [[i, i + .5, x] for i, x in enumerate(t.split())]
        self.assertEqual(differ(w("قال إن الله معنا."), w("قَالَ ان الله معنا")), [])  # spelling only
        self.assertEqual(differ(w("دخل على المسجد الآن"), w("دخل على المجلس الان")), [[2, "المسجد", "المجلس"]])
        self.assertEqual(differ([], []), [])
        self.assertEqual(differ(w("one two"), w("one two three")), [[1, "(nothing)", "three"]])

    def test_caption(self):
        clip = {"Caption": " Hello ", "Hashtags": "#three #ONE four five six"}
        self.assertEqual(caption(clip, CFG, {"Creator": "@someone"}), "Hello\n\n🎙 @someone\n\n#one #two #three #four #five")
        self.assertEqual(caption({"Caption": "By Someone", "Hashtags": ""}, {"credit": True, "hashtags": ""}, {"Creator": "@someone"}), "By Someone")
        self.assertEqual(tags("#صبر، #الصبر"), ["#صبر", "#الصبر"])
        self.assertEqual(norm("A b\n#x"), norm("ab #y"))

    def test_page_address(self):
        for a in ("https://www.notion.so/me/My-deed-page-0123456789abcdef0123456789abcdef?pvs=4", "01234567-89ab-cdef-0123-456789abcdef"):
            self.assertEqual(Notion("t", a).page, "0123456789abcdef0123456789abcdef")

    def test_long_text_is_split(self):
        self.assertEqual([len(x["text"]["content"]) for x in to_prop("rich_text", "x" * 4000)["rich_text"]], [1900, 1900, 200])

    def test_no_secret_in_messages(self):
        os.environ["META_PAGE_TOKEN"] = "abcdefghij"
        self.assertNotIn("abcdefghij", clean("error abcdefghij"))
        self.assertNotIn("zzz", clean("get access_token=zzz"))

    def test_readable(self):
        self.assertEqual(readable([[61, 61.4, "a"], [61.5, 62, "b."], [65, 66, "c"]]), "[01:01] a b.\n[01:05] c")

    def test_only_web_addresses(self):
        for bad in ("file:///etc/passwd", "", "ytsearch:x"):
            with self.assertRaises(Refused):
                download(bad, "/tmp")


class Places(unittest.TestCase):
    def setUp(self):
        os.environ["BUFFER_KEY"], os.environ["MOCK"] = "bufferkey1", "http://127.0.0.1:9"

    def tearDown(self):
        del os.environ["BUFFER_KEY"], os.environ["MOCK"]

    def test_a_large_video_goes_in_pieces(self):
        got = []

        def patch(url, data, headers, timeout):
            got.append((int(headers["Upload-Offset"]), data))
            done = sum(len(d) for _, d in got) == 10
            return mock.Mock(status_code=200 if done else 204, json=lambda: {"id": "a1", "status": "ready"})
        with tempfile.NamedTemporaryFile() as f, mock.patch("pipeline.buffer.PIECE", 4), mock.patch("pipeline.buffer.requests.patch", patch):
            f.write(b"0123456789")
            f.flush()
            b = Buffer()
            b.begin = lambda *a: "http://x/1"
            self.assertEqual([b.upload(f.name, "o"), b.upload(f.name, "o")], ["a1", "a1"])
        self.assertEqual(got, [(0, b"0123"), (4, b"4567"), (8, b"89")])

    def test_never_a_guess_about_the_account(self):
        b, c = Buffer(), {"id": "1", "service": "tiktok", "isDisconnected": False, "isLocked": False}
        for have in ([], [c, {**c, "id": "2"}], [{**c, "isDisconnected": True}]):
            b._channels = have
            with self.assertRaises(BufferError):
                b.channel("TikTok")
        b._channels = [c]
        self.assertEqual(b.channel("TikTok")["id"], "1")

    def test_titles_and_lengths(self):
        sent = []
        b = Buffer()
        b._channels = [{"id": s, "org": "o", "service": s, "isDisconnected": False, "isLocked": False} for s in ("tiktok", "youtube")]
        b.seen, b.upload, b.ask = (lambda *a: None), (lambda *a: "a1"), lambda q, tries, i: sent.append(i) or {"createPost": {"post": {"id": "p"}}}
        for place, s in (("YouTube", 60), ("YouTube", 400), ("TikTok", 60)):
            b.send(place, "v", "<" + "ب" * 150, "🎙" * 1500 + "<x>", s)
        self.assertEqual([x["metadata"]["youtube"]["type"] for x in sent[:2]], ["short", "regularVideo"])
        self.assertEqual(sent[0]["metadata"]["youtube"]["title"], "ب" * 100)
        self.assertNotIn("<", sent[0]["text"])
        self.assertEqual(sent[2]["text"], "🎙" * 1100)
        self.assertNotIn("metadata", sent[2])


if __name__ == "__main__":
    unittest.main()
