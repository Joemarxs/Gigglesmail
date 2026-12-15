# Adding a new card

A card is one folder. You do not edit the registry, the seed file, the stamp colours or the README.

```
frontend/
  src/cards/<name>/
    card.json        the card's details, the editor form and the sample words
    Card.tsx         what the person sees
  public/pack/<name>/   the card's pictures, sounds and video (these go to R2)
  public/thumbs/<name>.png   the 640x640 tile on the Designs page
```

## The quick way (what Claude sends you)

Every new card arrives as one small zip, `<name>-card.zip`, laid out exactly like the folders above.

1. Unzip it inside `frontend/` (it merges, nothing existing is overwritten).
2. `pnpm assets:upload` sends the card's pictures to R2 (only what is new).
3. Deploy the frontend.
4. Open `/admin`, then Cards. A banner says "1 new card found". Press **Add to the catalogue**.

That is all. Nobody has to download the whole project again.

## The do-it-yourself way

```
pnpm card:new paper-lantern      # creates src/cards/paper-lantern/ with a working starter
pnpm dev                         # then open http://localhost:5173/demo/paper-lantern
pnpm card:check                  # checks the card.json, the form fields, the sample words, the thumbnail
```

### card.json

| Key | What it is |
| --- | --- |
| `name`, `tagline`, `description` | Shown on the Designs page |
| `category` | The lowercase slug of a category from Admin → Categories (for example `birthday`, `love`, `baby-shower`). If that category does not exist yet, the card is added with no category and shows under All until you pick one in Admin → Cards |
| `price` | Starting price in Kenyan shillings (optional, 150 if left out). Set the real price later in Admin → Cards; Admin changes are never overwritten. Older packs with `tokenCost` still work (it becomes tokenCost × 50) |
| `accent`, `paper` | Hex colours for the catalogue tile |
| `objectInk` | Colour of the card name drawn over its thumbnail |
| `opensWith` | Shown in the editor: which tap starts the music |
| `defaultMusic` | Optional, a path in `public/` such as `/audio/christmas-default.mp3` |
| `sections` | The form people fill in. Field kinds: text, textarea, textList, objectList, select, choice, toggle, photos, seal |
| `demo` | Sample words. Every field key must have a value here |

Use `"help": "$markup"` on a field to show the standard "wrap words in stars" hint.

### Card.tsx

- Default-export a component that takes `{ content }`. The keys in `content` are the field keys from `card.json`.
- Import shared things with `@/`: `@/templates/shared/audio` (music and voice note), `@/templates/shared/RichText`, `@/templates/shared/Confetti`.
- Write picture paths as plain strings: `'/pack/<name>/art.webp'`. In production the build points them at R2 for you.
- Voice note and music: `const audio = useCardAudio()`, then `audio.start()` on the first tap and render `<AudioDock />`.
  A card that wants to run its own sound (like the Vintage Radio) uses `audio.musicUrl` and `audio.voiceUrl`.

### Keep folder names unique

Folders inside `public/` must not share a name with a page address (`/designs`, `/cards`, `/wallet`...). The build stops with a clear message if they do. Card media always goes under `public/pack/<name>/`, so this never comes up.

## Rules the checks enforce

- `pnpm card:check` and `pnpm assets:check` run before every `pnpm build`, so a typo or a missing picture fails on your computer, not on the live site.
- A card with a problem in `card.json` is skipped in the app and an error is printed in the browser console.
