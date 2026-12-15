# Giggles Mail

Digital cards that open like real envelopes. Users sign up, pick a design (or request a custom one),
write their words, add music and a voice note, pay with card tokens (Paystack: M-Pesa, card, bank),
and share a link plus a styled QR code.

Stack: Django 5 + DRF + SimpleJWT (backend), React 18 + Vite + TypeScript + Tailwind (frontend, pnpm).

## Run locally

Backend:
    cd backend
    python -m venv .venv && source .venv/bin/activate
    pip install -r requirements.txt
    cp .env.example .env        # then edit
    python manage.py migrate
    # migrate also adds any missing designs, token packs and music automatically
    python manage.py createsuperuser
    python manage.py runserver

Frontend:
    cd frontend
    cp .env.example .env
    pnpm install
    pnpm dev                    # http://localhost:5173

Tests: `cd backend && python manage.py test tests`

## Adding cards and media
- A new card is one folder (`frontend/src/cards/<name>/`), nothing else to edit: see `docs/ADDING_A_CARD.md`.
  `pnpm card:new <name>` makes a starter, `pnpm card:check` checks it.
- New cards show up in Admin, Cards as "new cards found in the website": press the button to add them to the catalogue.
- All pictures, video and audio in `frontend/public` live in R2 in production: see `docs/ASSETS_AND_R2.md`
  (`pnpm assets:upload`, and `VITE_ASSET_BASE` on the frontend host).

## Paystack
1. Put `PAYSTACK_SECRET_KEY` / `PAYSTACK_PUBLIC_KEY` in `backend/.env`.
2. In the Paystack dashboard set the webhook URL to `https://<api-domain>/api/wallet/paystack/webhook/`.
3. Payments are settled by webhook and also verified when the user returns; crediting is idempotent
   and amount/currency mismatches are rejected.

## Production notes
- Set `DEBUG=False`, a real `SECRET_KEY`, `ALLOWED_HOSTS`, `FRONTEND_URL`, `BACKEND_PUBLIC_URL`, `DATABASE_URL` (Postgres).
- Media: set `USE_R2=True` plus the R2 variables for Cloudflare R2, or serve `MEDIA_ROOT` yourself.
- The frontend is a SPA: configure a fallback to `index.html` for routes like `/c/:slug`, `/cards/...`.
- Shared links use `/s/<slug>` on the backend (it serves OG tags for WhatsApp previews, then redirects),
  so that path must be reachable on the public domain.
- Bundled music is synthesised royalty-free (`backend/seed/make_music.py`). Only allow user-uploaded songs
  if you are comfortable with the licensing.

## Designs
Golden Hour, Velvet Rose, and the bouquet series:
Secret Garden (PIN lock, blooming flowers, polaroids), Wildflower Notes (tap each flower for a note)
and Scratch & Keep (scratch-off cards). The flower art is original SVG in `frontend/src/templates/shared/flowers.tsx`.
The Secret Garden code is a playful lock only: it is part of the card data, so it is not real security.

Not everything is an envelope. These twelve are real 3D objects rendered with three.js (PBR materials, soft shadows,
no seals): Knock Knock (a front door, tap the knocker), Picnic Basket (undo the strap, tap each treat), Treasure Chest
(tap the lock), Party Barrel (tap three times), Gift Box (untie the bow, coupons fan out), Music Box (open the lid, a
ballerina spins), Garden Gates and The Ring Box (weddings, shared invitation layout in `shared/WeddingDetails.tsx`),
Snow Globe and Christmas Tree (Christmas), Birthday Cake (lift the dome, blow out the candles) and Balloon Bunch (pop each balloon).

### Story cards
Four designs are short stories told in several 3D scenes: Knock Knock (doorstep, hallway, living room, kitchen), Treasure Chest
(bottle, map, dig, chest), Snow Globe (globe, cabin, fireside) and Birthday Cake (party room, cake, present). `shared/three/story/ScenePlayer.tsx`
plays a list of `SceneDef`s: each scene shows a line, waits for a tap on a named part, tells the next line of the message, then offers a
button to move on. Scenes live in `shared/three/objects/` (`rooms.ts`, `beach.ts`, `cabin.ts`). The message lines come from the card's
own fields, so nothing extra to fill in. Preview any scene at `/__art/scene-hall`, `scene-living`, `scene-kitchen`, `scene-cozy`, `scene-party`, `scene-bottle`, `scene-map`, `scene-dig`, `scene-cabin`.

