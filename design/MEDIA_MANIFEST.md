# Bread & Iron — Media Forge Manifest (Pod 9 + Pod W5-D)

Generated for *Bread & Iron — The Danube Crisis, 1887* (`public/art/`, `public/sfx/`, `public/music/`).
All temporary scratch PNG/MP3 intermediates in `/tmp` have been removed. Only Pod W5-D's assigned audio files and manifest were updated; `~/local-research/_research/bread-and-iron-20261218` remained strictly read-only.

**Total media payload:** `1,293,480` bytes (`1,263.2 KiB` / `~1.23 MiB`) across 14 manifested assets (Pod 9: 11 assets / `1,266,078 B`; Pod W5-D: 3 new passing SFX / `27,402 B`, plus 1 dropped cue retained as procedural fallback). *(Excludes 6 pre-existing standalone `public/art/*.jpg` plate illustrations not tracked in this manifest.)*

---

## 1. Rival Commander Portraits (`public/art/cmd-*.jpg`)

- **Generator:** `gemini-api image` (`gemini-nano-banana-3`, `--aspect-ratio 4:5`, `--image-size 1K`, `--output-mime-type image/png`, style-referenced to `public/art/cover.jpg`).
- **Palette & Style Anchor:** Hand-pulled 1890s 5-ink Viennese Secession block print on fibrous cream paper (`#f4ebd9`), midnight petrol linework (`#162e32`), vermilion red sun disc (`#b64126`), wheat ochre (`#edc77e`), tarnished brass (`#c59b43`). Full-bleed, zero text/letters/borders/watermarks.
- **Post-Processing:** Python `PIL` (`ImageOps.fit`, `LANCZOS`, `centering=(0.5, 0.45)`) to `512×640` RGB progressive JPEG (`quality=85, optimize=True`).
- **QA Tool:** `gemini-api analyze -m gemini-helium` against `public/art/cover.jpg`.

| Asset Path | Size | Dimensions / Format | Doctrine (`src/rival.js`) | Visual QA Notes | Verdict |
|---|---:|---|---|---|---|
| `public/art/cmd-kolar.jpg` | `89,821 B` (`87.7 KiB`) | `512×640` RGB JPEG | `adaptive` — Marshal Kolar | Clean, no text/borders, high vermilion sun disc, brass compass collar pins, telegraph lines behind. | **PASS** |
| `public/art/cmd-eisenberg.jpg` | `96,783 B` (`94.5 KiB`) | `512×640` RGB JPEG | `iron_chancellor` — Baron Eisenberg | Iterated to v3 (refs: `cover.jpg` + `cmd-kolar.jpg` + `cmd-novak.jpg`) so the high vermilion sun disc and cream billowing cannon smoke match the triptych; riveted iron girders read cleanly as truss geometry. | **PASS** |
| `public/art/cmd-novak.jpg` | `102,983 B` (`100.6 KiB`) | `512×640` RGB JPEG | `industrialist` — Director Novak | Trimmed `3.5%` outer margin prior to resize to remove a faint rectangular line detected in QA; clean high red sun disc, brass spectacles, blast furnaces & amber glow. | **PASS** |

---

## 2. 1880s Foley SFX (`public/sfx/*.mp3`)

- **Generator:** `/opt/homebrew/bin/elevenlabs text-to-sound-effects convert` (`eleven_text_to_sound_v3`, `--output-format mp3_44100_128`).
- **Post-Processing:** `ffmpeg` peak/gain calibration + `alimiter=limit=0.89:level=false`, `8ms`/`30ms` anti-click fades on one-shots (`chug.mp3` kept un-faded with `--loop true`), encoded `44.1 kHz` stereo MP3 at `96 kbps` target (all `< 37 KiB`).
- **QA Tool:** `gemini-api analyze -m gemini-helium` (all 6 clips verified free of music, voice, clipping, or long dead silence) + `ffmpeg volumedetect`.

