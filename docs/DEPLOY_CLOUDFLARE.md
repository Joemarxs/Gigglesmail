# Deploying Giggles Mail (frontend on Cloudflare Pages)

## 1. Frontend on Cloudflare Pages
Create a Pages project from your repository (or upload `frontend/dist`).

| Setting | Value |
|---|---|
| Root directory | `frontend` |
| Build command | `pnpm build` |
| Build output directory | `dist` |
| Environment variable `NODE_VERSION` | `20` (or newer) |

Build-time environment variables (Pages → Settings → Variables):

| Variable | Example | What it does |
|---|---|---|
| `VITE_API_URL` | `https://api.yourdomain.com` | Where the app talks to the backend. Use `https`. |
| `VITE_SITE_URL` | `https://yourdomain.com` | Canonical links, share previews and `sitemap.xml`. No trailing slash. |
| `PRERENDER_API_URL` | `https://api.yourdomain.com` | Optional: where the build reads designs and Terms for the static SEO pages. Defaults to `VITE_API_URL`. |
| `VITE_ASSET_BASE` | `https://assets.yourdomain.com` | Optional: your R2 domain for site pictures (see `docs/ASSETS_AND_R2.md`). |

**The backend must be running and reachable while Pages builds**, because the build writes a real HTML page for every design from the live data. If it is not, the build still succeeds but those pages are left out.

The build also writes `_headers` (security headers and a Content-Security-Policy that already allows Paystack, Google sign-in, YouTube and your API/R2 domains), `sitemap.xml` and `robots.txt`. Pages serves them automatically.

**Keeping the sitemap current:** it is made at build time, so rebuild after adding designs or editing the Terms. In Pages → Settings → Builds, create a **Deploy hook** and open its URL after changes (or put it on a schedule).

## 2. Cloudflare dashboard settings
- **Custom domain:** add `yourdomain.com` to the Pages project. Add a redirect from `www` to the bare domain (Rules → Redirect Rules), so there is only one address for search engines.
- **SSL/TLS:** mode **Full (strict)**. Turn on **Always Use HTTPS**.
- **API domain:** if `api.yourdomain.com` goes through Cloudflare (orange cloud), rate limiting sees real visitors through `CF-Connecting-IP`. Then allow only Cloudflare to reach the API server if your host lets you, so nobody can send fake headers straight to it.
- **Rate limiting / bot protection:** add a rule for `api.yourdomain.com/api/auth/*` (for example 20 requests per minute per IP). The API has its own limits too, this is a second layer.
- **R2 media domain:** in the bucket's CORS settings allow `GET` and `HEAD` from `https://yourdomain.com`, otherwise 3D designs cannot load photos as textures.
- **Search consoles:** add `https://yourdomain.com` to Google Search Console and Bing Webmaster Tools, then submit `https://yourdomain.com/sitemap.xml`.

## 3. Backend production checklist (`backend/.env` on your host)
```
DEBUG=false
SECRET_KEY=<64+ random characters: python -c "import secrets; print(secrets.token_urlsafe(64))">
ALLOWED_HOSTS=api.yourdomain.com
CORS_ALLOWED_ORIGINS=https://yourdomain.com
CSRF_TRUSTED_ORIGINS=https://yourdomain.com,https://api.yourdomain.com
FRONTEND_URL=https://yourdomain.com
BACKEND_PUBLIC_URL=https://api.yourdomain.com
ADMIN_URL=<something only you know, e.g. staff-9f3k/>
DATABASE_URL=postgres://...
PAYSTACK_SECRET_KEY=sk_live_...
GOOGLE_CLIENT_ID=...
BREVO_API_KEY=...   BREVO_SENDER_EMAIL=support@...   BREVO_ACCOUNTS_EMAIL=accounts@...
USE_R2=true         (plus the R2_* values)
```
With `DEBUG=false` the server refuses to start if `SECRET_KEY` is weak, forces HTTPS, sets secure cookies and HSTS, and stops printing password reset links to the logs. Run `python manage.py migrate` on every deploy.
