# Athlon World registration reference map

Reference: supplied 852 × 1846 image, rendered at 473 × 1024 for measurement.
The vertical scale is tied to `max(100svh, min(100vw, 480px) × 2.1649)` so the
composition scales proportionally on tall mobile viewports while remaining
scrollable on short screens.

| Element | Reference position at 473 × 1024 | Implementation |
| --- | --- | --- |
| Logo | x≈50–420, y≈35–160 | Transparent existing Athlon asset; 80% viewport width, centered, top 3.4% |
| Heading | center x≈236, baseline around y≈310 | centered heading; content begins at 59.62% of width or 27.54svh |
| Phone field | x≈25, y≈362, 423 × 61 | 89.44% content width; 62px max field height |
| Password field | x≈25, y≈438, 423 × 61 | shared pill field; 15px responsive vertical gap |
| Confirmation | x≈25, y≈514, 423 × 61 | same field treatment, independent visibility control |
| Invitation | x≈25, y≈590, 423 × 62 | optional plain-text field |
| Submit | x≈42, y≈684, 389 × 60 | 91.3% form width; centered; vivid Athlon green gradient |
| Login link | centered, y≈770 | centered underlined Wouter link below submit |
| Signature curve | begins around x≈171,y≈1013; right edge around y≈853 | responsive SVG Bézier curve anchored to bottom |

The photo and controls are separate layers. The reference photograph was
reconstructed as a clean background plate with the overlaid logo, form and
decorative curve removed. It is cropped as a centered square photograph covering
the upper 68.35% of the portrait stage; the transparent original logo is a separate
asset. All text, fields, controls, and the curve are rendered
as HTML/SVG. Errors and feedback stay in normal form flow so they push later
controls down rather than overlap them.

## Verification

The settled 473 × 1024 browser capture measured logo x47/y35, heading y282,
phone row x25/y363/w423/h61, subsequent rows y439/y515/y591, submit x43/y685/w386/h60,
and the login link box y764–800. Reference and rendered screenshots were resized
to the same dimensions and blended for comparison under the ignored
`generated-artifacts/athlon/` directory.

Browser verification used intercepted API responses only: required-field and
password-confirmation validation, independent visibility controls, optional and
prefilled referral codes, country loading failure/retry, server errors, pending
submission and successful navigation to `/home`. No real account was created.
Mobile 320px and 390px widths and a centered desktop layout were checked; error
messages and both actions remained reachable through normal vertical scrolling.