| Asset Path | Size | Duration | Bitrate / Format | Gain / Loudness (mean / peak) | QA Verdict |
|---|---:|---:|---|---|---|
| `public/sfx/whistle.mp3` | `24,808 B` (`24.2 KiB`) | `2.00s` | `99 kbps` · `44100 Hz` 2ch MP3 | `+2.5 dB` → `-14.0 dB` / `-1.9 dB` | **PASS** |
| `public/sfx/chug.mp3` | `36,719 B` (`35.9 KiB`) | `3.00s` | `97 kbps` · `44100 Hz` 2ch MP3 | `+16.0 dB` → `-25.2 dB` / `-5.4 dB` (loopable) | **PASS** |
| `public/sfx/artillery.mp3` | `21,986 B` (`21.5 KiB`) | `1.76s` | `99 kbps` · `44100 Hz` 2ch MP3 | `+8.5 dB` → `-32.2 dB` / `-2.0 dB` | **PASS** |
| `public/sfx/anvil.mp3` | `12,896 B` (`12.6 KiB`) | `1.00s` | `103 kbps` · `44100 Hz` 2ch MP3 | `0.0 dB` → `-25.3 dB` / `-2.3 dB` | **PASS** |
| `public/sfx/bakery_bell.mp3` | `15,090 B` (`14.7 KiB`) | `1.20s` | `100 kbps` · `44100 Hz` 2ch MP3 | `+20.0 dB` → `-23.6 dB` / `-4.5 dB` | **PASS** |
| `public/sfx/telegraph.mp3` | `7,880 B` (`7.7 KiB`) | `0.60s` | `105 kbps` · `44100 Hz` 2ch MP3 | `+5.5 dB` → `-30.0 dB` / `-2.8 dB` | **PASS** |
| `public/sfx/rifle_volley.mp3` | `8,507 B` (`8.3 KiB`) | `0.65s` | `105 kbps` · `44100 Hz` 2ch MP3 | Layered 5-shot black-powder volley (r2) → `-18.5 dB` / `-2.8 dB` | **PASS (7/10)** |
| `public/sfx/capture_horn.mp3` | `12,269 B` (`12.0 KiB`) | `0.95s` | `103 kbps` · `44100 Hz` 2ch MP3 | Warmed solo brass bugle (r2, `+25.5 dB` + valley echo) → `-15.9 dB` / `-2.7 dB` | **PASS (7/10)** |
| `public/sfx/rail_snap.mp3` | `6,626 B` (`6.5 KiB`) | `0.48s` | `110 kbps` · `44100 Hz` 2ch MP3 | Layered steel boom (r2) + shear crack/clank (r1) → `-16.9 dB` / `-1.3 dB` | **PASS (6/10)** |
| `public/sfx/shell_whistle.mp3` | *(dropped)* | `0.38s` *(target)* | Procedural Web Audio fallback | — | **DROPPED → fallback** |

> **Wave 5 Pod W5-D QA & Fallback Note:** All 4 new war foley cues were generated via `eleven_text_to_sound_v3` (`--output-format mp3_44100_128`), post-processed with `ffmpeg` (`alimiter=limit=0.89:level=false`, `8ms`/`30ms` anti-click fades, `44.1 kHz` stereo MP3 at `96 kbps` target), and blind-audited with `gemini-api analyze -m gemini-helium` plus `ffprobe`/`volumedetect`. `rifle_volley.mp3` (`7/10` — ragged black-powder cracks with tight low-mid punch, zero automatic rattle), `capture_horn.mp3` (`7/10` — solo brass bugle, resolute West earned relief, zero orchestra/choir), and `rail_snap.mp3` (`6/10` — crisp snap crack + metallic ring and woody thump) passed cleanly with zero voice, music, glitches, clipping, or dead silence. **`shell_whistle.mp3` was dropped after 2 retries** (takes scored `2/10` air swipe, `1/10` vocal grunt, and `3/10` cartoon/squeaky-toy upward squeal); the file was deleted and omitted from `SFX_URLS` in `src/audio.js`, retaining the crisp procedural descending Krupp shell-shriek synth (`1960→430 Hz` sine + `1480→350 Hz` triangle + pink-noise Doppler sweep) as the zero-latency cue.

---

## 3. Loopable Atmospheric Music Beds (`public/music/*.mp3`)