### 3D objects
`frontend/src/templates/shared/three/` holds the framework: `stage.tsx` (transparent WebGL canvas, studio lighting,
tap picking, an accessible tap ring over the hinted part, a still image fallback if WebGL is unavailable), `kit.ts`
(procedural textures and materials) and `objects/*.ts` (one rig per design). `art.ts` lists each design's closed state.
Thumbnails in `frontend/public/designs/*.png` are renders of those scenes. To regenerate after changing an object, run the
dev server and screenshot `/__art/<key>` on a white and a black background (alpha is recovered from the pair).

### Seals
Wax seals are only used on envelope designs (Golden Hour, Velvet Rose, Secret Garden). They live in
`frontend/src/templates/shared/seals.tsx`; senders pick one in the editor (`SealPicker`) and the choice is stored as
`sealColor`, `sealMark`, `sealInitial`. Doors, boxes, barrels and the like never get a seal.

## Adding a template
1. Create a component in `frontend/src/templates/<key>/` that takes a `content` object.
2. Register it in `frontend/src/templates/registry.ts` (lazy component, demo content, field schema).
3. Add a row to `seed_dearly.py` (name, key, token cost) and run the seed command.
4. Add a 1200x630 preview via `backend/seed/make_og.py`.

### Cinematic auto-play (story cards)
Story cards (Front Door, Treasure Chest, Snow Globe, Birthday Cake) now play on their own. The viewer taps one button on a title card (this also unlocks audio), then scenes run as a film: timed captions, camera dollies, a veil fade between scenes, Skip button and progress dots. Rendering uses bloom, vignette, warm grade and film grain (`Stage` with `cinematic`).

**Real photo backdrops.** Each `SceneDef` accepts `photo: '/scenes/<key>.jpg'`. Drop licensed or self-shot JPGs (portrait, ~1080x1920) into `frontend/public/scenes/` and pass `photo` in the scene; it replaces the gradient sky behind the 3D objects. No photos are bundled.

### Film cards (real footage)
`christmas-film` ("The Light Left On") is built from six AI-generated video clips in `frontend/public/films/christmas/` (`shot1..6.mp4` plus matching `.jpg` posters, muted, 720x1280, about 7 MB in total). The player (`templates/christmas-film/ChristmasFilm.tsx`) shows a title gate (first tap starts audio), plays the clips back to back with 1 s dissolves, times three short captions over the shots, then holds on a looping final frame. Tapping the gift reveals the written message. To make another film card, copy this template, replace the clips and edit the `LEN` array (seconds used per clip) and `captionAt`.

### Default Christmas music
Christmas cards (`christmas-film`, `snow-globe`, `christmas-tree`) play `frontend/public/audio/christmas-default.mp3` when the sender hasn't attached their own track (`defaultMusic` in `registry.ts`). The bundled file is a bright piano and sleigh-bell arrangement of the public-domain carol "Jingle Bells", about 100 seconds, looped. To use a different track, replace that file (keep the name) or change `defaultMusic` per template.

After pulling this update run `python manage.py migrate` and `python manage.py seed_dearly` once (adds the Christmas mood and the "Jingle Bells" library track). The `/demo/<design>` page no longer falls back to the first library track for designs that bring their own music.

### Pull the Cracker (`christmas-cracker`)
A landscape-first film card for phones and desktops. Assets live in `frontend/public/films/cracker/`: `idle.mp4` (looping table), `pull.mp4` (the pull and bang, 8.6 s), `table.jpg` and `after.jpg` (stills). The 16:9 picture covers wide screens and is scaled so the cracker is never cropped on a phone (blurred colours fill the rest). The viewer drags either end apart or taps "Pull the cracker"; `BANG_AT` and `END_AT` in `ChristmasCracker.tsx` time the sound and the dissolve to the aftermath. Then the joke (editable), then the message.

## Santa's Delivery (`santa-delivery`)

A 16:9 film card: the sleigh crosses the moon, lands at a cottage, and Santa leaves a gift and a wax-sealed letter. The viewer taps the seal, it cracks open, and the message appears.

