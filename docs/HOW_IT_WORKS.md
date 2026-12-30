# How it works

1. **Add.** Links or a file in the web app, a link sent in the chat of the montage session, or a line in Notion's *Sources* base. For each one: best parts or full audio, seconds, how many videos, original picture or new visuals, notes.
2. **Prepare** (GitHub). Downloads it, keeps the sound as it is, writes down every word with its time.
3. **Edit** (Claude Code session). Reads all the words, chooses the parts, writes the edit projects in the repository's style, looks at pictures of them, delivers.
4. **Render** (GitHub, one machine per clip). Full quality, sound levelled to -14 LUFS, technical checks.
5. **Post** (GitHub). At the hours in Settings, only while *Live* is on. Instagram first, then the Facebook Page.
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
