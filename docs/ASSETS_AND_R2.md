# Media on Cloudflare R2

All the website's pictures, video and audio (everything in `frontend/public/` except `favicon.svg`) live in R2 when you deploy. Your web host only serves the small code files.

User uploads (photos, voice notes, songs) are separate: Django already stores those in R2 when `USE_R2=True`.

## One-time setup

1. Cloudflare dashboard, R2: create a bucket for site media, for example `dearly-assets` (keep it separate from `dearly-media`).
2. In the bucket's Settings, add a **Custom Domain** such as `assets.gigglesmail.com` (or turn on the r2.dev address while testing).
3. Bucket Settings, **CORS policy**: allow your site to read the files (needed for sound, the 3D scenes and the scratch card):

   ```json
   [
     {
       "AllowedOrigins": ["https://gigglesmail.com", "https://www.gigglesmail.com", "http://localhost:5173"],
       "AllowedMethods": ["GET", "HEAD"],
       "AllowedHeaders": ["*"],
       "MaxAgeSeconds": 86400
     }
   ]
   ```
4. Put the keys in `backend/.env` (the same keys Django uses) and name the bucket:

   ```
   R2_ACCOUNT_ID=...
   R2_ACCESS_KEY_ID=...
   R2_SECRET_ACCESS_KEY=...
   R2_ASSETS_BUCKET=dearly-assets
   ```
   The token needs **Object Read & Write** on that bucket.
5. On your frontend host (Vercel, Netlify, Render...) add the build variable
   `VITE_ASSET_BASE=https://assets.gigglesmail.com` (no trailing slash).

## Every time you add or change media

```
cd frontend
pnpm assets:upload          # sends only new or changed files; add --dry to preview
```

Then redeploy the frontend. Locally (`pnpm dev`) nothing changes: files come from `public/`.

## How it works

When `VITE_ASSET_BASE` is set, `pnpm build` rewrites every `'/pack/...'`, `'/landing/...'`, `url(/papers/...)` and similar path in the code to `https://assets.../pack/...`. Without it, paths stay as they are, so local work and simple deploys keep working.

Files are cached for a day. If you replace a picture with a new version, give it a new file name, or purge the file in Cloudflare.

## Checking

- `pnpm assets:check` makes sure every `/folder/file.ext` in the code exists in `public/`.
- `pnpm assets:upload --dry` lists what would be sent.
