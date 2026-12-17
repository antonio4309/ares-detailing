# ARES Detailing

An original Ares what-if brand: a car-detailing concept site that
follows the reel Ant sent screen by screen — full-screen dirty SUV
that washes clean as you scroll, close-up chapters, finished car
with a right-side booking panel, welcome-back screen, then a leads
dashboard, with sample packages after. Layout, motion and screen
order match the reel as closely as possible (Ant: "make sure web is
exactly the same"); branding, images and copy are Ares-original,
with short stage labels paraphrased.

**Status: local only. Not deployed.** GitHub + Vercel production need
Ant's explicit say-so (see "Deploy, when Ant says go" below).

## Run it

Static site, no build step. From this folder:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000

Deep-link a wash state for screenshots/demos: `index.html?wash=50`
(0 = dirty, 100 = clean).

## Files

- `index.html` — page structure and copy
- `styles.css` — design tokens and all styling
- `app.js` — scroll-video frame scrub, slider, validation, demo leads
- `assets/` — four generated images (hero SUV, foam, polishing, interior)
- `assets/frames/` — 72 WebP frames (1280×720, 4.67 MB total)
  extracted from the generated wash video; the hero canvas scrubs
  through them on scroll (see TEACH.md section 2)
- `TEACH.md` — the step-by-step lesson: how it works, how to rebuild
  it, prompts to reuse, checks, and honest limits
- `screenshots/` — verification screenshots from the build

## Honesty rules baked in

- Package prices are labelled **sample** everywhere they appear.
- The booking form is a **demo**: it saves to the visitor's browser
  (`localStorage`) only. No booking is made, no text is sent, and the
  page says so before and after submitting.
- No invented reviews, ratings, address, phone number, hours or
  customer counts.

## Deploy, when Ant says go

Vercel's team scope (`antonio4309s-projects`) is not authorised for
direct deploy from the connector, so the proven route from Ares
Coffee / ARES Warrior is:

1. Create a public GitHub repo (e.g. `antonio4309/ares-detailing`)
   and push this folder.
2. In the Vercel dashboard, import that repo (Hobby, preset Other,
   root `./`, no env vars) — first import creates the production
   deployment, so this step is Ant's call.
3. Verify the live URL loads and the wash/booking work before
   calling it live. GitHub `main` auto-deploys after that.
