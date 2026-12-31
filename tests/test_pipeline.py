import os
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))
from pipeline.ctx import clean  # noqa: E402
from pipeline.notion import Notion, to_prop  # noqa: E402
from pipeline.post import caption, norm, tags  # noqa: E402
from pipeline.prepare import Refused, cookies, differ, download, readable  # noqa: E402

CFG = {"credit": True, "hashtags": "#one, two"}


class Tests(unittest.TestCase):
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
                if fail:
                    raise RuntimeError("404")
                return [{"id": "2", "name": "b.MP3"}, {"id": "1", "name": "a.mp4"}, {"id": "3", "name": "list.txt"}]
            return N(config=lambda: {"nasheeds": link}, dir=lambda p: "own-" + p, drive=N(children=children), alert=lambda *a: told.append(a))
        self.assertEqual([f["id"] for f in nasheeds(ctx("https://drive.google.com/drive/folders/1abcDEF_ghi-jklmnop?usp=sharing"))], ["1", "2"])
        nasheeds(ctx(""))
        self.assertEqual(asked, ["1abcDEF_ghi-jklmnop", "own-hums"])
        self.assertEqual((nasheeds(ctx("https://drive.google.com/drive/folders/1abcDEF_ghi-jklmnop", True)), len(told)), ([], 1))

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


if __name__ == "__main__":
    unittest.main()
