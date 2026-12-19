# Bread & Iron — Greenlight showcase verification

19 December 2026 · [Play the local master](../public/video/trailer.mp4) · [Storyboard and campaign replay](STORYBOARD.md) · [Closing card](cards/card_5_cta.png)

**Technical delivery passed. Gemini Helium gave the final film 8/10 overall.** The reviewer understood the choice between feeding Buda and supplying the guns. It read the 28–15 defeat, the baker’s 7–6 rebuttal and all three lines of the closing card. Fine print on phones and the lack of a destination on the card remain the main limits.

## Final master

| Measurement | Result |
|---|---|
| SHA-256 | `7903f9d15f3575a2879bebd11ec09bfc197937cb7cfa55935b873967fbc3d063` |
| MP4 | 23,066,398 bytes, 933,602 below the decimal 24 MB limit. Overall 3,075,519 bit/s. |
| Picture | H.264 High level 4.0, progressive 1920 × 1080, yuv420p, BT.709, 2,871,782 bit/s. Two-pass libx264, slow preset. |
| Timing | Container and both streams start at 0.000000 s and run 60.000000 s. Nominal and average 30/1 fps. ffprobe counted 1,800 decoded pictures. All 1,799 timestamp steps are 512 ticks at 1/15,360 s. |
| Sound | AAC-LC stereo, 48,000 Hz, 194,787 bit/s. 2,880,000 decoded sample pairs. |
| EBU R128 | FFmpeg ebur128 measured −15.6 LUFS integrated, 5.0 LU range and −3.1 dBTP. A second pass using loudnorm input statistics measured −15.58 LUFS and −3.06 dBTP. |
| Fast start | Top-level header offsets from ffprobe trace, subtracting the 8-byte header from each payload position. `ftyp` 0, `moov` **32** (66,559 bytes), `free` 66,591, `mdat` 66,599. |
| Integrity | Full audio and video decode with `ffmpeg -v error -xerror -i public/video/trailer.mp4 -f null -` passed. No adjacent identical decoded frames in the master or any gameplay clip. No interval flagged by `freezedetect=n=-55dB:d=0.4` on the master. |

## Synchronization and mix

**Winter cannon offset measured 0 frames / 0 ms.** The gunshot runs from original cinema frame 13, starting at master frame 1248. The first light on source frame 43 therefore maps to master frame 1278 at 42.600 seconds. In the 230 × 220 muzzle region at (845, 330), the count of luma samples over 205 rose from zero to 7,082 on source frames 42–43 and from zero to 6,949 on decoded master frames 1277–1278. It reached 28,549 on the next master frame.

The artillery clip begins on stereo sample pair 2,044,800 at 48 kHz. Cross-correlation between its first 60 ms and the decoded mix, searching ±3,200 samples, peaked at zero lag with correlation 0.977029. This measures cue placement. The sound’s own attack follows its start. The earlier board clash uses a separate report on frame 1100.

All five original Entropicsky voice takes aligned at zero sample lag in 250 ms onset checks. The mix uses only these takes, the current [autumn](../public/music/theme-autumn.mp3) and [winter](../public/music/theme-winter.mp3) orchestral scores and nine game effects from [the sound library](../public/sfx/). The [cue sheet](STORYBOARD.md) gives each entry time. Music levels follow the speech, with a brief opening for the cannon and a swell under the end card.

From sample pair 2,582,400 up to but excluding 2,745,600, both pre-encode music and effects stems contained **zero nonzero samples**. Those 163,200 pairs span exactly 3.400 seconds, frames 1614–1715. The decoded mix correlated 0.998439 with the isolated voice there. The anvil and bakery bell enter after the quotation.

## Live capture and gameplay files

The live Wave 12.1 site on port 5191 served bundle `index-CaoaHxH8.js`, SHA-256 `7a793262758979e48ac6f6e04518c7b2350e03e7f0eb37b5deb419b86af07407`. It matched the built file at capture. The shared checkout was at `8ca66518454a6da561a13c363b665b79ba8fa32a` with other work in progress. The bundle digest identifies the footage more precisely than the commit alone.

Playwright drove the game’s controls in a 1920 × 1080 Chromium headless viewport using ANGLE and SwiftShader. The opening overture and embedded vignettes were skipped. Frame stepping separated game time from rendering time. Close-ups use higher-resolution browser captures and eased crops. The five silent clips and master share pre-encode pictures so the final film avoids a second generation of gameplay compression.

