# Deployment: backend on Render, frontend on Cloudflare

Do the steps in this order. Your own domain is assumed (`yourdomain.com` for the site, `api.yourdomain.com` for the API).

## 0. What goes to GitHub
Everything except the card media. The root `.gitignore` leaves out `frontend/public/{films,thumbs,pack,landing,audio,...}` because those files already live in your R2 assets bucket (and in `gigglesmail-cards-backup.zip`). The card **source code** (`frontend/src/cards`, `frontend/src/templates`) must be pushed, since the build compiles it. `og-default.png`, the favicons and `robots.txt` are small and stay in git.
- If media was already committed before, `.gitignore` will not remove it: run `git rm -r --cached frontend/public/films frontend/public/thumbs ...` for each folder once.
- Cloudflare Pages sets `CF_PAGES=1` while building, and the build then skips the check that card pictures and sounds exist in `public/` (they are in R2). On your own computer the check still runs.
- For the pictures to load, `VITE_ASSET_BASE` must be set on Pages, and every file must already be in the assets bucket (`pnpm assets:upload`, run from your computer where the media is).

## 1. Cloudflare R2 (files)
Two buckets, as described in `docs/ASSETS_AND_R2.md`:
- a **media** bucket for what people upload (photos, voice notes, songs), with a public domain such as `media.yourdomain.com`;
- an **assets** bucket for the pictures, films and sounds of the card designs, with a public domain such as `assets.yourdomain.com`. Fill it once with `cd frontend && pnpm assets:upload`.
Allow `GET`/`HEAD` from `https://yourdomain.com` in each bucket's CORS settings.

## 2. Backend on Render
1. Put the project on GitHub (the root `.gitignore` already keeps secrets, databases and uploads out).
2. Render → **New → Blueprint** → pick the repository. Render reads `render.yaml`: it creates the Postgres database and the `gigglesmail-api` web service (`backend/build.sh` installs, collects static files and runs `migrate`; gunicorn serves it; `/api/health/` is the health check).
3. Fill in the values Render asks for (all listed in `render.yaml`, explained in `backend/.env.example`). `SECRET_KEY` and `DATABASE_URL` are made for you.
4. **Add the domain:** web service → Settings → Custom Domains → `api.yourdomain.com`, and add the DNS record Render shows you in Cloudflare. Then set `BACKEND_PUBLIC_URL=https://api.yourdomain.com` and `ALLOWED_HOSTS=api.yourdomain.com`.
5. **Make yourself admin:** open the site (step 3), sign up with your email, set `ADMIN_EMAIL` to it on Render and redeploy. That account becomes admin. Admin → Settings in the app is where prices, the support email and the Terms are set.
6. **Paystack:** in the Paystack dashboard set the webhook URL to `https://api.yourdomain.com/api/wallet/paystack/webhook/` (check `backend/wallet/urls.py` if you change anything) and use your live secret key.
7. **Google sign-in:** add `https://yourdomain.com` under Authorized JavaScript origins (see `README.md`).

Notes: the free web plan sleeps after inactivity, which makes sign-ins and payment confirmations slow, so the blueprint uses the paid `starter` plan. Render's free database is deleted after 30 days. Every deploy runs `migrate` and adds any missing designs, token bundles and music automatically.

## 3. Frontend on Cloudflare Pages
Follow `docs/DEPLOY_CLOUDFLARE.md` (build settings, the `VITE_*` variables, domain, security settings). Deploy the backend first: the frontend build reads the designs from it to write the pages search engines see.

## 4. After the first deploy: a 10 minute check
- Open `https://yourdomain.com`, sign up, and confirm you receive no errors.
- Make a second card (the first is free) and pay for it with a real card or M-Pesa. The card should go live and the payment shows in Admin → Users.
- Publish a card, open its link on your phone and in a private window.
- Visit `https://yourdomain.com/sitemap.xml` and `https://yourdomain.com/robots.txt`, then submit the sitemap in Google Search Console.
- Admin → Settings: set the support email. Admin → Terms: replace the starter text (have it reviewed).
