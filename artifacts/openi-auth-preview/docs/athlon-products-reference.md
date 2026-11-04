# ATHLON WORLD catalogue reconstruction

## Reference and implementation

- Source: `attached_assets/110BB270-3D1C-4644-8CB8-2CFD19082C18_1793783753315.png`, supplied at 852 × 1846 and displayed as the equivalent 473 × 1024 mobile reference.
- Reconstruction is scoped to `/products`: the brand header, marathon hero, “Mes produits” heading, VIP catalogue cards, and the existing shared bottom navigation.
- The reference phone status bar is native device chrome and is deliberately not recreated. The app header begins at the top of the web viewport.
- Uses the supplied `public/photos/athlon-products-logo.png` logo/signature and the dedicated `athlon-products-hero.webp` and `athlon-products-vip1.webp` … `vip5.webp` sports photography assets. VIP image selection is derived from the VIP number in the resource name, independent of price sorting.
- The catalog component owns presentation and local search/carousel state only. `Products()` retains the real active product query, price ordering, account balance, confirmation and insufficient-funds copy, idempotent purchase mutation, retry/cancel guard, and success refresh/navigation.
- All displayed price, daily income, and duration values come from active API resources. The fifth VIP remains in the full scrollable catalogue even though it is below the reference viewport.

## Reference geometry

At the 473 px equivalent viewport, the app header is approximately 70 px tall; the hero is 236 px high with 24 px rounded corners; the catalogue title row is about 66 px; and cards are 117 px minimum with 11 px gaps. Cards use a left sports image, central resource-derived details, and a right purchase action. On small screens the card grid compresses only to a readable minimum, and the shared fixed navigation retains bottom safe-area padding.

## Decisions

- Hero dots are real buttons; focus pauses automatic transitions and reduced-motion preferences disable animation.
- The hero CTA anchors to the real product catalogue; “Voir tout” and the notification bell point to existing routes.
- Search is a dismissible, accessible filter over the real catalogue rather than a new route.
- No event registration, financial values, resources, or purchase behavior are fabricated.

## Verified behavior

TypeScript and production build checks passed. Browser verification intercepted
all API requests and used synthetic catalog/account/owned-product fixtures, with
no real purchase or account debit. The catalogue was checked at 473, 390 and
320px widths and in a centered 480px desktop column.

All five VIP rows remain available, inactive resources are excluded, and changed
fixture income/duration values appear rather than screenshot constants. Empty,
fetch-error/retry, search, carousel and insufficient-balance states were checked.
The confirmation flow retained the exact product/expected-price payload, disabled
pending controls and the same idempotency key after a simulated failure/retry.
Mocked success refreshed the account/catalog/ownership queries and navigated to
the existing owned-products page.

The owned-products hero and thumbnails were also switched to sports imagery so
the post-purchase destination does not reintroduce electronics. Ownership,
administrative-grant presentation and all financial snapshot data are unchanged.
