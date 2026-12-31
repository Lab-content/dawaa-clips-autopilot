# dawaa-clips-autopilot

A link or a file goes in, finished clips with the original sound come out and are posted. `docs/HOW_IT_WORKS.md` explains the parts.

- To edit clips, use the skill `make-clips`. When the owner sends a link in the chat, the same skill saves it in Notion.
- **This repository is public.** Never commit a link, transcript, caption, edit project, video, name of a person, account, token or statistic. Those live in Notion and Drive. Logs show none of them either.
- Notion is the only database. Its fields are in `web/schema.json`, read by both the web app and Python.
- The editing style is `style/STYLE.md` and its template. A correction from the owner becomes a rule there, written without any content of the clip.
- **The Qur'an is never typed and never taken from a transcription.** Only `studio/quran.mjs` gives its text. Never edit `style/quran/`, never weaken `verses()` in `studio/plan.mjs`.
- It is separate from every other project of the owner: use no brand, character, hook or account from elsewhere.
- Tests: `python -m unittest discover tests`, `cd web && npm test`, `node --test studio/plan.test.mjs`, and `node tests/flow.mjs` for the whole path with fake services.
