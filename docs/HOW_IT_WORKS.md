# How it works

1. **Add.** Links or a file in the web app, a link sent in the chat of the montage session, or a line in Notion's *Sources* base. For each one: the best parts or the whole audio, the shortest and longest length, how many videos, with or without some footage, notes.
2. **Prepare** (GitHub). Downloads it, keeps the sound as it is, writes down every word with its time.
3. **Edit** (Claude Code session). Reads all the words, chooses the parts, makes a new picture for the original sound in the repository's style, looks at pictures of them, delivers.
4. **Render** (GitHub, one machine per clip). Full quality, sound levelled to -14 LUFS, technical checks.
5. **Post** (GitHub). At the hours in Settings, only while *Live* is on. Instagram first, then the Facebook Page, then TikTok and YouTube through Buffer. Each has its switch. A problem on one of them never touches the Instagram post: the clip shows the reason and a button to send it again.
6. **Numbers** once a day.

| Part | Job |
|---|---|
| Notion | the only database: *Sources*, *Clips*, *System* (settings, messages, devices). `web/schema.json` describes it |
| Google Drive, folder `dawaa-clips` | the heavy files: sources, finished videos, edit projects |
| Vercel (`web/`) | the app. It also is the clock's target and the editor's only door |
| cron-job.org | calls `/api/tick` every 5 minutes. The app looks at Notion and starts only what has something to do |
| GitHub Actions (`pipeline/`) | download, words, render, post, numbers |
| Claude Code (`studio/engine.py`, skill `make-clips`) | the editor. It holds one key, which opens only the job in hand |

## Status

*Sources*: New → Preparing → Ready → Editing → Done (or Failed, Archived).
*Clips*: To render → Rendering → (To approve) → Queued → Publishing → Published. A correction: To redo → Redoing → To render.

## What cannot happen

- **Posted twice.** Notion says *Publishing* before Meta is asked. If Meta gives no clear answer, the account is checked. If that is not clear either, you decide.
- **Posted while Live is off.** The app and the publisher both check it.
- **Stuck.** A job the editor abandoned is free again after 3 hours, a stopped render is started again, and after three failures you get a message.

## The montage

- **Looks.** `cinema`, `speaker`, `clean`, `story`, `letters`, `warrior`: described in `style/STYLE.md`. The editor chooses the one that suits the source; the owner can ask for one in the notes of a link.
- **Library.** 3D places, real footage, drawings and components live in `style/athar/`. A place is filmed once, kept by GitHub, and used again by every clip. What a clip adds to the library serves the next ones.
- **20 machines.** `render.yml` cuts the waiting clips in pieces, draws up to 20 at the same time, then joins them and adds the sound. Pieces travel locked, because this repository is public.
- **The Qur'an.** Its text comes from Tanzil (https://tanzil.net), checked against quran.com, and its fingerprint is checked at each render. A recitation shown any other way is refused.
- **Sound.** The original voice, short recorded sounds, no music. If nothing plays behind the voice, a soft hum. With a Drive folder of nasheeds in Settings (or files in `dawaa-clips/hums`), one of them is used instead, muffled by `studio/muffle.mjs`. They stay in Drive: no audio of the owner enters the repository, and the owner answers for the right to use them. Switch: Settings.

## From the link to the post, with nobody in between

1. A link is sent in the editor's chat (the edit starts as soon as the words are ready) or in the app (the editor's next wake-up takes it).
2. GitHub downloads it and transcribes it twice. Where the two do not agree, the editor gets the list and settles each word.
3. The editor edits and checks: words, meaning, Qur'an, sources, picture. The app refuses a clip without this check. In doubt a part is left out.
4. GitHub renders, measures the video and its sound, and queues it.
5. With **Live** on and **Ask me before each post** off, it is posted at once (**Post as soon as a clip is ready**), with the shortest time of Settings between two posts. With that switch off, it leaves at the hours of Settings.
