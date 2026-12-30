# Editing style

Every session reads this file before it edits, and every correction from the owner ends up here as a rule. This repository is public: rules and looks only, never the text, name or link of a real clip.

## The look

**Not decided yet.** `starter/` is a neutral placeholder. When the owner gives the design, make a new folder `style/<name>/template.html`, describe it here, and make it the style to use.

Style to use: `starter`

| | |
|---|---|
| Colours | to decide |
| Fonts | Readex Pro (Arabic and Latin), to confirm |
| Text on screen | the words as they are said, the current one in colour |
| Original video | in a card under the title |
| Sound only | large words, no card |
| Movement, rhythm | to decide |

## Always

- The original voice stays as it is: cut and level it, never change its speed or pitch, never add a voice. Music only if the owner asks.
- No cut in the middle of a word or an idea. A cut must never change what the speaker means.
- The first second already says why to stay. No intro, no logo first.
- Text stays out of the top 220 px, the bottom 420 px and the right 120 px: Instagram's buttons are there.
- One idea on the screen at a time. Text is large enough for a phone held at arm's length.

## Rules learned from corrections

_None yet. One line each: date, rule._

## How a template works

`style/<name>/template.html` is a 1080×1920 web page. No network: fonts and images live in `style/`.

- `window.setup(data)` runs once. `window.draw(seconds)` must show the exact picture of that moment and depend on nothing else (no CSS animation, no timer): frames are drawn in any order on several pages.
- An `<img id="source">` receives the frame of the original video by itself.
- `data` has everything in the edit project, plus `words` and `lines` (with `from` and `to` in the finished clip), `seconds`, `picture` (is there a source video), and `rtl`.
- Anything more a design needs (scenes, icons, big numbers) goes in the edit project as `scenes`, with a time for each.
