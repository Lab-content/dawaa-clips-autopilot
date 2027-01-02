# Setup, about 35 minutes (TikTok and YouTube: 10 more), all in the browser

Paste keys only into GitHub, Vercel and Claude's secure form. **Never in a chat.**

- **GitHub secrets**: https://github.com/Lab-content/dawaa-clips-autopilot/settings/secrets/actions
- **Vercel values**: the project → Settings → Environment Variables

## 1. The accounts · 5 min

1. Instagram app → Settings → Account type → switch to a **professional** account.
2. Create a **new Facebook Page** and link that Instagram account to it (Page → Settings → Linked accounts). The Page can stay empty.

## 2. Notion · 3 min

1. https://www.notion.so/my-integrations → new internal integration `dawaa-clips` (read, update, insert) → copy its secret: this is `NOTION_TOKEN`.
2. Create an empty page, for example *Dawaa Clips*. On it: ••• → Connections → add `dawaa-clips`. Copy the link of the page: this is `NOTION_PAGE`.

The app makes the three bases by itself the first time it opens.

## 3. Vercel · 7 min

1. https://vercel.com/new → import `Lab-content/dawaa-clips-autopilot` → **Root Directory: `web`**.
2. Add these values, then deploy:

| Name | Value |
|---|---|
| `APP_PASSWORD` | the password you choose for the app |
| `APP_SECRET` | any long random text (40 characters or more). Do not change it later: the other keys are made from it |
| `NOTION_TOKEN`, `NOTION_PAGE` | step 2 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` | the ones you already use for Drive. Files go in a new folder, `dawaa-clips` |
| `GITHUB_TOKEN` | https://github.com/settings/personal-access-tokens/new → owner `Lab-content`, only this repository → **Actions: Read and write** |

3. Open the site and sign in. *Settings → Is everything connected?* shows what is missing. If the address is not `dawaa-clips-autopilot.vercel.app`, correct `studio/app-url.txt`.

## 4. The clock · 3 min

https://console.cron-job.org/jobs/create → title `dawaa-clips` → address: copy it from the app, *Settings → Keys for the setup* → every **5 minutes** → create.

## 5. Meta · 10 min

The Meta app you already have can be used. Only the Page token is new.

1. https://developers.facebook.com/tools/explorer → your app → Generate Access Token with `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, `pages_show_list`, `pages_read_engagement`, `pages_manage_posts` (and `business_management` if the Page is in a business portfolio) → choose the **new** Page and the **new** Instagram account. Keep the old ones ticked too, or the other system loses its access.
2. https://developers.facebook.com/tools/debug/accesstoken → paste it → **Extend Access Token** → copy the long one.
3. Back in the Explorer with the long token: `me/accounts` → copy the `access_token` and `id` of the **new** Page.
4. Check that Page token in the debugger: **Expires: Never**.
5. In the Explorer: `PAGE_ID?fields=instagram_business_account` → its `id` is the Instagram id.

## 6. GitHub secrets · 5 min

`NOTION_TOKEN`, `NOTION_PAGE`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` (same values as Vercel), `META_PAGE_TOKEN`, `FB_PAGE_ID`, `IG_USER_ID` (step 5).

Optional:

| Name | Why |
|---|---|
| `GROQ_API_KEY` | https://console.groq.com/keys. Writes down an hour of sound in about a minute instead of an hour. The sound is then sent to Groq |
| `YT_COOKIES` | YouTube refuses downloads from GitHub without it (tested on 30 December 2026). The simple way is to upload the file in the app instead. Cookies of a **spare** Google account, never your main one: YouTube can block an account used this way. In a new private window with this one tab: sign in to YouTube with the spare account, go to `youtube.com/robots.txt`, export the cookies of this site (Chrome extension *Get cookies.txt LOCALLY*, allowed in private windows), close the window at once, then paste the whole file in the GitHub secret, never in a chat. To test: Actions → prepare → Run workflow → `sites` = `true` |

Then, in the app: *Settings → Check the accounts*.

## 7. The editor · 2 min

A Claude Code session on this repository, used only for this. It needs the **editor key** (app → *Settings → Keys for the setup*), saved for the app's address in Claude's secure form, and a scheduled task with this text:

```
Use the skill make-clips.
```

## 8. First test

Leave **Live off**. Add one short link with *1 video, 20 seconds*. When the clip is in the queue, watch it in the app. If you like it, turn Live on.

## 7. TikTok and YouTube · 10 min, optional

Both go through Buffer's **free** plan: 3 accounts, no card.

1. https://buffer.com → create a free account.
2. In Buffer: *Channels* → connect **TikTok**. Use a **business** TikTok account (TikTok app → Settings → Account → Switch to Business Account), otherwise Buffer may only send a reminder.
3. Connect **YouTube** with the Google account that owns the channel. Allow everything it asks for.
4. Connect only the accounts of this page: with two TikTok accounts in Buffer, nothing is sent, because the right one would be a guess.
5. In Buffer: *Settings → API* → create a key. Tick posts (read and write), account (read), **assets:read** and **assets:write**. A key without the last two cannot send a video.
6. Save it as the GitHub secret `BUFFER_KEY`, never in a chat.
7. In the app: *Settings → Check the accounts*. TikTok and YouTube appear in the list with the name of each account. Check that the names are right.
8. Try **one** clip: open a posted clip → *More → Send to TikTok and YouTube*. Look at both apps: is it there, and public?
9. Then turn on the two switches in *Settings → Posting*.