- Footage lives in `frontend/public/films/santa/` (`fly`, `cottage`, `door`, `open` as `.mp4` plus `.jpg` posters). All clips are muted; the app supplies the music (Jingle Bells by default).
- The picture is fitted to any screen: it covers wide screens and is capped at 1.5x the width on phones, panning toward the seal so nothing important is cut off.
- The seal hotspot position is the `SEAL` constant in `SantaDelivery.tsx` (x 0.629, y 0.576 of the frame). If you replace `door.mp4`, update it.
- After pulling the update run `python manage.py seed_dearly` to add the template.

## Velvet Rose and Secret Garden (photo-real versions)

Both cards now use real photographs and Gemini clips instead of drawn art.

- Velvet Rose: `frontend/public/films/rose/` (`envelope.jpg`, `open.mp4`). The seal hotspot is the `SEAL` constant in `VelvetRose.tsx`. The Ace of Hearts keepsake is gone; the letter is written on `public/papers/aged-paper.jpg`.
- Secret Garden: `frontend/public/films/garden/` (`bouquet.jpg`, `letter.mp4`). The keypad lock sits over the blurred bouquet; the letter hotspot is `LETTER_AT` in `SecretGarden.tsx`. The "Flower colours" option was removed. Older saved cards keep their extra fields and simply ignore them.
- Run `python manage.py seed_dearly` to refresh the template descriptions.

## Birthday Bouquet (`birthday-bouquet`)

Images and screen motion only, no video. The sender picks a bouquet, writes a letter, adds up to 8 photos and (optionally) a YouTube link.

- Bouquets live in `frontend/public/bouquets/` and are listed in `src/templates/birthday-bouquet/bouquets.ts`. To add one, drop a 16:9 picture (bouquet centred) in that folder and add a row with its petal colours. The editor shows them as a picture grid.
- YouTube music: any watch, youtu.be, shorts or embed link works, including `?t=` start times. A small player shows in the corner (YouTube requires a visible player). Without a link the template uses the card's normal music (Sound tab).
- Run `python manage.py seed_dearly` to add the template.

## Light the Tree (`tree-lights`)

Christmas card built from two real images (`frontend/public/films/tree/dark.jpg` and `lit.jpg`), no video. The recipient opens a dim, snowy room, taps **Light the tree**, and the lit image fades in with twinkling lights, a glowing star, falling snow and Jingle Bells. Three gifts then glow under the tree: the letter on aged paper, the photos, and a wish. Photos are optional (the second gift hides without them). Demo photos only appear on `/demo/` pages.

After unzipping run `python manage.py seed_dearly` to add the template.

## Surprise! (`surprise-party`)

Birthday card built from three real images in `frontend/public/films/party/` (`dark.jpg`, `lit.jpg`, `out.jpg`, all the same camera angle), no video. The recipient enters a dark room and flips the light switch (the hotspot on the wall, or the button). The party appears with confetti and the banner reads the sender's words along the flags. They blow into the phone mic (or tap the cake) to blow out the candles, then three gifts open the letter, the photos and a surprise message. Optional YouTube music link, like Birthday Bouquet. The mic is only used to detect a blow and nothing is recorded.

After unzipping run `python manage.py seed_dearly` to add the template.


Confetti Parade, The Purrfect Question and Picnic Basket were removed. Running `python manage.py seed_dearly` deletes them from the database, or hides them if a card already uses one.

## Music

Each card has a music source, chosen in the editor's Sound tab: the design's default, a library track, a YouTube link, an uploaded song, or no music. The sender also sets a starting volume and the look of the music button (speaker, cassette or note). The recipient taps the button to open a small panel with pause/play and volume down/up/slider. YouTube links play in a small embedded player that shows inside that panel, and some videos don't allow embedding.

The button pictures are in `frontend/public/icons/music/` (`speaker.png`, `cassette-closed.png`, `cassette-open.png`, `note.png`, transparent). Replace a file to change the look; if one is missing the app draws a simple icon instead. Run `python manage.py migrate` after unzipping.

## Sound effects

There are none. Cards play only their music and a voice note. `frontend/src/templates/shared/sfx.ts` is an empty stub so the old calls in the card files do nothing.

## Landing page

`/` is a night scene built from seven pictures in `frontend/public/landing/`: the desk (`desk.webp`), a sealed and an opened envelope
(`env-closed.webp`, `env-open.webp`, same size so they swap in place), a radio, a bouquet, a postbox and a sheet of loose petals
(`petals.png` with the position of every petal in `petals.json`).

