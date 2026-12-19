# Bread & Iron • Wave 10 in-game cinema

Mastered 2026-12-19. Files live in `public/video/`. Source frames are zero-based, with the end excluded. Atom offsets are zero-based bytes from the start of the MP4. Scores come from independent blind `gemini-helium` reviews via the Files API.

| Asset | Picture | Codec | Frames / seconds | Bytes | moov / mdat | Source frames | Blind QA | SHA-256 |
|---|---|---|---:|---:|---:|---|---|---|
| `title_bg.mp4` | 1280×720p24 | H.264 High | 180 / 7.500000 | 2,236,311 | 32 / 3,041 | `clip1_bridge_charge.mp4` [192, 240) | 6.5/10 PASS | `477941ef6149dd13f32fabc7082b7ee40ebaad8ea56b2b2529d0042e34abfd08` |
| `vig_bridge.mp4` | 1280×720p24 | H.264 High | 80 / 3.333333 | 1,227,478 | 32 / 1,860 | `clip1_bridge_charge.mp4` [0, 80) | 6.5/10 PASS | `92c652d6f425bd9b87936f0959bfecd47fe54ee139bc01deb651ac7c94a30ed9` |
| `vig_ovens.mp4` | 1280×720p24 | H.264 High | 80 / 3.333333 | 1,039,635 | 32 / 1,836 | `clip2_buda_ovens.mp4` [0, 80) | 7/10 PASS | `f0511ffc524becaa4b61b48d70f7077ed7f0fba851f065eead6a5c1acd83f2c7` |
| `vig_winter.mp4` | 1280×720p24 | H.264 High | 84 / 3.500000 | 1,198,723 | 32 / 1,904 | `clip3_winter_salvo.mp4` [16, 128) | 6.5/10 PASS | `341e09a0f61c315a98f7f154f3593f670a72eb478518d3d8dbdbe4e41050beab` |

## Selection and mastering

- **Title.** One new 1080p Danube twilight take from `gemini-omni-1.2-flash` scored 6.5/10 REVISE, below the 8.5 threshold. The reviewer flagged modern-looking riverboats and a hilltop mast. Generation ID `v1_ChZSS0VtYTRLWU9JV3M1Tm9QMEpUSVFREhZSS0VtYTRLWU9JV3M1Tm9QMEpUSVFR`. The fallback holds the bridge and train from frame 239, with moving smoke and water from 8–10 s, a slow camera drift and a 36-frame tail-to-head crossfade. Helium saw a smooth wrap without doubling. Mean absolute luma change at the wrap was 1.665 on a 0–255 scale, within the 0.654–2.144 range between adjacent frames.
- **Bridge.** The low angle catches the steam and firebox before the ammunition cars. Helium found the engine broadly plausible, though heavy for the period.
- **Ovens.** A tighter crop keeps the glowing bakery window, loaves and wet cobbles in view and excludes shop lettering. The source shows the storefront only. Helium noted unusually even lighting.
- **Winter.** The lanyard pull leads into the flash at output frame 27. A brief camera kick and 2× playback of source frames [44, 100) shorten the burn and leave room for smoke. Helium passed the recut with a caveat about minimal recoil and a symmetrical blast.

All masters use warm ochre highlights, gently shaded edges, progressive `yuv420p` and 24 fps. Inserts fade in over 0.20 s and out over 0.35 s. Helium reported no text, watermarks or glitches in the four final masters. Each passed `ffprobe`, full `ffmpeg -v error -xerror` decode, exact single-video-stream and zero-audio checks, size limits and top-level MP4 atom inspection. The existing trailer remained 21,487,314 bytes with SHA-256 `6d8a485e5845bf48474b111f380f8b4cae1cdf75d46bd48b545c2749a16ad9a9`.