- **Generator:** `/opt/homebrew/bin/elevenlabs music compose` (`music_v2`, `music_length_ms: 40000`, `force_instrumental: true`, `--output-format mp3_44100_128`). Chose ElevenLabs Music over `lyria-4` for deterministic `40s` duration control and hard `force_instrumental: true` guarantee.
- **Post-Processing:** Envelope-trimmed with `ffmpeg` to eliminate ending cadences/initial silence, wrapped via `acrossfade` (`qsin`) into seamless loops, normalized with `loudnorm=I=-18:TP=-2.0:LRA=11`, encoded `44.1 kHz` stereo MP3 at `96 kbps`.
- **QA Tool:** `gemini-api analyze -m gemini-helium` (initial content audit + post-wrap verification of `00:00–00:04` seam, confirming zero clicks, pops, jumps, or double-note clashes).

| Asset Path | Size | Duration | Bitrate / Format | Wrap & Loudness (mean / peak) | Instrumentation & Mood | QA Verdict |
|---|---:|---:|---|---|---|---|
| `public/music/theme-autumn.mp3` | `436,393 B` (`426.2 KiB`) | `36.30s` | `96 kbps` · `44100 Hz` 2ch MP3 | Trim `[0.0..38.8s]`, `2.5s` `qsin` wrap · `-18.8 dB` / `-2.4 dB` | Pizzicato string ostinato joined (~0:22) by soft breathy woodwind melody; calm, nostalgic autumn Danube mood. Strictly instrumental. | **PASS** |
| `public/music/theme-winter.mp3` | `420,719 B` (`410.9 KiB`) | `35.00s` | `96 kbps` · `44100 Hz` 2ch MP3 | Trim `[0.6..38.6s]`, `3.0s` `qsin` wrap · `-18.6 dB` / `-3.4 dB` | Sustained low-string drone swelling (~0:14) into slow stately legato strings; somber, driving winter tension. Strictly instrumental. | **PASS** |

---

## 4. Integration Notes

- **Portraits (`src/ui.js`):** Map `DOCTRINES` IDs cleanly with `aspect-ratio: 4 / 5; object-fit: cover;`:
  - `adaptive` → `/art/cmd-kolar.jpg`
  - `iron_chancellor` → `/art/cmd-eisenberg.jpg`
  - `industrialist` → `/art/cmd-novak.jpg`
- **SFX (`src/audio.js`):** Decode lazily via `fetch('/sfx/<name>.mp3')` → `ctx.decodeAudioData(...)` after `unlock()`, falling back silently to existing procedural Web Audio synths if absent, blocked, or running under Node/headless tests.
  - Suggested mapping:
    - `playWhistle()` → `whistle.mp3` (gain `~0.45`)
    - `playChug(duration)` → loop `chug.mp3` (gain `~0.28–0.35`, fade out at `duration`)
    - `playArtillery()` → `artillery.mp3` (gain `~0.65`)
    - `playBuild()` → `anvil.mp3` (gain `~0.50`)
    - `playBread()` → `bakery_bell.mp3` (gain `~0.45`)
    - `playClick()` / `playQueue()` / `playTrade()` → `telegraph.mp3` (gain `~0.35`, subtle pitch shift `±6%` for variety)
    - `playVolley()` → `rifle_volley.mp3` (gain `0.52`, `75ms` coalesce, procedural fallback)
    - `playCapture('west' | true)` → wooden slab thud + `capture_horn.mp3` (gain `0.50`, `80ms` coalesce, West major-chord fallback); `playCapture('east' | false)` retains the darker East synth cue; `playCapture('hold' | 'none' | null)` plays nothing
    - `playRailSnap()` → `rail_snap.mp3` (gain `0.50`, `80ms` coalesce, procedural fallback)
    - `playShellWhistle()` → procedural descending Krupp shell shriek (`75ms` coalesce; no `./sfx/shell_whistle.mp3` fetch)
    - `playArtillery()` → `artillery.mp3` (`0.64`) + `50 Hz` sub-bass thump + rubble tail (`70ms` coalesce) + `~5 dB` (`0.56×`) music bus ducking with smooth Web Audio recovery before the home beat
- **Music (`src/audio.js`):** Use two looping `AudioBufferSourceNode`s (`loop = true`) or `<audio loop>` elements crossfaded by `setSeason(t)` (`0` = `theme-autumn.mp3`, `1` = `theme-winter.mp3`), keeping master music bus around `0.18–0.24` gain so foley stays crisp in front.
- **Fallback status:** 14 of 15 requested manifested assets generated live and passed multimodal QA; `shell_whistle.mp3` intentionally dropped after QA retries and replaced by its procedural synth fallback (zero broken network requests).
