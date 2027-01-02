# Editing style

Every session reads this file before it edits, and every correction from the owner ends up here as a rule. This repository is public: rules and looks only, never the text, name or link of a real clip.

## The six looks

The sound is the original. The picture is **always a new edit**: the source is never given back as it was. Every edit project has a `look`. Choose the one that suits the source, unless the owner's notes say which. One main look per clip; a scene of another look may come in when the words ask for it. Two clips from the same source can have different looks.

| `look` | When | What it is |
|---|---|---|
| `cinema` | **the owner's best style, the usual choice for a voice alone** | real footage, dark and calm, with the words written large on it, mixed with **solid 3D objects that act out the words (`hero`)**, `letters` in cream and green, and `verse` scenes. About 40 to 50% `hero`, the rest footage, letters and verses |
| `speaker` | **loved too, the usual choice when the speaker is filmed** and well lit | the speaker stays on screen, our animation is beside him: `footage` with `shape: "full"` and an `art` or `text` above his head, then scenes with `"speaker": true` (animation above, speaker below). He is seen at least 60% of the time |
| `clean` | **loved too**: advice in steps, a list, a comparison, an explanation | Deep green and cream take turns, thin gold rings, large words, one line drawing at a time, a lot of empty space. No place behind |
| `story` | a story, a comparison, a warning, an image of the heart | one person without a face on one line of ground. A ring of light, coins, a scale, rain act out the words, which build up at the top |
| `letters` | a hadith read aloud, a short strong sentence | nothing but beautiful letters: stretched, with a floating shadow, small sparks |
| `warrior` | **hard topics**: death and the grave, the Last Day, tyrants and their end, injustice, arrogance, the fight against oneself, a trial that needs patience, a hard warning | a lone warrior in a straw hat, without a face, stands in a storm; the words light up around him one by one, in glowing Ruqaa letters. Dark and serious |

Colours: deep green `#0e3b2e`, cream `#f5efe0`, gold `#c9a35b`. Fonts: Readex Pro, Amiri for large letters, Amiri Quran for verses only. Scenes open in turn as a slash, a dive, a star or strips, always with a gold edge, and as a calm ring around a verse (`enter` chooses). The footage always moves a little. Never neon (only the words of `warrior` glow), emojis, shake, flicker or a broken picture.

**The `warrior` look.** The owner asked for it for hard topics: choose it by yourself when the topic is one, also if nobody asks. He is on screen about half of the time, in scenes of 3 to 6 s that change `shot`; between them, `words` on dark real footage, `letters`, and `verse` scenes. Not for hope, mercy, manners, family or a dua. He is a symbol of facing a hard thing alone, nothing else: his swords stay in their sheaths, he is never shown when the words speak of battle, killing or jihad, and never when they speak of a prophet, a companion or a scholar, so that nobody takes him for one of them. If the speaker is filmed, `speaker` stays the main look and `warrior` can come in for the hardest sentence.

## Scenes

All have `type`, `from`, `to`.

| Scene | Fields |
|---|---|
| `words` | the captions alone, very large. Good for the first second |
| `footage` | the source. `shape`: nothing, `circle`, `strip` or `full` (with `art`, `text` and `y` for the note); `focus`: `"50% 30%"`; `zoom`: 1 to 1.6 |
| `art` | `art`: `steps drop path sprout tree sunrise moon mountain rain door book heart scale hourglass key sea stars bird`; `text` optional |
| `quote` | `text`, `ref` and `art` optional. Hides the captions |
| `list` | `items`: texts, or `{ "text": "…", "at": 12.4 }` to appear with the voice; `text` as a heading |
| `versus` | `left`, `right`: a text or `{ "text": "…", "art": "…", "at": 8.1 }` |
| `number` | `number`, `label` |
| `part` | a component of `style/athar/parts/`: `"part": "journey"` with `stops`, `"part": "days"` |
| `story` | `pose`: `stand walk reach dua sad kneel kneeldua sujood`, or a list `[{ "do": "stand" }, { "do": "kneeldua", "at": 15.6 }]`, or `false`; `ring`: `whole broken none`, same form; `things`: `coin heart house book crown star date drop lamp stone seed`; `do`: `gather scatter pile grow fall row`; `scale`: `{ "left": ["heart"], "right": ["coin"] }` with `heavy`: `left right even`; `rain`: true; `tone`: `night green slate dawn sand`; `at` |
| `letters` | the words of the voice in large letters. `tone`: `cream` or `green` |
| `warrior` | the words of the voice around him. `shot`: `full`, `far`, `close`; `tone`: `storm` (grey), `night` (blue), `ember` (dark red). Left out, they take turns |
| `hero` | **the visual hook**: a 3D object in gold, glass or stone that moves with the voice, over a `place` (or `"place": false` for deep green). With `band` it can have `"speaker": true` and stands above him. `hero`: a name of `style/athar/heroes.json`, which says what each means and takes (`act`, `mood`, `faces`, `labels`, `text`); `at`: a time or a list, the exact moment it breaks, opens, falls or turns; `say`: a short text instead of the words of the voice, `""` for none; `ref` under it |
| `verse` | `ayah`: `"2:153"` or `"94:5-6"`; `words`: `[7, 10]` for a passage. Nothing else |
| `hadith` | `text`, `ref`, `source` (the page where you read it) |
| `end` | the mark, `text` optional. The last 1.5 to 2.5 s, only if the voice is finished or fading |

