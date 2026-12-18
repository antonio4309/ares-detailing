# TEACH — How the ARES Detailing site works

For Ant and CEO Ares. Ant asked for the web to be "exactly the same"
as the reel, so this version follows the reel's **layout, motion,
screen order and flow** as closely as possible — with ARES branding,
our own generated images, and original copy in Ares voice. The reel
creator's branding, images and long copy are not copied; short stage
labels are paraphrased with the same meaning, in the same order.

## 1. Chapter-by-chapter: reel sequence → this site

| # | Reel screen | This site | How it is done |
|---|---|---|---|
| 1 | Full-screen dirty SUV, huge headline, "scroll to wash it" cue; scrolling washes it into a pristine black SUV | "ARRIVE FILTHY." over a full-bleed dirty SUV, scroll cue at bottom centre, minimal nav; scrolling plays the wash (foam, rinse) and the headline flips to "LEAVE GLOSSY." at the end | Sticky stage in a 300vh track; scroll scrubs a generated wash video extracted to frames on a canvas; see section 2 |
| 2 | Close-up stage, huge headline meaning "look closer" | "GET CLOSER." over the foam/wheel close-up, full screen | `.chapter` = 100svh, image slowly zooms out on scroll (`data-zoom`, transform only) |
| 3 | Polishing stage, huge headline meaning "swirls out, glass on" | "SEE THE SCRATCH." over a scratched, swirled panel under inspection light; scrolling brings the polisher in, buffs the scratch out and flips the headline to "SWIRLS GONE. MIRROR ON." | Second scroll-video chapter, same system as chapter 1: sticky stage in a 260vh track, 60 frames scrubbed on canvas; see section 2 |
| 4 | Finished car, huge headline meaning "keys back, jaw drops", booking panel on the **right** over the car, success state | "KEYS BACK. HEADS TURN." left, booking panel anchored right over the glossy SUV; submit swaps the panel to a success state ("Demo booking saved.") with a button onward | Panel is absolutely positioned right on desktop, a bottom sheet on mobile; form validates, saves to `localStorage`, success replaces the form in the same panel |
| 5 | Login / welcome-back screen | "GOOD TO SEE YOU AGAIN." card over the interior shot, one tap to enter, clearly a demo entrance with no password | Full-screen section, centred card; no fake credential fields |
| 6 | LEADS dashboard listing customer inquiries | Dashboard shell: sidebar (Leads / Booking / Packages), "LEADS" head, count, table-style rows with a "New demo" status chip and Delete | Leads render from `localStorage`; empty state when none |
| 7 | — (not in the reel) | Packages after the sequence, still dark so the cinematic flow is not broken; sample prices labelled; choosing one fills the booking panel | Dark cards; `data-package` links set the panel's select |

## 2. The scroll-video car, in plain words

**Why the reel looks 3D:** it is not a 3D model. The creator's bio
says Claude + Higgsfield — the car is an **AI-generated video**, and
the website scrubs through that video as you scroll. Your scroll
wheel becomes the video's playhead, forwards and backwards. Camera
movement, foam, water and reflections are all baked into the video,
which is why it looks real. This site now does exactly that.

The pipeline, three steps:

1. **Generate the video.** One 10-second clip, locked camera
   position drifting slowly closer: dirty SUV → foam cannon covers
   it → pressure rinse → glossy clean. No people, no text, no logos,
   no badges, same car and bay throughout. Reusable prompt in
   section 5.
2. **Extract frames.** Browsers cannot scrub an MP4 smoothly, so
   ffmpeg turns the video into stills:

   ```sh
   ffmpeg -i ares-detailing-scroll-wash.mp4 \
     -vf "fps=36/5,scale=1280:-2" \
     -c:v libwebp -quality 48 -compression_level 6 \
     assets/frames/frame-%03d.webp
   ```

   That is **72 frames at 1280×720, 4.67 MB total** (~65 KB each).
   The maths: 10s at the full 24fps would be 240 frames and far too
   heavy; 72 frames over a 300vh scroll is one frame per ~25px of
   scroll on desktop, which reads smooth, and WebP quality 48 is
   where artefacts stay invisible under the headline and shade.
   First tries at quality 62 / 80 frames came to 6.0 MB — over the
   ~5 MB budget for mobile data, so frame count and quality came
   down, not the resolution.
3. **Scrub on canvas.** The hero section (`.wash-track`) is 300vh
   tall, the stage inside is `position:sticky`, and scroll progress
   through the track maps to a frame index:

   ```js
   const travel = track.offsetHeight - window.innerHeight;
   target = -track.getBoundingClientRect().top / travel; // 0..1
   frameIndex = Math.round(target * (FRAME_COUNT - 1));
   ```

   Two details make it feel like the reel instead of a slideshow:
   **lerp smoothing** (the drawn value eases toward the scroll
   target each animation frame, `display += (target-display)*0.16`)
   and **cover-crop drawing** (the frame is cropped to fill the
   screen like `object-fit:cover`, focal point biased to the car's
   front half on portrait phones so the crop still reads as a car).

