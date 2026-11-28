# PieceSaathi intro (20 s, 1920 × 1080, 30 fps)

Remotion 4.0.547 project. It animates the story SVGs from `design/story/` and burns in the subtitles from `src/captions.ts` (same lines as `design/STORY.md`). No audio track.

## Re-render

```bash
cd video
npm install
npm run render        # -> out/intro.mp4 (H.264, CRF 18)
```

`npm run render` runs `npm run build-art` first, then `remotion render Intro out/intro.mp4 --codec=h264 --crf=18`. The first render downloads Remotion's headless Chrome once.

Other commands:

```bash
npm run studio        # live preview in Remotion Studio
npm run frames        # stills at frames 60,180,250,330,450,560 -> out/frames/
npm run build-art     # only rebuild the art (see below)
npm run preview-art   # PNGs of the built SVGs -> out/preview/ (resvg, no browser)
```

## How the art gets in

`npm run build-art` does three things:

1. `scripts/outline-text.mjs` reads `design/story/src/*.svg`, shapes every `<text>` with HarfBuzz using the fonts in `public/fonts/` (Mukta, Tiro Devanagari Hindi, both OFL) and writes outlined SVGs to `design/story/`. That keeps Devanagari matras and conjuncts correct in any renderer and removes the font dependency from the website.
2. `scripts/sync-assets.mjs` copies the built SVGs to `public/story/`.
3. `scripts/split-layers.mjs` splits every `id="layer-*"` group of `02-slips.svg` and `03-registers.svg` into its own full-canvas SVG under `public/layers/`, so the slips, notes and registers can fly in separately and land exactly where the illustration puts them.

`public/story/`, `public/layers/` and `out/` are generated and ignored by git.

## Timeline

| Frames | Scene |
|---|---|
| 0 – 131 | `01-work.svg`, slow push in |
| 120 – 287 | Slips: Monday `40 × 12` slip, then three ₹100 notes and coins, then the Thursday `−₹30` thread slip fly in |
| 276 – 509 | Registers: contractor's register (₹150 pulse), her blank notebook, pen, then the Saturday `25 × 12 = ₹300` slip drops in with a "?" |
| 498 – 599 | End card: avatar, "आज हिसाब का दिन है" / "Today is settlement day", fictional-example label |

Scenes overlap by 12 frames and fade in.
