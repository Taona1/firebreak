# Firebreak

Static landing page + one serverless function (`/api/contact`) that emails
form submissions via [Resend](https://resend.com). Built to deploy on
[Vercel](https://vercel.com)'s free tier — no server to run, no database.

## Deploy steps

### 1. Get a Resend API key (free)

1. Sign up at [resend.com](https://resend.com) with the email address you
   want form submissions delivered to.
2. Go to **API Keys** → **Create API Key**. Copy the key — you'll paste it
   into Vercel in step 3, not into any file here.
3. On the free tier, without a verified sending domain, Resend only allows
   sending **to the address you signed up with**. That's exactly what this
   form needs, so no domain setup required to get started.

### 2. Push this repo to GitHub

Create an empty repository at [github.com/new](https://github.com/new)
(don't initialize it with a README), then from this folder:

```bash
git init
git add .
git commit -m "Initial Firebreak site"
git branch -M main
git remote add origin https://github.com/<your-username>/firebreak.git
git push -u origin main
```

### 3. Import it on Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and sign in with GitHub.
2. Select the `firebreak` repo → **Import**. No build settings needed —
   Vercel detects the static `index.html` and the `/api` function
   automatically.
3. Before clicking **Deploy**, open **Environment Variables** and add:
   - `RESEND_API_KEY` — the key from step 1
   - `CONTACT_TO_EMAIL` — the email address that should receive inquiries
4. Click **Deploy**. You'll get a live URL like `firebreak.vercel.app`
   within about a minute.

### 4. Test it

Open the deployed URL, fill in the contact form, and submit. You should
get an email within a few seconds. If it fails, check
**Vercel → your project → Deployments → Functions → `/api/contact` → Logs**
for the error.

## Local development

```bash
npm i -g vercel   # once
vercel dev
```

Copy `.env.example` to `.env` and fill in real values first — `vercel dev`
reads it automatically.

## Tests

```bash
npm install                       # once — installs @playwright/test
npx playwright install chromium   # once — installs the browser binary
npm test                          # headless run
npm run test:ui                   # interactive UI mode
```

Tests spin up a small dependency-free static server (`scripts/static-server.mjs`)
and exercise the real page in a real browser. `/api/contact` is intentionally
**mocked** with `page.route()` in every test rather than hit for real: the
live endpoint sends actual email through Resend and is rate-limited (5
requests / 10 min per IP), so a test suite that hit it for real would either
spam an inbox or start failing on limits that have nothing to do with what's
under test. This means the tests verify the frontend's behavior (validation,
request payloads, success/error/rate-limit UI states, the honeypot field)
but not that Resend itself is correctly configured — that's still a manual
check via the **Deploy steps → 4. Test it** section above, done once after a
real deploy, not on every test run.

## Later: sending from your own domain

Once you own a domain, verify it in Resend (**Domains** → **Add Domain**)
and change the `from` address in `api/contact.js` from
`Firebreak <onboarding@resend.dev>` to something like
`Firebreak <hello@yourdomain.com>`. That also lifts the "only your own
inbox" restriction from step 1.