**Loading, honestly:** 4.67 MB of frames must never block the first
screen. The clean final frame is a normal `<img>` poster under the
canvas — it is what no-JS visitors see, and it covers the hero
until frame 1 arrives, so the screen is never blank. Frames then
preload progressively (first + last, then every 6th, then the
rest, six at a time) and drawing always uses the **nearest loaded
frame**, so on a slow connection the scrub works immediately at
lower frame density and sharpens as frames land. `Save-Data`
visitors only get every 3rd frame.

**The slider stays, but discreet.** A small "Wash" range control
bottom-left drives the same progress number for keyboard, mobile
and reduced-motion visitors; the booking button is reachable from
screen one either way. Under `prefers-reduced-motion` the tall
track collapses to one screen showing the clean final frame, and
the slider scrubs the frames without any scroll-jacking. Stage
lines change with progress (grime → foam → rinse → clean) and the
headline flips to "LEAVE GLOSSY." at 92% — the reel's payoff.

**Second scroll-video chapter (added 18 Dec 2026): the scratch.**
Ant asked for a close-up where you see a scratch and a polishing
machine fixes it, so chapter 3 now reuses the exact same method
instead of a static image. A second generated 10s clip — obvious
diagonal scratch + swirls under an inspection light → polisher
enters and buffs, scratch disappearing behind the pad → mirror
paint with sharp blue/white reflections — extracted the same way:

```sh
ffmpeg -i ares-detailing-scratch-polish.mp4 \
  -vf fps=6 -c:v libwebp -quality 48 -compression_level 6 \
  assets/polish-frames/polish-%03d.webp
```

That is **60 frames at 1280×720, 1.10 MB total** (~18 KB each —
dark close-up paint compresses far better than the full-car wash,
so 6fps is plenty smooth and light). The scrub code is now one
shared `createScrubber()` factory in `app.js`; each chapter is a
config (track, canvas, frame folder/count, headline + stage-line
stages, portrait focal point, deep-link param `?wash=` /
`?polish=`). Differences that matter: the polish track is 260vh
(a close-up needs less travel than the full wash), its portrait
focal point sits right of centre (0.56) so the scratch crossing
and the pad both survive the phone crop, its frames only start
preloading as the chapter approaches (`IntersectionObserver`,
1200px ahead) so they never compete with the hero, and its poster
/ no-JS / reduced-motion frame is the mirror final frame with the
"SWIRLS GONE. MIRROR ON." headline. Headlines track the story:
"SEE THE SCRATCH." → "MACHINE ON. SWIRLS OFF." at 22% → "SWIRLS
GONE. MIRROR ON." at 85%. Same honest rules: `Save-Data` gets
every 3rd frame, nearest-loaded drawing, slider scrubs under
reduced motion. Lesson: once the scrubber exists, a new chapter
is one video + one frame extraction + one config block.

## 3. Booking, welcome, leads — honestly

The panel validates in the browser (name, car, package with sample
prices in the options, date not in the past, phone shape), errors
under each field. On submit it saves the lead to `localStorage`,
swaps the panel to the success state, and the lead appears in the
dashboard after the welcome screen — the reel's exact flow.

It is a **demo**, and the page says so in the panel, the success
state, the welcome card and the dashboard. Nothing leaves the
browser. The reel's caption claimed the customer gets a text and the
business sees the lead — a static page **cannot** do that. A real
version needs:

1. **A backend endpoint** (e.g. a Vercel serverless function)
   receiving the form POST, validating again server-side.
2. **A database** (e.g. Postgres/Supabase) so the dashboard shows
   leads on any device, behind a real login — replacing the demo
   welcome screen.
3. **An SMS provider** (e.g. Twilio): paid account, sender number,
   per-message cost, consent wording under UK rules.
4. **Spam protection** (rate limiting / captcha) before a public
   form writes to a database or sends texts.

Until those exist, never print "Booked" or "Text sent" as if real.
That is the fake-send trap.

## 4. Build steps, in the order they happened

1. **Read the reference for its sequence**, screen by screen, and
   write the mapping table (section 1) before touching code. Match
   layout/motion/order; paraphrase labels; ban its branding, images
   and long copy.
2. **Brand tokens first** (`:root`): ink `#1C1E25`, blue `#2857EC`,
   cream `#F3EFE6`, angular slash motif, condensed display type for
   the huge headlines.
