   # Step-by-step: Make.com + Slack integration

This guide connects **Slack** (where messages come from and get sent) with **Make.com** (to trigger the Autopilot worker when new Slack messages arrive) and the **Autopilot dashboard** (where you approve drafts before they’re sent).

---

## Overview

1. **Slack** → You create an app, get a Bot Token, and store it in the **dashboard Settings** so the API can send messages when you approve them.
2. **Make.com** → A scenario watches Slack for new messages and calls the **worker** `POST /slack/draft` with the message details. The worker creates a draft and a **pending approval**.
3. **Dashboard** → You see the item in **Approvals**, approve or reject. On approve, the API uses your saved Slack token to post the message to Slack.

---

## Part 1: Slack setup

### 1.1 Create a Slack app

1. Go to [api.slack.com/apps](https://api.slack.com/apps).
2. Click **Create New App** → **From scratch**.
3. Name it (e.g. `Autopilot Bot`) and pick the **workspace** you want to use (prefer a test workspace for demos).
4. Click **Create App**.

### 1.2 Add bot scopes

1. In the app, open **OAuth & Permissions** (left sidebar).
2. Under **Scopes** → **Bot Token Scopes**, add:
   - **`chat:write`** — so the API can post messages when you approve.
   - **`channels:read`** — optional, to list public channels.
   - **`channels:history`** or **`groups:history`** — if you want Make.com to read new messages (see Part 2).
3. Save.

### 1.3 Install the app and get the Bot Token

1. Still in **OAuth & Permissions**, click **Install to Workspace** (top).
2. Authorize the app in your workspace.
3. Copy the **Bot User OAuth Token** (starts with `xoxb-`). You’ll use it in the dashboard.

### 1.4 Enable Events (for Make.com to see new messages)

1. In the Slack app, open **Event Subscriptions**.
2. Turn **Enable Events** **On**.
3. Set **Request URL** later when you have a public URL (e.g. from Make.com’s Slack trigger or a Make webhook). For “Slack → Make → Worker” you often use **Make.com’s Slack module** as the trigger, which handles the URL; follow Make’s instructions when you build the scenario.
4. Under **Subscribe to bot events**, add:
   - **`message.channels`** — messages in public channels.
   - **`message.groups`** — if you want private channels.
5. Save.

### 1.5 Save the token in the Autopilot dashboard

1. Open your **Autopilot dashboard** (e.g. `http://localhost:3000`).
2. Sign in, then go to **Settings**.
3. In **Integrations** → **Slack**, paste the **Bot token (xoxb-…)** and click **Save Slack token**.

The API stores this token (encrypted) and uses it when you approve a “Send to Slack” item in Approvals.

**Show your name (not the bot’s) when posting:** In Settings → Slack, set **Post to Slack as (display name)** to your name (e.g. your first name or full name). When you approve a message, Slack will show it as sent by that name instead of the app’s bot name. (Slack may still show a small “App” badge. To change the app’s default name everywhere, use [api.slack.com/apps](https://api.slack.com/apps) → your app → **Basic Information** → **Display name**.)

---

## Part 2: Make.com setup

### 2.1 Get your session ID

The worker needs a valid **session ID** (UUID from `autopilot_sessions`).

- **Option A:** Start a session from the dashboard (**Overview** → **Start new session**). The session ID is in the URL or in the “Session” badge (full ID is in the API/DB).
- **Option B:** Call the API:
  ```bash
  curl -X POST "http://localhost:4000/v1/sessions/start" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer YOUR_SUPABASE_JWT"
  ```
  Use the `id` from the response. (Get the JWT by signing in to the dashboard and taking it from the auth provider / network tab.)

For production, you’d typically store one “current” session ID in a Make.com data store or pass it from another step.

### 2.2 Worker URL (local hosting)

**Make.com runs in the cloud.** It cannot reach `localhost` on your computer. So for a **fully local** setup you have two options:

| Option | What to use | When |
|--------|-------------|------|
| **Expose local worker with ngrok** | A public URL that forwards to your machine | You want Make.com to trigger your **local** worker (recommended while developing). |
| **Deploy the worker** | Cloudflare Workers URL | You’re ready to run the worker in the cloud and don’t need ngrok. |

**If you stay local and want Make.com to trigger the worker:**

1. **Run the worker locally** (from repo root):
   ```bash
   pnpm --filter @autopilot-mode/workers dev
   ```
   It listens on **http://localhost:8787**.

2. **Expose port 8787 with ngrok** (or [localtunnel](https://localtunnel.github.io/www/), [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/), etc.):
   ```bash
   ngrok http 8787
   ```
   Ngrok will show a public URL like **https://abc123.ngrok-free.app**.

3. **Use that public URL in Make.com:**  
   In your scenario’s HTTP module, set the URL to **`https://abc123.ngrok-free.app/slack/draft`** (replace with your actual ngrok URL). Make.com will POST to that URL; ngrok forwards the request to your local worker.

**Ngrok free tier – required header:** On the free plan, ngrok shows a browser warning page unless the client sends a special header. In Make.com’s **HTTP – Make a request** module, add a **header**:
   - **Name:** `ngrok-skip-browser-warning`  
   - **Value:** `1`  
   Without this header, ngrok may serve HTML instead of forwarding to your worker, and the request can **time out** or **reload forever**. (If you deploy the worker to Cloudflare, you don’t need this header.)

**Timeout:** The worker calls an AI to generate the draft, which can take **30–90 seconds**. In Make.com’s HTTP module, set **Timeout** to **90** or **120** seconds (if the option is available). The default 40s often causes “timeout of 40000ms exceeded”.

**Important:** The `/slack/draft` endpoint **only accepts POST** (with a JSON body). If you open `http://localhost:8787/slack/draft` in a **browser**, you get a GET request, so the worker correctly returns **“Not Found”**. That does not mean the worker is broken. To check that the worker is running, open **http://localhost:8787/health** in the browser (should show `{"status":"ok"}`), or test with:
   ```bash
   curl -X POST http://localhost:8787/slack/draft -H "Content-Type: application/json" -d "{\"session_id\":\"YOUR_UUID\",\"message\":\"test\",\"channel\":\"general\",\"sender\":\"You\"}"
   ```

**If you deploy the worker** to Cloudflare instead, use **https://your-worker.your-subdomain.workers.dev/slack/draft** in Make.com; then Make.com can reach it without ngrok.

Ensure the worker has `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and at least one AI key for drafts: `OPENROUTER_API_KEY` or `GROQ_API_KEY` (free, preferred to avoid Gemini quota), or `GOOGLE_GEMINI_API_KEY`, or `OPENAI_API_KEY` (see [HOW_TO_RUN_WORKERS.md](HOW_TO_RUN_WORKERS.md)).

### 2.3 Create a Make.com scenario

1. Log in at [make.com](https://www.make.com) and create a new **Scenario**.
2. **Trigger: Slack – Watch new messages**
   - Add the **Slack** module → **Watch new messages** (or “Watch messages”).
   - Connect your Slack account (OAuth) and choose the **Channel** to watch.
   - When a new message is posted **in that channel**, Make will run the scenario and give you the message text, channel, and user.
   - **Channel vs DM:** This trigger watches a **channel** (e.g. #general), not **direct messages (DMs)**. If your friend messages you in a 1:1 DM, Make.com won’t see it. Either have them post in the channel you’re watching, or use a Make.com trigger that watches **direct messages** (and add Slack scopes like `im:history` / `im:read` for DMs).

3. **Action: HTTP – Make a request**
   - Add the **HTTP** module → **Make a request**.
   - **URL:** your worker URL, e.g. `https://your-worker.your-subdomain.workers.dev/slack/draft` or `https://your-ngrok-url.ngrok-free.app/slack/draft`.
   - **Method:** `POST`.
   - **Headers:**
     - `Content-Type`: `application/json`
     - If using **ngrok free tier**, also add: `ngrok-skip-browser-warning`: `1` (so ngrok forwards the request instead of serving the warning page).
   - **Timeout:** set to **90** or **120** seconds (the worker calls AI and can take up to a minute; default 40s often times out).
   - **Body type:** Raw / JSON.

4. **Body** (map from Slack trigger and session ID):
   - All four fields must be **plain strings**. Do not put JSON objects inside values (e.g. `channel` must be a channel name like `general`, not `{"username":"..."}`).
   - If you type or paste JSON in the “Body content” field, **escape** any double quotes inside string values (e.g. `\"`) so the result is valid JSON.
   - Example (replace with your mappings in Make.com):
   ```json
   {
     "session_id": "YOUR_SESSION_UUID",
     "message": "<map: Slack 2.Text>",
     "channel": "<map: Slack 2 channel name, e.g. general>",
     "sender": "<map: Slack 2.User name or 2.User>"
   }
   ```
   In Make.com, use the mapping panel to insert:
   - `session_id` — your **full session UUID** from the dashboard (e.g. `a1b2c3d4-e5f6-7890-abcd-ef1234567890`). Not a short ID; the worker rejects non-UUIDs.
   - `message` — from the Slack module’s **Text** field (the message body).
   - `channel` — from the Slack module: the **channel name only** (e.g. `general`), without `#`. Must be a string, not an object.
   - `sender` — from the Slack module: **User name** (or **User** if name is empty; the worker accepts either).

5. **Save** and **Run once** (or turn the scenario **On**) to test.

### 2.4 Filter out bot messages (recommended)

If you don’t filter, **every** new message in the channel (including your bot’s own replies after you approve) will trigger the scenario and be sent to the worker. So the bot’s “Got it!” would create another draft. To avoid that, only run the HTTP request when the message is **from a human**, not from your bot.

**Option A: Filter by Subtype (simplest)**

1. After the **Slack – Watch new messages** trigger, add a **Router**.
2. In the Router, add **one route** with a **Filter**.
3. In the Filter, set:
   - **Condition:** `Slack → Subtype` **does not exist** (or **is equal to** empty).
   - Or: `Slack → Subtype` **is not equal to** `bot_message`.
4. Connect this route to your **HTTP – Make a request** module.
5. Leave the other route empty (or add a simple “No operation”); messages that don’t pass the filter take the other route and never hit the worker.

So: only when there is no subtype (or subtype is not `bot_message`) does the scenario call the worker. Bot-posted messages usually have `subtype: bot_message`.

**Option B: Filter by User ID**

1. Get your bot’s **User ID** in Slack: open the channel, click the bot’s name, or check [api.slack.com/apps](https://api.slack.com/apps) → your app → **Basic Information** (App credentials / Bot User ID). In the trigger output it may appear as **User** or **Bot ID** when the message is from a bot.
2. After the trigger, add a **Router** and in the first route add a **Filter**.
3. Set: **User** (or **User ID**) **is not equal to** `YOUR_BOT_USER_ID` (e.g. `U01234ABCD`).
4. Connect that route to the HTTP module. So only messages where the user is *not* the bot go to the worker.

**Check:** After setting the filter, post a message **as yourself** in the channel — an approval should appear. Post **as the bot** (or approve a message so the bot replies) — that message should **not** create a new approval.

### 2.5 When a teammate or friend joins (their messages → drafts)

The automation already reacts to **any** new message in the channel Make.com is watching. To have a friend’s messages read and drafted:

1. **Invite them to the Slack workspace** (if they’re not in it yet).  
   In Slack: **Channel** or **Workspace** → **Invite people** (or share an invite link).

2. **Add them to the channel** that your Make.com scenario watches.  
   They must be able to post in that channel (e.g. `#all-gt-w`). In the channel, use **Invite to channel** or have them join the channel.

3. **No changes needed** in Make.com or your app.  
   When your friend posts in that channel, Make.com’s “Watch new messages” trigger runs, sends their message (and sender name) to the worker, and the worker drafts a reply. You’ll see the new item in **Approvals** in your dashboard.

4. **You approve (or reject)** the draft as usual. When you approve, the bot posts the reply in the same channel, so your friend sees it.

**Reminder:** The bot must be in that channel (e.g. `/invite @YourBotName` in the channel) so approved messages can be sent. If the channel is private, the bot must be invited to the private channel as well.

### 2.6 Checklist: Make.com not picking up your friend’s messages in #all-gt-w

If your friend is posting in **#all-gt-w** but the scenario never runs (no approval appears), check these in order:

| Check | What to do |
|-------|------------|
| **1. Correct channel in Make.com** | In the **Slack – Watch new messages** trigger, open the module and confirm the **Channel** is set to **all-gt-w** (or the exact name of that channel). If you chose a different channel (e.g. #general), change it to **all-gt-w** and save. |
| **2. Bot is in #all-gt-w** | Slack usually sends message events only for channels the **app (bot) is in**. In Slack, open **#all-gt-w** and run: **`/invite @YourBotName`** (replace with your Slack app’s bot name). Wait a moment, then have your friend post again. |
| **3. Private channel** | If **#all-gt-w is private**, the bot must be **invited** to that private channel (same `/invite @YourBotName`). In [api.slack.com/apps](https://api.slack.com/apps) → your app → **Event Subscriptions**, ensure **Subscribe to bot events** includes **`message.groups`** (for private channels), not only `message.channels`. Under **OAuth & Permissions** → Scopes, add **`groups:history`** if you use private channels. Reinstall the app to the workspace after adding scopes. |
| **4. Filter not excluding your friend** | If you use a **Router + Filter** (e.g. “Subtype is not bot_message” or “User is not equal to BOT_ID”), the filter should only exclude the **bot**. Don’t filter by your own user ID or channel name, or your friend’s messages will be excluded. Easiest: use **Subtype does not exist** or **Subtype is not equal to** `bot_message` so all human messages (including your friend’s) pass. |
| **5. Scenario is On** | In Make.com, the scenario must be **On** (not just “Run once”). Check the scenario toggle. |
| **6. Slack connection** | In Make.com, open the Slack trigger module → **Reconnect** the Slack account if it shows as disconnected or if you recently changed Slack app permissions. |

After each change, have your friend send a **new** message in **#all-gt-w** and check **Approvals** in the dashboard (and Make.com **Operations** / history to see if the scenario ran).

---

## Part 3: End-to-end flow

1. **Slack:** Someone posts a message in the channel you watch in Make.com.
2. **Make.com:** The scenario runs and sends a **POST** to your worker’s `/slack/draft` with `session_id`, `message`, `channel`, `sender`.
3. **Worker:** Creates a draft (AI), inserts a row into `approvals_queue` with `action_type: slack.send_message`, and related activity/events.
4. **Dashboard:** You open **Approvals** and see the new “Slack send message” item. You click **Approve** (or Reject).
5. **API:** On approve, the API uses the Slack token from **Settings** and calls Slack `chat.postMessage` to send the approved message to the channel.

---

## Checklist

- [ ] Slack app created; Bot Token has `chat:write` (and any history/read scopes you need).
- [ ] Slack app installed to workspace; Bot Token copied.
- [ ] Token saved in **Dashboard → Settings → Slack**.
- [ ] Session started (dashboard or API); session ID (UUID) copied.
- [ ] Worker running (local or deployed) with Supabase + OpenAI env set.
- [ ] Make.com scenario: **Slack – Watch new messages** → **HTTP – Make a request** to `.../slack/draft` with `session_id`, `message`, `channel`, `sender`.
- [ ] Scenario turned **On**; test by posting in the watched Slack channel and checking **Approvals** in the dashboard.

---

## Troubleshooting

| Issue | What to check |
|-------|----------------|
| No approval appears | Make.com scenario running? Worker URL correct? Session ID a valid UUID? Worker logs (Wrangler/Supabase) for errors? |
| “Slack not configured” on approve | Token saved in **Settings**? Same user as the one approving? API has `ENCRYPTION_KEY` set for token decryption. |
| Make.com can’t reach worker | Local: use ngrok or deploy worker. Deployed: check worker URL and CORS if needed. |
| Wrong channel/sender | Map the correct Slack trigger fields in the HTTP body (channel name without `#`, sender name or ID). |
| **"Timeout of 40000ms exceeded"** | The worker calls AI and can take 30–90s. In Make.com’s HTTP module, set **Timeout** to **90** or **120** seconds. Also add the header **`ngrok-skip-browser-warning`** = **`1`** when using ngrok free tier (see below). |
| **Ngrok URL "reloads forever" or hangs** | You’re likely hitting ngrok’s browser warning page. **In Make.com**, add header **`ngrok-skip-browser-warning`** = **`1`** to the HTTP request. Don’t open the URL in a browser to “test” — use POST with curl or run the scenario; the endpoint is POST-only. |
| **Ngrok shows GET or HEAD to `/slack/draft`** | The worker **only accepts POST**. In Make.com’s **HTTP – Make a request** module, set **Method** to **POST** (not GET). If you used “Open URL” or a trigger that does GET/HEAD, replace it with an HTTP module that sends **POST** with a JSON body. |

### ngrok: "Endpoint is offline" (ERR_NGROK_3200) or "Invalid response" / SSL error

These mean the ngrok tunnel is down or the worker behind it isn't responding. Do this **in order**:

1. **Start the worker** (in a terminal, from repo root):
   ```bash
   pnpm --filter @autopilot-mode/workers dev
   ```
   Leave it running. You should see something like `Ready on http://localhost:8787`.

2. **Start ngrok** in a **second** terminal:
   ```bash
   ngrok http 8787
   ```
   Use the **HTTPS** URL ngrok prints (e.g. `https://xxxx.ngrok-free.app`). Free ngrok gives a new URL each time you restart.

3. **Update Make.com** with the **current** ngrok URL (e.g. `https://xxxx.ngrok-free.app/slack/draft`). If you restarted ngrok, the old URL is invalid. In the same HTTP module, add header **`ngrok-skip-browser-warning`** = **`1`** and set **Timeout** to **90** or **120** seconds.

4. **Test locally first:**  
   `curl -X POST http://localhost:8787/slack/draft -H "Content-Type: application/json" -d "{\"session_id\":\"YOUR_UUID\",\"message\":\"Test\",\"channel\":\"general\",\"sender\":\"You\"}"`  
   If this fails, fix the worker (env, session_id, etc.) before relying on ngrok.

For worker env and running locally, see **[HOW_TO_RUN_WORKERS.md](HOW_TO_RUN_WORKERS.md)**. For API keys and tokens, see **[ENV_AND_API_KEYS.md](ENV_AND_API_KEYS.md)**.