| Clip | Frames | Seconds | Bytes | SHA-256 |
|---|---:|---:|---:|---|
| [Valley](gameplay/gp1_sweep.mp4) | 90 | 3.000 | 15,167,755 | `270d06a7ad123a4e2fe9988876a73506fd5672440184995b1309b1580a67fdcd` |
| [Logistics](gameplay/gp2_logistics.mp4) | 210 | 7.000 | 11,425,508 | `67828e6195283f59f9ff6d1cc79469c655fe276cfef85dec2513d8bd360adf41` |
| [Battle](gameplay/gp3_battle.mp4) | 228 | 7.600 | 21,807,396 | `d0f15d5095be917a0d43392c8bf23abceeaa1353fff59065bdfe91f1c522b62f` |
| [Deep Freeze](gameplay/gp4_deepfreeze.mp4) | 138 | 4.600 | 16,799,031 | `3cab27232b81bce62121a215a1d7ef1ed4f80da1773f4fa2889e02f8500c2079` |
| [Gazette](gameplay/gp5_gazette.mp4) | 228 | 7.600 | 12,143,368 | `323f8d81b3677bb5168695b6484bfb6849ebfb29cacdb8e730e788ff78a60b8e` |

Each clip passed full error-fatal decode and reported one H.264 High progressive video stream, 1920 × 1080, yuv420p, 30/1 fps and a leading movie atom at byte 32. Board action in logistics and battle uses approximately 1.22×–1.35× framing. Separate reading shots isolate the bookings, selected rail junction and sealed order.

The game reported one construction blueprint on Buda. Dispatch ran at 25 ms per captured step. At master frames 1038 and 1059, the live lead train’s progress was 0.346786 and 0.639286, with tracking active and two infantry columns. The latter sample reported braking. The engines reach the bridges, throw sparks and exchange fire. The first singular `-1 MAN` callout appears in the game state on frame 1100 and both are present by 1104. A decoded check at 1106 shows both stamps and the Free Port tie. Turn eight shows the locked harbor and open ford. The turn-ten Gazette identifies the turn-six loss of Free Port as the turning point.

## Print and independent review

The [closing PNG](cards/card_5_cta.png) has SHA-256 `60e1935bad98b246137d3875b2c3d24f42584c1ab68bd9ccebaa761ae79c4167`. The wheel, wheat, brass rules and title come from the existing print. The new platform line uses Baskerville SemiBold at fourfold sampling. The outer frame starts roughly 237 pixels from the sides and 145 pixels from the top and bottom. Even at 1.035× it retains about 211 horizontal and 131 vertical pixels of inset, above the 192 and 108 required. The separate Helium card inspection passed copy, contrast and overscan with zero blockers.

Both full MP4s went through the Gemini Files API and independent `gemini-api analyze -m gemini-helium` calls with the same blind brief. The prompt requested seven scores, timestamps, transcriptions and observed defects. It supplied no expected transcript, target score or earlier findings.

| Criterion out of 10 | First assembly | Delivered recut |
|---|---:|---:|
| Narrative and pacing | 8.5 | 8 |
| Cinema-to-gameplay continuity | 8 | 9 |
| Foley and sync | 8.5 | 8 |
| Readability including small screens | 5.5 | 5 |
| End-card call to action | 4.5 | 4 |
| Voice and mix | 8 | 8 |
| Overall impact | 8 | 8 |

The first assembly (`202fe8b0c2000c847303152ee7d4997aaf59226fa5fc7b6962714733fd2ecac7`) exposed a cut-off lamp notification and a hard-to-find Szolnok. The single requested recut shifted the closing battle frame away from the lamps, removed the fleeting last-train tooltip, enlarged both bookings, followed the rails from Szolnok, tightened the winter views and kept the whole Gazette header visible longer. The rail snap now lands on the Szolnok cut. The independent review recognized the stronger transitions. Its readability score remained low.

**Remaining limits.** Helium heard prominent train whistles and found the sealed-order explanation, combat result, winter banner and newspaper columns dense at phone size. It flagged peripheral Buda and Nagymaros labels near the edges of the detail crops. The queue, printed dissent and closing copy remained readable. It reported no unintended stalls, truncated dialogue or material sync errors. The requested three lines identify the build and platforms but provide no play or wishlist destination. Use the film beside a verified link when one is available. These are local media checks and model judgments. Human playback, physical devices, storefront availability, publication and the separately built site remain unverified.