3. **Generate original images** (foam close-up, polishing, interior,
   finished car) and the **wash video**, all with "no badges, no
   logos, no text, no people". Frame-check the video (dirty, foam,
   rinse, clean) before extracting anything.
4. **Chapter 1 first**: extract frames (72 WebP, ~4.7 MB), track,
   sticky stage, canvas scrub with lerp, poster fallback, headline
   swap, discreet slider, reduced-motion path.
5. **Chapters 2–3**: full-screen close-ups, huge headlines, slow
   scroll zoom.
6. **Chapter 4**: finished car + right booking panel (bottom sheet
   on mobile), validation, success swap inside the panel.
7. **Chapters 5–6**: welcome card (one tap, no fake login), leads
   dashboard shell with sidebar, status chips, delete, empty state.
8. **Packages last**, dark, sample prices labelled, shortcuts fill
   the panel.
9. **Verify by looking**: screenshot every chapter desktop and
   mobile, read them against the reel sequence, fix faults, test
   the booking flow into leads, check console and overflow.
10. **Stop before deploy.** Production is Ant's explicit call.

## 5. Prompts to reuse

Build prompt pattern for CEO Ares:

> Rebuild this reference as an original ARES [trade] site: match its
> layout, motion, screen order and flow as closely as possible, with
> ARES branding, our own generated images and original copy —
> paraphrase short labels, never copy branding, images or long copy.
> Brand tokens: ink #1C1E25, blue #2857EC, cream #F3EFE6. Sample
> prices labelled SAMPLE. Any form is a demo that says nothing is
> sent. Screenshot every screen desktop and mobile and look at them
> against the reference before reporting done. Do not deploy.

Scroll-video prompts, if rebuilding from zero. Video first:

> Photorealistic 10-second video, one locked shot slowly pushing in:
> a dirty black SUV with no badges or logos in a dark detailing bay
> with blue LED strip lights. A foam cannon covers the car in thick
> white foam, then a pressure washer rinses it clean to a glossy
> mirror finish. Same car, same bay, same camera throughout. No
> people, no hands, no text, no logos, no licence plate text.

Then the scrub:

> Sticky hero in a 300vh track. Extract the wash video to ~72 WebP
> frames at 1280 wide (ffmpeg fps filter, quality ~48, total under
> 5 MB). Draw frames on a full-screen canvas with cover-crop;
> scroll progress maps to frame index; lerp the drawn value toward
> the scroll target in requestAnimationFrame. Preload first + last
> frame, then a coarse stride, then the rest; always draw the
> nearest loaded frame. Clean final frame as poster/no-JS fallback.
> Headline swaps near the end. Discreet range slider drives the
> same progress; prefers-reduced-motion shows the clean frame with
> slider-only scrubbing; booking CTA visible without scrolling.

## 6. Checks to run every time

- Every chapter screenshot vs the reference sequence: same order,
  headline huge over the image, booking panel on the right.
- Hero scrub at 0 / 35 / 70 / 100 by real scrolling: frame index
  actually changes (dirty → foam → rinse → clean), headline swapped
  at the end, never stuck on the poster. Check the frame counter,
  not just the picture.
- 320 / 390 / 768 / 1024 / 1440: no sideways scroll, no overlap
  (watch the mobile scroll cue vs stage line), panel becomes a
  bottom sheet on mobile.
- Form: empty submit → error under every field, focus to the first;
  valid submit → success state in the panel, lead in the dashboard
  with status chip; delete → empty state returns. Success block
  must be hidden before submit (`[hidden]` must beat `display:grid`).
- Keyboard: skip link, nav, slider arrows wash, form, delete;
  focus ring visible.
- Reduced motion: no sticky trap, slider washes, chapters readable.
- Console: zero errors.
- Honesty sweep: prices without "sample", any real-sounding
  "sent/booked/confirmed", invented reviews or numbers.

## 7. Honest limits vs the reel

- The reel implies a live business system; this is a front-end
  concept. Booking, welcome and leads are browser-only demos
  (section 3 lists the real wiring and its costs).
- "Books in 30 seconds" is a caption claim, not measured. Our form
  is five fields; we do not print a time we have not measured.
- The car is a generated video, not a real 3D model and not a real
  customer's car: it cannot be rotated freely, only scrubbed along
  the one camera path, and AI video can morph details between
  frames if you look closely. A real detailing business should
  shoot its own wash video of a real car in its own bay — same
  pipeline, real footage.
- 72 frames cost 4.67 MB of mobile data if every frame loads. The
  poster + progressive preload keep first paint fast, but on a
  metered connection that is still real data; Save-Data mode cuts
  it to every 3rd frame.
- Prices are samples until Ant sets real ones; only then does the
  word "sample" come off.
