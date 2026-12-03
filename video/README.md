# The phifa video

A 4K video of the paper, made clip by clip with [Remotion](https://www.remotion.dev/) in the
site's night theme. Narration by ElevenLabs (the ELI voice), backdrops by OpenAI's image model
(`gpt-image-2.6-sunburst`), every chart drawn from the repository's own data and results.

## Clips

| Clip | Composition | Script | Length |
|---|---|---|---|
| 1. Hello, and what to expect | `Intro` (60 fps), `IntroDraft` (30 fps) | `narration/01-intro.txt` | about 39 s |

## Pipeline

```sh
cd video && npm install
# keys: ~/.phifa/keys.env with ELEVENLABS_API_KEY=… and OPENAI_API_KEY=… (never commit keys)
python3 scripts/narrate.py 01-intro --tag eli --style 0.36 --speed 1.08   # voice + word timings
python3 scripts/music.py 01-intro --seconds 40.5                          # quiet music bed
python3 scripts/images.py intro-sky intro-orrery                          # backdrops (prompts in images/prompts.json)
npx tsx scripts/prepare.ts                                                # data from src/lib, static/data, results/
node scripts/stills.mjs Intro 1.9 13.9 34.4                               # check chosen moments
npx remotion studio src/index.ts                                          # preview in the browser
npx remotion render src/index.ts Intro out/intro-4k.mp4 --scale=2         # 3840×2160, 60 fps
```

Compositions are laid out at 1920×1080 CSS pixels and rendered at scale 2, so text and vector
figures are drawn natively at 4K. Each scene reads the time in seconds and keys its entrances on
the narration's word timings (`src/lib/narration.ts`), so a new take re-times the clip by itself.

## Rules

- Colours, type and furniture come from the site (`src/theme.ts` mirrors `src/routes/layout.css`).
- Data are computed, never typed: `scripts/prepare.ts` runs the site's engine and reads
  `static/data/` and `results/`, like the pages do.
- Generated images are backdrops and metaphors only, with no text, numbers or charts.
- Keep the narration accurate to the paper; the paper's numbers come from `results/`.
- Generated audio and images are git-ignored; copies live in the project files
  (`phifa-video/`). Word timings (`public/audio/*.json`) are committed.
