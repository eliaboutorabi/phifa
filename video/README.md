# The phifa video

A 4K video of the paper, made clip by clip with [Remotion](https://www.remotion.dev/) in the
site's night theme. Narration and score by ElevenLabs (the ELI voice), conceptual slides by
OpenAI's image model (`gpt-image-2.6-sunburst`), every chart drawn from the repository's own data
and results, and other people's work cited on screen from the paper's verified bibliography.

## Clips

| Clip | Composition | Script | Length |
|---|---|---|---|
| 1. Hello, and what to expect | `Intro` (60 fps), `IntroDraft` (30 fps) | `narration/01-intro.txt` | about 41 s |
| 2. The tools | `Tools` (60 fps), `ToolsDraft` (30 fps) | `narration/02-tools.txt` | about 2 min 25 s |
| 3. Markets (Study 1) | `Markets` (60 fps), `MarketsDraft` (30 fps) | `narration/03-markets.txt` | about 2 min 54 s |
| 4. Fraud and failure (Studies 2 and 3) | `Fraud` (60 fps), `FraudDraft` (30 fps) | `narration/04-fraud.txt` | about 3 min 25 s |
| 5. Payment networks (Study 4) | `Network` (60 fps), `NetworkDraft` (30 fps) | `narration/05-network.txt` | about 2 min 34 s |
| 6. Laundering rings (Study 5) | `Laundering` (60 fps), `LaunderingDraft` (30 fps) | `narration/06-laundering.txt` | about 4 min 7 s |
| 7. What it means (discussion) | `Meaning` (60 fps), `MeaningDraft` (30 fps) | `narration/07-meaning.txt` | about 2 min 18 s |

Every clip sits in `ClipShell` (`src/components/ClipShell.tsx`): backdrop, plate and footer, the
narration as one segment per sentence with short fades, and the score ducked under the voice.
Chapters open on `ChapterCard` and close on `RoadAhead`, the series' six stops with the next one lit.
Marks too many for SVG (thousands of firms or edges) go on `CanvasLayer`, which redraws each frame
at the device pixel ratio, so 4K stays sharp.

## Pipeline

```sh
cd video && npm install
# keys: ~/.phifa/keys.env with ELEVENLABS_API_KEY=… and OPENAI_API_KEY=… (never commit keys)
python3 scripts/narrate.py 01-intro --tag eli --style 0.36 --speed 1.08   # voice + word timings
python3 scripts/master.py take 01-intro-eli                               # level the take to -16 LUFS (.wav)
python3 scripts/music.py 01-intro --seed 5 --tag plan5b                   # score, sections fitted to the edit
python3 scripts/master.py music 01-intro-music-plan5b 01-intro-music      # level the score to -20 LUFS (.wav)
python3 scripts/images.py concept-balance concept-ring                    # slides (prompts in images/prompts.json)
npx tsx scripts/prepare.ts                                                # data from src/lib, static/data, results/
npx tsx scripts/prepare-tools.ts                                          # clip 2's figures (engine + results/)
python3 scripts/prepare-markets.py                                        # clip 3's figures (results/, checked)
python3 scripts/prepare-fraud.py                                          # clip 4's (data/raw/ and results/, checked)
python3 scripts/prepare-network.py                                        # clip 5's (results/ and static/data/, checked)
python3 scripts/prepare-laundering.py                                     # clip 6's (results/aml*.json, every narrated claim asserted)
node scripts/stills.mjs Intro 2.0 19.6 34.6                               # check chosen moments
npx remotion studio src/index.ts                                          # preview in the browser
npx remotion render src/index.ts Intro out/intro-4k.mp4 --scale=2         # 3840×2160, 60 fps
python3 scripts/master.py mix out/intro-4k.mp4 out/intro-4k-master.mp4    # -14 LUFS, -1 dBTP, video copied
scripts/render-final.sh Laundering 06-laundering                         # both steps for one clip, from a fresh checkout (media from the project files)
scripts/sting.sh PHIFA-Intro.mp4 final/00-intro-sting-4k.mp4                # Eleo's intro/outro stings, encoded to join the clips without re-encoding them
python3 scripts/assemble.py                                               # join the 4K clips into the full video, with chapters (--rough: the 1080p cuts)
```

When a clip's timing changes after its score was made and no new score can be generated,
`scripts/refit_score.py <clip> <old score> --old-plan <git rev>` cuts the old score's sections to the
new plan's lengths (a stopgap for rough cuts; see its header).

To change only the sound of a clip, `node scripts/audio.mjs IntroDraft out/a.wav` renders the mix
without frames; mux it over an earlier render and run `master.py mix` (see the script's header).
To fix the intonation of one sentence, record it again in context and splice it into the take:
`scripts/retake.py 01-intro 2 --text "…" --seeds 1 2 3` writes candidates with the same voice
settings, `scripts/pitch.py` prints each word's pitch against the take's median, and
`scripts/splice.py 01-intro 2 <pieces…> --out 01-intro-eli2` cuts the chosen pieces in at the
silences, gain-matched, with the later word timings shifted. Splice from the raw take (`.flac` or
`.mp3`), never from a mastered `.wav`; then run `master.py take` on the result. To check how a
name or an acronym came out, `scripts/hear.py public/audio/<take>.mp3 <start> <end>` prints what
ElevenLabs speech-to-text hears in that stretch.

The score's sections (`narration/<clip>.music.json`) follow the clip's scenes; when a take or the
pauses change, move the section lengths with them and generate the score again.

Compositions are laid out at 1920×1080 CSS pixels and rendered at scale 2, so text and vector
figures are drawn natively at 4K. Each scene reads the time in seconds and keys its entrances on
the narration's word timings (`src/lib/narration.ts`), so a new take re-times the clip by itself.

## Rules

- Colours, type and furniture come from the site (`src/theme.ts` mirrors `src/routes/layout.css`).
- Data are computed, never typed: `scripts/prepare.ts` runs the site's engine and reads
  `static/data/` and `results/`, like the pages do.
- The page is plain (navy, hairline plate); generated images are conceptual slides only, with no
  text, numbers or charts in them.
- When the narration or a figure draws on someone else's work, cite it on screen (`src/refs.ts`,
  author and year from `paper/refs/`).
- Keep the narration accurate to the paper; the paper's numbers come from `results/`.
- Generated audio and images are git-ignored; copies live in the project files
  (`phifa-video/`). Word timings (`public/audio/*.json`) are committed.