- **Hero** (`pages/home/Hero.tsx`): a pool of lamp light follows the pointer. Press the wax seal and the letter opens, flowers burst out, and the headline writes itself.
- **Radio** (`pages/home/Radio.tsx`): turn the dial, tap it, or use the knobs or the station buttons. Each station is a design category and shows three of its designs. Sound is off until the visitor turns it on, and only the Christmas station has a tune.
- **Post box** (`pages/home/Postbox.tsx`): drag the letter into the box, or click it.
- To change a picture, replace the file with one of the same shape. If you change the radio, update `DIAL` at the top of `Radio.tsx` (where the dial sits, as fractions of the radio's width).
- `/designs?category=wedding` opens the designs page on one category.
- **Categories are made in Admin → Categories** (add, rename, reorder, hide, delete). The Designs page shows them as plain buttons, a button only appears once it has a shown design, and each card's category is chosen in Admin → Cards. The home page radio stations still use the slugs `birthday`, `love`, `flowers`, `wedding`, `surprise` and `christmas`.

## Night-desk style (all pages)

Every page shares the landing page's look: a dark page, content on aged-paper sheets, Cormorant italic headings and Caveat notes. The building blocks are in `frontend/src/components/Night.tsx` (`NightPage`, `Backdrop`, `Paper`, `PageTitle`) and the `.paper-sheet` rule in `index.css`. Extra images in `frontend/public/landing/`: `key`, `token`, `tag`, `wax` (cutouts) and `bg-pigeon`, `bg-tokens`, `bg-drawer`, `bg-sketch` (backdrops).

## Favourites

People can heart a design (list, design page). `GET /api/favorites/` returns the hearted keys; `PUT`/`DELETE /api/favorites/<key>/` add and remove. The heart beside the search box on the Designs page shows only favourites. Run `python manage.py migrate` after updating.

## Admin page

Staff accounts (`is_staff=True`, set in Django admin or the shell) see an **Admin** link in the header, which opens `/admin` on the frontend (not Django's own `/admin/` on the backend host).

- **Cards**: show or hide each design, switch its sound on or off, pick its default song and icon (speaker, cassette, note), set its token price. Hidden designs leave the Designs page; cards already made keep working. With sound off, the card plays nothing and the editor hides "Music and voice".
- **Audio**: upload songs, set a token cost per song (0 = free; charged once when the card is published), switch songs on or off, and set the voice-note and own-song add-on prices.
- **Bundles**: create, edit, hide or delete the token bundles people buy (tokens, KES price charged, USD price shown abroad). A bundle that has been bought can only be switched off. There are no subscriptions: people buy a bundle, and buy another when they run out.

After pulling these changes run `python manage.py migrate`.

## Shake Globe (`shake-globe`)

A realistic glass snow globe. The photo is `frontend/public/globe/globe.webp` (glass reflections and the walnut base cut out as a transparent PNG-style overlay); the night scene (cabin, Christmas tree or snowman) and the snow are drawn behind it in `templates/shake-globe`. Tap or drag the globe, press Enter, or shake a phone (iPhones ask for motion permission on the first tap) and the snow swirls and settles; the words appear in the globe and the letter opens below. Run `python manage.py seed_dearly` to add the design. Its thumbnail is `public/designs/shake-globe.png`.

## Music Box (`music-box`)

Rebuilt around three photos in `frontend/public/music-box/` (`closed.webp`, `open.webp` with the keys removed, and `key01..12.webp`, one transparent sprite per brass key). `templates/music-box/MusicBox.tsx` holds the key positions (photo pixels); the sound is a small Web Audio synth in `notes.ts` (twelve notes, C5 to G6, plus Brahms' Lullaby for the "Play me a lullaby" button). Pressing a key sinks it and brings up the next line on the velvet lining (never faster than one line every 2.6 seconds), and the final title arrives after the last line. Existing cards keep working; the old `wood` setting is ignored. Run `python manage.py seed_dearly` to refresh the card text.

## Gift Box and Birthday Cake (photo versions)

Both designs are now built from real photos, cut into transparent layers in `frontend/public/gift-box/` and `frontend/public/birthday-cake/`.

- **Gift Box** (`gift-box`): tap the bow and it comes undone, the lid lifts away, and the coupons rise out of the tissue. The letter and coupon list follow below. The box is rose pink with a gold bow, so the colour options were removed from the editor.
- **Birthday Cake** (`birthday-cake`): tap the glass dome to lift it, make a wish, then tap each flame to blow it out. The first slice is cut and "Read your message" opens the letter and wishes. The cake is fixed (pink, 5 candles), so the flavour and candle options were removed.

## Treasure Chest (photo story)

The treasure chest is now a photo story in `frontend/public/treasure/`: beach at sunset, tap to unroll the map, tap the X, dig three times, the hole glows, then the chest. Tap the padlock to unlock it, the lid opens, and each "treasure" line rises out with a gold coin, pearls, ruby, emerald, ring or goblet. Last comes the sealed scroll that opens the letter. It uses the existing fields (title, hint, scroll text, treasures). Up to 6 treasures play in the chest; all of them are listed under the letter.

## Vintage Radio (`vintage-radio`)
A walnut radio built from photos in `frontend/public/pack/vintage-radio/`. The left knob sets the volume (tap it to switch the radio on or off) and the right knob tunes the dial. The two push buttons jump to the music station and the voice-note station. Between stations you hear generated static. The music is the card's song and the voice note is the one recorded or uploaded in the voice step. The radio plays its own audio, so it does not use the shared audio dock. Limits: YouTube music is not supported (that station stays silent), and with no voice note the second station is only static. The messages appear as notes under the radio, which stays pinned at the top.

## Party Barrel (`party-barrel`)
Built from photos in `frontend/public/pack/party-barrel/` (code in `frontend/src/cards/party-barrel/`). The room (`plate.webp`, the wall and floor with the barrel removed, repeated sideways) is one layer and the barrel (`barrel.webp`) is its own cut-out, so only the barrel shakes. `lid.webp` sits exactly over the opening until it flies off. `burst.webp` is the confetti burst, the `i_*.webp` files are the balloons, gift, hat, party horn and streamers, and `room.webp` is the backdrop behind the letter. Everything is placed in "plate units" and scaled to fit the screen, so nothing is cropped on a phone or a wide desktop. Tap three times: the barrel rattles harder each time, the lid flies off, the balloons rise above it and the gift, hat, horn and streamers land on the floor. The palette setting only colours the age badge and the wish chips.

## Users tab (admin)

Admin page → **Users** lists everyone who has signed up, shows who is online now (active in the last 5 minutes), and lets staff open a person to **give tokens, take some back or clear them**. Staff-only API: `GET /api/admin/users/`, `GET /api/admin/users/<id>/`, `POST /api/admin/users/<id>/tokens/` (`action`: add, remove or clear, plus `amount`). Adds `User.last_seen`, so run `python manage.py migrate` after unzipping.

## Prices by country (KES in Kenya, USD elsewhere)

Everyone is **charged in KES** (the only currency the Paystack account takes). Visitors outside Kenya are *shown* the USD price, with "Charged as KES X at checkout" under it. Their bank converts the KES charge.

- Set the KES price (charged) and the USD price (shown abroad) on each bundle in Admin → Bundles. If a USD price is empty it is worked out from `USD_KES_RATE` (default 129) in `backend/.env`.
- Country comes from the host's country header (Cloudflare's `CF-IPCountry`, plus CloudFront, Vercel and similar). If the host sends none, the app's browser time zone is used (Africa/Nairobi means Kenya). Unknown means USD.
- `GET /api/wallet/region/` returns `{country, currency}`. Payments store what the customer saw (`shown_amount`, `shown_currency`) and `country`.
- Run `python manage.py migrate`.
- To get the country header on Render, put the site behind Cloudflare (orange cloud on). Without it the time-zone fallback is used.

## Accounts: forgot password, change password, delete account, suspend

- **Forgot password:** `/forgot-password` emails a one-hour link to `/reset-password`. The answer is the same whether or not the email has an account. Suspended accounts get no email. Limit: 10 requests an hour per IP.
- **Email through Brevo:** in `backend/.env` set `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` (the **support** sender, used for admin emails and notices) and `BREVO_SENDER_NAME`. For password resets and other account mail set `BREVO_ACCOUNTS_EMAIL` (and optionally `BREVO_ACCOUNTS_NAME`), a second sender such as `accounts@yourdomain.com`; if it is empty, the support sender is used. Both addresses must be verified in Brevo → Senders. It uses Brevo's HTTPS API, so it works on hosts that block SMTP. Without a key, nothing is sent and the link is printed in the server log (handy for local testing). Also make sure `FRONTEND_URL` is your real site, since it is used in the email link.
- **Account page** (`/account`): change password, and delete the account (password plus a tick box). Deleting removes cards, uploaded files (also from R2), tokens, plans and favourites. Admin accounts can't delete themselves there.
- **Admin → Users:** *Suspend / Reactivate* (suspended people are logged out and can't log in, and are told why) and *Delete permanently* (type their email to confirm). You can't suspend or delete yourself, and only a superuser can touch another admin. New "Suspended" filter and count.
- **Payments are kept** when an account is deleted: the row stays with the email saved on it (`Payment.user_email`). Run `python manage.py migrate`.

## Tokens expire after 30 days

Every batch of tokens (bought, a welcome gift, a refund, an admin grant) runs out `TOKEN_EXPIRY_DAYS` (default 30, set in `backend/.env`) after it was given. Spending always uses the batch that expires first. Expired tokens are taken off the wallet and show in the history as "Expired". It happens automatically when a wallet is opened or the admin Users list loads, so no scheduler is needed; `python manage.py expire_tokens` is there if you prefer a daily cron. The wallet page shows when the next tokens expire. Tokens people already hold when you deploy get 30 days from that day. Run `python manage.py migrate`.


## Plans were removed

There are no subscriptions any more, only token bundles. People buy a bundle and buy another when their tokens run out. `python manage.py migrate` drops the old plan tables; past payments keep their label (for example "Monthly plan") in the payment history.

## Support email (Admin → Settings)

The email in the footer (and on the "still waiting for payment" message) is no longer fixed in the code. Set it in Admin → **Settings**. Leave it empty to show none. It is empty after this update until you set it. Run `python manage.py migrate`. (`BREVO_SENDER_EMAIL` in `.env` is separate: it is the support sender, and `BREVO_ACCOUNTS_EMAIL` is the one password-reset emails come from. Both must be verified in Brevo.)

## SEO, search engines and link previews
The app is a single-page React app, so `pnpm build` ends with `node scripts/prerender.mjs`. It writes a real HTML page (title, description, canonical link, Open Graph and Twitter tags, JSON-LD and readable content with links) for `/`, `/designs`, every `/designs/<key>` and `/terms`, plus `sitemap.xml` and `robots.txt`. React replaces the static content when the page loads.

- Set `VITE_SITE_URL` (your public address, no trailing slash) before building. Without it the sitemap and canonical links are skipped.
- The build reads the designs and Terms from the API, so the backend must be running and reachable at build time (`PRERENDER_API_URL`, or `VITE_API_URL`). If it is not, the build still finishes but the design pages are left out and says so.
- Rebuild and redeploy after you add designs or edit the Terms, so the sitemap and static pages stay current. Visitors always see the live Terms.
- Private pages (`/cards`, `/wallet`, `/admin`, `/account`, shared card links `/c/...`) are marked `noindex` and listed as disallowed in `robots.txt`.
- Submit `<VITE_SITE_URL>/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

## Terms and Conditions (Admin → Terms)
`/terms` shows text that admins edit in **Admin → Terms**, with a live preview. Use `#` for headings, `-` for bullet points, `**bold**` and `[text](https://link)`. `{{support_email}}` becomes the support email from Admin → Settings. Until you save your own text, a starter version is shown. It is a general template, not legal advice: have a lawyer review it, and change the governing-law line (it says Kenya). After pulling this update run `python manage.py migrate`.

## Landing page sample (Admin → Settings)
The "Open a sample" button on the home page opens the design you choose in **Admin → Settings → Landing page sample**. Hidden designs fall back to Velvet Rose. After pulling this update run `python manage.py migrate`.

## Card durations and the dollar rate (Admin)
- **Admin → Durations**: the lengths of time a card can stay live (for example 3 days, 1 week, 1 month, 3 months) and the tokens each costs. Four starters are added by `migrate`; edit, add or switch them off. People pick one when they first publish, and the cost is added to the design's price (set a design's cost to 0 in Cards if time should be the only price).
- When time runs out the share link shows "This card has expired" (HTTP 410) and the owner sees "Expired. Renew" in My cards. **Renew / Add time** (`POST /api/cards/<slug>/extend/`) charges tokens and adds the time to whatever is left. Cards published before this update never expire.
- **Admin → Settings → US dollar rate**: KES per USD, used for any bundle with no USD price typed. The `USD_KES_RATE` env value is only the first value.
- Run `python manage.py migrate` after unzipping.

## Paying in a popup
Buying tokens now opens Paystack's checkout as a popup over the Tokens page (no redirect). It is opened with the access code the server already gets from Paystack, so only `PAYSTACK_SECRET_KEY` is needed. When the popup reports success the page asks the server to confirm the payment with Paystack, then shows "tokens added" with a button back to the card being edited. If the popup script cannot load (blocked or offline), it falls back to the old full-page Paystack checkout, and `/wallet/return` still handles that case. Keep the webhook set up in Paystack so a payment is credited even if the person closes the tab.

## Payment methods by country
When a payment starts, the server tells Paystack which ways to pay to offer (`channels`): **M-Pesa/mobile money and card in Kenya, card only everywhere else**. The country comes from the same signal as the prices (Cloudflare's `CF-IPCountry` header, else the browser time zone), so people shown KES get M-Pesa and people shown USD get the card form. Overseas cards are charged in KES, and your Paystack account must allow international cards for that to work.

## Continue with Google (log in and sign up)
Log in and Create account show Google's "Continue with Google" button once `GOOGLE_CLIENT_ID` is set in `backend/.env` (no secret is needed). Setup:
1. Google Cloud Console → create or pick a project → **APIs & Services → OAuth consent screen** (External; app name, support email, add your domain; publish the app so anyone can sign in).
2. **Credentials → Create credentials → OAuth client ID → Web application**. Under **Authorized JavaScript origins** add your site address (for example `https://gigglesmail.com`, and `http://localhost:5173` for local work). No redirect URI is needed.
3. Copy the Client ID into `GOOGLE_CLIENT_ID` on the backend and restart it. Leave it empty to hide the button.
- The browser sends Google's signed token to `POST /api/auth/google/`; the server checks it with Google (`google-auth`, so run `pip install -r requirements.txt`) and only accepts verified emails. A new email creates an account (with the welcome tokens); an existing email logs into that account, so nobody ends up with two. Suspended accounts are refused.
- People who only use Google have no password: the Account page explains this, and they delete their account by typing their email. "Forgot your password?" lets them add a password later.

## Security and SEO review (December 2026)
Details for deploying are in `docs/DEPLOY_CLOUDFLARE.md`. What changed:
- **Production safety:** `DEBUG` now defaults to off, and with it off the server will not start with a weak `SECRET_KEY`. It also forces HTTPS, secure cookies and HSTS. Set `DEBUG=true` in your local `backend/.env` (the example file does).
- **Rate limits** now apply to every request (they were only on sign-in before), and tell visitors apart through Cloudflare's `CF-Connecting-IP`.
- **Sessions:** access tokens last 30 minutes. Logging out cancels the refresh token. Changing or resetting a password signs out every other device (`token_blacklist` app, so run `python manage.py migrate`).
- **Uploads:** voice notes and music are checked by their real file contents, not just the name.
- **Password reset links** are never written to production logs. The Django admin address can be changed with `ADMIN_URL`.
- **Frontend:** `react-router-dom` upgraded to 7.x (fixes a high-severity advisory); the YouTube player message is sent only to YouTube.
- **SEO:** pages are written as `designs.html` and so on, so Cloudflare serves them at `/designs` without a trailing slash. Descriptions are trimmed to what search engines show, share-link pages (`/s/...`) are `noindex`, and addresses without their own page no longer flash the home text.

## Deployment

Step by step: `docs/DEPLOYMENT.md` (Render backend, Cloudflare Pages frontend). Files for it: `render.yaml`, `backend/build.sh`, `backend/.python-version`, `frontend/.node-version`, `docs/DEPLOY_CLOUDFLARE.md`. `python manage.py ensure_admin` turns the account in `ADMIN_EMAIL` into an admin (used on Render, which has no shell on the free plan).

## Slim zips and the cards backup

The cards (card source and card media) are large and rarely change, so they are kept in a separate zip, `gigglesmail-cards-backup.zip` (see `RESTORE.txt` inside). The project zip you receive from now on holds everything else (backend, frontend code, docs, deploy files) and leaves out:

- card media: `frontend/public/{audio,birthday-cake,bouquets,films,gift-box,globe,icons,landing,music-box,pack,papers,qr-frames,thumbs,treasure}` (the logo files in `public/brand`, `og-default.png` and the link-preview images in `backend/static/og` are part of the project zip)
- card folders: `frontend/src/cards/` and every card folder in `frontend/src/templates/` (the shared files `registry.ts`, `packs.ts`, `CardRenderer.tsx` and `shared/` are included)
- `backend/seed/` (the seed music)

Git does not get the card media either: the root `.gitignore` leaves it out (it lives in R2), while the card source code is pushed. See `docs/DEPLOYMENT.md`, section 0.

Unzip the project zip over your `D:\Dearly` folder and your cards stay as they are. A new card arrives as its own small card-pack zip, as before. To start from scratch (a new computer, or deploying from a clean copy), unzip the project zip first and the cards backup over it.

## Custom design requests

A customer sends a request on `/custom` with a WhatsApp number or username. It is saved (admin page, Requests tab: status, quote, private notes, tap a number to open WhatsApp) and emailed to the support email set in Admin > Settings through Brevo. With no support email set the request is still saved but nothing is emailed. Run `python manage.py migrate` once (migration 0013 renames the old `phone` field to `contact`).

## Emails from the admin page

Admin > Emails sends a message to everyone, or to people you pick by name or email. Each person gets their own copy through Brevo (nobody sees other addresses), replies go to the support email, `{name}` becomes their first name, and suspended accounts are skipped. A "Send a test to me" button sends only to you first. What was sent and how many arrived or failed is listed under the form. Run `python manage.py migrate` (accounts 0003).

## Design tiles on the designs page

Every design that has a picture in `frontend/public/thumbs/<key>.png` (all object cards and all card packs) is shown edge to edge across its tile, with the name over a soft fade at the bottom. Nothing needs registering: a new card gets this automatically. For the best result make the thumbnail square (640x640), paint the background in, and keep the subject out of the bottom third where the name sits. `pnpm card:check` points out thumbnails that are not square. Designs drawn in code with no thumbnail (the envelope and bouquet cards) keep the tinted-square layout.

## Branded emails

Every email (password reset, admin emails, custom-request notices) uses one layout, `backend/accounts/email_layout.py`: the Giggles mail logo on a cream header, a white card, and small print underneath. The logo is `frontend/public/brand/email-logo.png`, loaded from `FRONTEND_URL`, so make sure `FRONTEND_URL` is your real site on Render (images in emails need a full web address and do not show from `localhost`). The logo is a PNG on cream because Gmail does not show SVG and dark mode can hide navy lettering on a transparent image. New emails should call `wrap(...)` from that file so they match.

## What a deploy does to your data

`migrate` runs on every deploy and adds any starter **designs** that are missing. It adds the starter **bundles and music only on a brand-new database**, so bundles you rename or delete and tracks you remove in the admin stay that way. If that step fails (for example R2 is not set up yet) the deploy still finishes and a warning is logged; run `python manage.py seed_dearly --missing-only` once storage works.

## Rate limits and visitor addresses

Rate limits tell visitors apart by address. With the API on **DNS only** (grey cloud, the default), the app uses the address Render's edge adds, which a visitor cannot fake. If you ever turn the Cloudflare proxy on for `api`, also set `BEHIND_CLOUDFLARE=true` on Render so the real visitor address is read from Cloudflare's header; with the proxy on and this left `false`, every visitor would look like one of Cloudflare's addresses.

## Why `media-folders.json` exists

Your media folders (`thumbs`, `pack`, `landing`, …) are not in git, so Cloudflare's build has no such folders in `public/`. The build still has to point those paths at R2, so it reads the folder names from `frontend/media-folders.json`. `pnpm assets:upload` keeps that file up to date: if it says "Updated media-folders.json", commit and push the file. Without it the site asks for pictures on your own domain and shows broken images.

## Privacy Policy

The page at `/privacy` is edited in **Admin → Privacy**, the same way as the Terms (live preview, "Restore starter text", and `{{support_email}}` fills in your support email). Until you save your own text, a starter policy written from what the app does is shown. It is also written into the static pages for search engines and the sitemap at build time, so after editing it, rebuild the site (Cloudflare Pages → Deployments, or your deploy hook). Run `python manage.py migrate` after updating (cards 0014 adds the two fields).
