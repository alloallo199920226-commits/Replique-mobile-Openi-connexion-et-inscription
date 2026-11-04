# Athlon World home reconstruction notes

## Reference and geometry

The implementation follows the supplied 683 × 1024 display reference (captured source: 1024 × 1536) and the French Athlon World reconstruction protocol. At the reference width, the centered application shell is 683 px wide with 12 px horizontal gutters. The home composition is intentionally measured around these landmarks:

- 66 px header, followed by a 270 px rounded hero.
- 104 px four-action shortcut rail.
- 145 px runner-space banner.
- 284 px asymmetric 2-column editorial grid: the left card spans both rows; the right cards occupy 121 px and 153 px rows, separated by 10 px.
- Fixed 98 px four-item bottom navigation including safe-area padding.

At smaller widths the card grid retains its asymmetric two-column hierarchy while sections and copy grow responsively. The layout is not a downscaled screenshot.

## Assets

The header uses `public/photos/athlon-home-logo.png`, the supplied transparent ATHLON WORLD logo/signature asset. The five independent photographic assets under `public/photos/athlon-home-*.webp` are used for hero, runner-space, preparation, finish-line and equipment imagery. They are individual image assets, not composited UI captures. The square hero photograph is framed with an offset crop to keep the athlete prominent while leaving the feature rail legible.

The visible home and navigation use the supplied reference screenshot as the source for wording, order and composition; no financial values, event dates or backend data are fabricated.

## Functionality retained

- Existing authenticated routes and account/notification integrations remain in place.
- Shortcut destinations remain `/recharge`, `/withdraw`, `/attendance`, and `/support`.
- Existing editorial actions continue to point to `/products`, `/tasks`, and `/about` as before.
- Product search still queries the existing product hook only when opened.
- Notification behavior remains the existing `HomeNotification` flow.
- The shared bottom navigation keeps its four existing routes and is restyled without changing page routing.

## Verification

Production build and TypeScript checks passed. A browser pass used intercepted
GET responses and a synthetic authenticated account; no real account or
financial operation was used. The initial notification was closed with its
normal control before comparing the home against the supplied reference.

At 683 × 1024, measured section heights are 66/270/104/145/284/98 pixels,
matching the intended header/hero/shortcuts/space/grid/navigation geometry.
The final card actions remain within their cards after typography refinement.
The 683px shell also centers correctly in a larger desktop viewport.

At 390 × 844 and 320 × 568 there is no horizontal document overflow and the
last card action can scroll fully above the fixed navigation. At 320px the
feature text wraps tightly rather than clipping outside the hero. Search
matching/empty states, Escape dismissal, notification reopening, four carousel
selectors, keyboard activation, and shared navigation active states were checked.
