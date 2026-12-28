# What needs you

Everything works on your machine without any of this. Each step is independent, except that Tsenta needs the site to be online first.

## 1. Put it online

1. Push this folder to a new GitHub repository.
2. On vercel.com, choose **Add New > Project** and pick the repository. Keep every default and press **Deploy**.
3. In **Settings > Environment Variables**, add `APP_URL` with the address you were given, such as `https://second-look.vercel.app`, then redeploy. It makes the share image and the Tsenta sign-in point to the right place.

After any change to these settings, redeploy.

## 2. Add the AI key

Without it, `/try` runs every plain check and lets the visitor judge the fit.

1. Make a key at https://platform.claude.com/settings/keys and set a monthly spending limit there.
2. Add it as `ANTHROPIC_API_KEY`. Redeploy.
3. Optional: `AI_DAILY_LIMIT` sets the most posts read per day on each server. It is 600.

Good to know:

- It uses `claude-opus-5-6`, which needs an account with 30-day data retention. To use another model, set `SECOND_LOOK_MODEL`.
- If the model declines a request, Anthropic's fallback model answers instead. This is switched on.
- **Not tested with a real key.** It was tested against a stand-in that answers in the documented format. Try one job on `/try` first.
- The 24 saved answers in the example were written by Claude while building this, not through the API. `npm run judge:examples` asks the API the same questions and shows any difference.

## 3. Connect Tsenta

1. Add `TSENTA_CONNECT` with the value `on`.
2. Add `SESSION_SECRET` with 32 random characters or more: `openssl rand -base64 32`.
3. Redeploy, open `/try`, press **Connect Tsenta** and sign in.

**Not tested with a real account:**

- Signing in. The steps follow Tsenta's published sign-in details, and pass against a stand-in server.
- Whether Tsenta lets this app register itself. If not, ask them for a client id and add it as `TSENTA_CLIENT_ID`.
- The exact shape of the results. Tsenta documents them in words only, so the import looks for the fields it names. If you see "We didn't find any rejections" and you have some, start in `server/tsenta-import.ts`.

It can only call four read-only tools. The code refuses all others.

## 4. Optional: a database

Without one, each visitor's data stays in their browser. To keep it on the server, add any Postgres address as `DATABASE_URL` and redeploy. The table is made on first use. This was tested with an embedded Postgres, not a hosted one.

## 5. Before you send the link

- `/tsenta` no longer mentions "paid finalists". We could not find those words on any public Tsenta page.
- `/tsenta` says Tsenta tracks who interviewed. Its public tool list shows an interviewing stage, but we could not see if it records a **final** round. The Tsenta import therefore never claims a seat is open again; `/try` and the example do.
- Your brief is not in the git history, so it won't be published with the code.
