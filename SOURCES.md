# Sources

Every asset used in this practice project and where it came from.

| Asset | File | Source | Cost | Notes |
|---|---|---|---|---|
| Baklava tray (transparent) | `assets-src/higgsfield/tray-raw.png` | Higgsfield, GPT Image 2.6, job `155293b8-ef09-4d1a-a78c-c0f836bc9183`, 2026-12-07 | 2 credits | 2048×1360 PNG with alpha |
| Baklava tray v2, realistic (transparent) | `assets-src/higgsfield/tray-v2-raw.png` | Higgsfield, GPT Image 2.6, job `8b81fa2d-f548-4055-8c4f-2e57bc0e06ca`, 2026-12-08, old tray used as a framing reference | 2 credits | 2048×1360 PNG with alpha; used on the site (scene 1, LOOK "v2") |
| Six pistachios (transparent) | `assets-src/higgsfield/pistachios-raw.png` | Higgsfield, GPT Image 2.6, job `34e4a503-ed20-4346-a472-8586121fe1a5`, 2026-12-07 | 2 credits | 2048×1360 PNG with alpha; to be cut into 6 sprites |
| Chopped pistachio crumbs (transparent) | `assets-src/higgsfield/crumbs-raw.png` | Higgsfield, GPT Image 2.6, job `8b88ccd4-d54a-4fbc-9824-76f8881650e7`, 2026-12-08, tray v2 used as a light/colour reference | 2 credits | 2048×1360 PNG with alpha; 32 separate pieces; used on the site (scene 1, LOOK "v2") |
| Crumbs, alpha-fixed | `assets-src/fixed/crumbs.png` | Derived from crumbs-raw.png, same ffmpeg alpha fix | free | |
| Tray, alpha-fixed | `assets-src/fixed/tray.png` | Derived from tray-raw.png with ffmpeg: alpha ≥240 → 255, ≤8 → 0 | free | Originals untouched |
| Pistachios, alpha-fixed | `assets-src/fixed/pistachios.png` | Derived from pistachios-raw.png, same ffmpeg fix | free | |
| Tray for web | `public/img/tray-1600.webp` (336 KB), `public/img/tray-900.webp` (164 KB) | Cropped + resized from the fixed tray | free | |
| 6 pistachio sprites | `public/img/pistachio/p1–p6.webp` (12–20 KB each) | Cut from the fixed pistachio sheet by alpha bounding box | free | |
| Tray v2, alpha-fixed | `assets-src/fixed/tray-v2.png` | Derived from tray-v2-raw.png, same ffmpeg alpha fix | free | |
| Tray v2 for web | `public/img/tray-v2-1600.webp` (307 KB), `public/img/tray-v2-900.webp` (152 KB) | Cropped to the tray + resized from the fixed tray v2 | free | 1600×1100 |
| 32 crumb sprites | `public/img/crumbs/c01–c32.webp` (128 KB total) | Cut from the fixed crumbs sheet by alpha bounding box, max 72 px, colour darkened slightly to match the tray | free | sorted biggest (c01) to smallest (c32) |
| Headline font: Shrikhand | `public/fonts/shrikhand-400-latin*.woff2` | Google Fonts (SIL Open Font License), self-hosted | free | |
| Body font: DM Sans | `public/fonts/dm-sans-latin*.woff2` | Google Fonts (SIL Open Font License), self-hosted | free | |

**Higgsfield credits used: 8 of 80.**

## Prompts

**Tray:** Photorealistic food product photo of a round shallow copper tray filled with pistachio baklava, diamond-cut pieces packed edge to edge, glossy syrup sheen, bright green finely crushed pistachio on top of each piece. Camera about 25 degrees above the tray, so the top surface is clearly visible and the front row shows a clean cut edge with many thin golden flaky phyllo layers. The tray is the only object, centered, fully in frame with small margin. Isolated on a fully transparent background: no table, no cloth, no props, no cast shadow, no text, no logo. Soft warm studio light from the upper left, crisp clean edges.

**Pistachios:** Photorealistic macro product photo of exactly six individual pistachios arranged in a neat 3 by 2 grid with wide empty gaps between them, none touching or overlapping. Top row: two pistachios in half-open beige shells showing the green kernel, one closed pistachio shell. Bottom row: two whole shelled pistachio kernels with green and purple-red skin, one split kernel half showing bright green inside. Each pistachio shown at a slightly different angle, all in sharp focus. Isolated on a fully transparent background: no surface, no shadows, no text. Soft warm studio light from the upper left, crisp clean edges.

**Tray v2:** Editorial food photograph, 85mm lens look, of a round copper tray of pistachio baklava. Use the reference only for camera angle, framing and tray shape. Do not copy its piece layout, pistachio toppings, colour or gloss. Camera about 25 degrees above the tray, tray centered and fully in frame with a small margin, same framing as the reference. Hand-cut diamond pieces with slightly uneven shapes and sizes, cut lines not perfectly straight. Chopped pistachio scattered unevenly: heavier on some pieces, sparse on others, some crumbs fallen into the cuts, never a matching mound on each piece. Deep golden-brown pastry, not orange, with darker baked edges and corners, a few loose phyllo flakes, uneven patchy syrup shine. The front row shows a cut edge with thin flaky layers. Worn copper tray with small scratches, dull spots and slight patina. Soft window light from the upper left, natural shallow depth of field with the back row slightly soft. Tray only, isolated on a fully transparent background: no table, no cloth, no props, no cast shadow, no text, no logo.

**Crumbs:** Photorealistic macro food photograph of about 25 separate pieces of chopped pistachio, as if roughly chopped with a knife: irregular angular fragments and small crumbs, no shells, no whole nuts, no halves. Mixed sizes: many tiny crumbs, some medium pieces, three or four larger chunks. Muted natural green, some pieces with thin purple-brown skin still on, a few paler yellow-green inner bits. Match the lighting and colour of the reference baklava photo: soft window light from the upper left, warm natural tones, not saturated. Use the reference only for light and colour; do not include any baklava or tray. Pieces spread loosely over the frame with clear empty space between every piece, none touching or overlapping, all in sharp focus, viewed from about 25 degrees above. Isolated on a fully transparent background: no surface, no cast shadows, no text.
