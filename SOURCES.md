# Sources

Every asset used in this practice project and where it came from.

| Asset | File | Source | Cost | Notes |
|---|---|---|---|---|
| Baklava tray (transparent) | `assets-src/higgsfield/tray-raw.png` | Higgsfield, GPT Image 2.6, job `155293b8-ef09-4d1a-a78c-c0f836bc9183`, 2026-12-07 | 2 credits | 2048×1360 PNG with alpha |
| Six pistachios (transparent) | `assets-src/higgsfield/pistachios-raw.png` | Higgsfield, GPT Image 2.6, job `34e4a503-ed20-4346-a472-8586121fe1a5`, 2026-12-07 | 2 credits | 2048×1360 PNG with alpha; to be cut into 6 sprites |
| Tray, alpha-fixed | `assets-src/fixed/tray.png` | Derived from tray-raw.png with ffmpeg: alpha ≥240 → 255, ≤8 → 0 | free | Originals untouched |
| Pistachios, alpha-fixed | `assets-src/fixed/pistachios.png` | Derived from pistachios-raw.png, same ffmpeg fix | free | |
| Tray for web | `public/img/tray-1600.webp` (336 KB), `public/img/tray-900.webp` (164 KB) | Cropped + resized from the fixed tray | free | |
| 6 pistachio sprites | `public/img/pistachio/p1–p6.webp` (12–20 KB each) | Cut from the fixed pistachio sheet by alpha bounding box | free | |
| Headline font: Shrikhand | `public/fonts/shrikhand-400-latin*.woff2` | Google Fonts (SIL Open Font License), self-hosted | free | |
| Body font: DM Sans | `public/fonts/dm-sans-latin*.woff2` | Google Fonts (SIL Open Font License), self-hosted | free | |

**Higgsfield credits used: 4 of 80.**

## Prompts

**Tray:** Photorealistic food product photo of a round shallow copper tray filled with pistachio baklava, diamond-cut pieces packed edge to edge, glossy syrup sheen, bright green finely crushed pistachio on top of each piece. Camera about 25 degrees above the tray, so the top surface is clearly visible and the front row shows a clean cut edge with many thin golden flaky phyllo layers. The tray is the only object, centered, fully in frame with small margin. Isolated on a fully transparent background: no table, no cloth, no props, no cast shadow, no text, no logo. Soft warm studio light from the upper left, crisp clean edges.

**Pistachios:** Photorealistic macro product photo of exactly six individual pistachios arranged in a neat 3 by 2 grid with wide empty gaps between them, none touching or overlapping. Top row: two pistachios in half-open beige shells showing the green kernel, one closed pistachio shell. Bottom row: two whole shelled pistachio kernels with green and purple-red skin, one split kernel half showing bright green inside. Each pistachio shown at a slightly different angle, all in sharp focus. Isolated on a fully transparent background: no surface, no shadows, no text. Soft warm studio light from the upper left, crisp clean edges.