Any scene can also have `place` (what is behind it), `speaker`, `tone`, `sfx` (`false` for none), `say_y` (height of the captions; `say_y` on the edit does it everywhere). `key` on the edit is a list of words to keep in gold.

**Places** are filmed once and used again by every clip. 3D: `alley courtyard desert door garden library mountain prayerhall rain rooftop sea well`. Real footage: the names and what they show are in `style/athar/clips.json`. `clean` has none unless you ask; the other looks choose one by themselves, but choose it yourself: it must fit the words. The same place never comes twice in a row.

**3D objects.** The first scene is a `hero` that shows the subject before it is said. Choose it by its meaning and put `at` on the word itself (the sword falls on "fell"). Never the same one twice in a row, two or three times at most in a clip, and then in another state (`act`, `mood`). `node studio/heroes.mjs out.jpg` shows them all; a new idea is a new object in `hero.js` and `heroes.json`, with a general name. `node studio/motion.mjs clip.json out.jpg 10 20` shows a stretch as a row of moments: look at the hooks and the transitions with it. No object is a person with a face, and none stands for God, an angel, a prophet or a companion.

**Reuse first.** Look in `parts/`, `places/`, `art.js`, `story.js` and `clips.json` before making anything. If an idea needs something new, add it there under a general name, with no word of the clip, check it with `--stills`, commit and push: the next clips have it too.

**New footage.** Best: a moment of the source itself. Else a clip whose page says it is free to use: Pexels (`"pexels": number`), or any direct file with `"url"` (Pixabay, Mixkit, Coverr, Wikimedia Commons, Internet Archive). A video found on Pinterest or Google belongs to someone: use it only if its page allows it. Look at the whole clip first: decent clothing, no music scene, no brand, nothing that contradicts the words. Never someone's face under words about a sin.

## A source that already has captions

Look at a few frames first. **Never two captions at once: the clip must look made once.** Three ways, choose one for the entire clip:

1. **Keep theirs** (readable, correct, in good taste): `look: "speaker"` and `"burned": [19, 62]` on the edit: the top of the head and the bottom of their captions, in % of the height of the source. Ours are switched off (`"trim": 3` also cuts 3% off each side, for a piece of a logo at the edge), theirs stay complete inside the safe area, and only our animation is added above the speaker. No `words`, `letters` or `story` scene. A tall source uses `footage` with `shape: "full"`, a wide one `footage` without `shape`. What we write never repeats their words. A recited ayah still needs its own `verse` scene without the speaker, so that no mistake of theirs is shown.
2. **Keep only a clean band of their picture** (well lit, the face free of text and logos): `look: "speaker"` and `"band": [21, 61]`: the top and the bottom of the clean part, in %; `[0, 62, 49, 97]` adds its left and right, for a wide source with the text beside the speaker. A scene can have its own `band`, when a longer caption of theirs comes closer to him for a moment. Our caption must not cover his mouth: take the band lower, and raise it with `"band_y": 640` (its top on the screen, 730 if left out). A dark source is lifted with `"light": 1.4`. A dip to black in the source is hidden by changing the scene right on it. The band melts into our picture, our captions stand on its lower edge, and above him come `hero` objects or drawings with `"speaker": true`. No `footage` scene. Look at every shot of the source first: where it shows a card, a title or an advert, our own scene without the speaker takes over, and begins 0.5 s before it. Nothing that grows or stands (tree, palm) above a head: it seems to come out of it.
3. **Leave their picture out** (ugly, wrong, half hidden, words over the face, a repost full of logos): `picture: "New visuals"` with `look: "cinema"`, only our words.

If you hesitate, choose the last.

## Rhythm

- Something new appears every 1 to 2.5 s, exactly when the voice says it. 8 s in one scene is refused (12 s in a clip over 3 minutes, 20 s for a verse).
- The source alone is on screen 40% of the time at most, never two pieces in a row. No blurred copy, no logo or text of someone else in view if a `focus` or a `zoom` can leave it out.
- With `picture: "New visuals"`, or a source with no picture, no footage of the source at all.
- Choose the scene by its meaning: a comparison is `versus` or a scale, steps are a `list` or a `journey`, an amount is a `number` or a pile. At least 3 kinds in a clip over 20 s.
- One idea on the screen at a time. Nothing touches, overlaps or is cut off: `--stills` and `--check` say where.
- What is written in a scene is short (2 to 7 words) and says the idea. It does not repeat the captions word for word.

## The Qur'an

**Not one letter may be wrong.** The text comes only from the verified copy in `style/quran/`, with its sura and its number. It is never typed, and never taken from the transcription.

- `ayat.txt` in the job folder says which ayat are recited and when. It can miss a short or badly heard one: read the transcript and look for them too.
- `node studio/quran.mjs 2:153` shows the ayah, its reference and the number of each word. Compare with what is recited, then cover that moment with a `verse` scene. A long one: several `verse` scenes in a row with `words`, cut at a pause mark.
- In a caption write `{{2:153}}` or `{{2:153 7-10}}`: it becomes the exact text with its reference.
- `--check` refuses a recitation shown as captions, a wrong ayah, and a verse typed by hand. If it is wrong about a sentence that is not a recitation, put its time in `not_verse`. Never use this to get a real verse through.
- If you cannot tell which ayah it is, choose another part. A translation is said to be one ("meaning"), never shown as the Qur'an.
- No sound effect and no hum under a recitation. A recitation outside a `verse` scene goes in `quiet`: `[[12, 19.5]]`.

## Other religious words

- A hadith on screen: `hadith`, with the text and the reference read on a known site (dorar.net, sunnah.com), whose address goes in `source`. Not certain of it, or known as weak: do not write it large, choose another part.
- Never cut a verse, a hadith or a ruling away from what limits or explains it. Say in `note` when a scholar's opinion is presented.
- No picture for God, an angel, a prophet or a companion, not even the person of `story`: in their stories use objects, places, light and words.

## Sound

- The original voice stays as it is: cut and level it, never change its speed or pitch, never add a voice.
- **No music.** Short recorded sounds come by themselves on what appears.
- If the source has nothing behind the voice, a soft hum (a human voice, no instrument) is put about 10 dB under it. It is chosen by listening to the pauses; `hum: true` or `false` decides otherwise. The owner's nasheeds (the folder in Settings) are used first: the render takes one, muffles it as if heard from the next room, and starts it where the singing is steady.

## Always

- No cut in the middle of a word or an idea. A cut must never change what the speaker means.
- The first second already says why to stay. No intro, no logo first.
- Text stays out of the top 220 px, the bottom 420 px and the right 120 px: Instagram's buttons are there.
- Text is large enough for a phone held at arm's length.

## Rules learned from corrections

- Three looks are loved, in this order: `cinema` (real footage, large letters, exact verses), `speaker` (the animation above, the speaker below), `clean` (green and cream). Keep them as they are; `story` only when the words are a story or the notes ask for it.
- Flat line drawings alone are not enough: movement, depth and a visual hook at least every 4 to 6 s. `cinema` with `hero` scenes is the default for every voice alone, also for advice and lists.
- Stretched Arabic letters with a soft floating shadow are loved.
- The Qur'an from a verified source only, with its reference.

## How a template works

`style/<name>/template.html` is a 1080×1920 web page. No network: fonts and images live in `style/`.

- `window.setup(data)` runs once. `window.draw(seconds)` must show the exact picture of that moment and depend on nothing else (no CSS animation, no timer): frames are drawn in any order on several pages.
- `window.check()` says what touches, leaves the safe area or is cut off in the scene shown.
- The frames of the source are at `/frames/NNNNNN.jpg`, those of a place at `/places/<name>/NNNN.jpg`.
- `data` has everything in the edit project, `scenes` without holes, plus `words` and `lines` (with `from` and `to` in the finished clip), `seconds`, `picture` (is there a source video), and `rtl`.
