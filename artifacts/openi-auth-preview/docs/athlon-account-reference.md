# ATHLON WORLD account page reconstruction

## Reference and asset provenance

- Visual reference: `attached_assets/D0FE3E6B-BBC1-4F05-BD65-27F1C7D01718_1793784680971.png` (852 × 1846 source, rendered reference 473 × 1024). Native iOS status-area pixels are excluded from the page layout.
- Copy and identity requirements: `attached_assets/Pasted-ATHLON-WORLD-MASTER-UI-RECONSTRUCTION-PROTOCOL-ULTRA-PR_1793784688584.txt`.
- Header logo/tagline: existing `public/photos/athlon-products-logo.png`.
- Tasks runner: existing `public/photos/athlon-products-hero.webp` (professional marathon runner).
- Profile runner: `public/photos/athlon-account-profile.webp` is the intended locally generated marathon portrait asset.
- No electronics/product imagery is used on the account page.

## Geometry

The page uses a 66px brand header, a fluid 124–136px profile banner, the balanced two-column financial panel, three compact horizontal actions, a runner task banner, and the two-row 5-column service grid. The fixed shared four-item navigation is placed within a floating rounded surface and padded for device safe areas; page bottom padding keeps the logout action scroll-accessible. At widths below 360px, typography and internal padding compress while labels wrap instead of clipping.

## Existing behavior retained

- `/my` route, `useAccount()` source data, dynamic FCFA formatting, blocked/banned/withdrawal warning, and existing session fallback behavior.
- Existing logout mutation, pending state, error display, auth reset, and navigation to `/login`.
- Existing routes: `/notifications`, `/recharge`, `/withdraw`, `/history`, `/tasks`, `/about`, `/support`, `/rules`, `/download`, `/bank`, `/password`, and `/gift`.
- Shared `BottomNav` and its established navigation targets; no payment, backend, or business logic changes.
- Existing dynamic-content and interactive `data-testid` hooks are retained or explicitly assigned to their corresponding elements.

## Verification

TypeScript and production build checks passed. The browser pass used intercepted
API responses and synthetic account data only; no live account or financial
operation was changed. It covered the 473px reference viewport, 390px and 320px
mobile widths, and the centered 480px desktop layout.

All financial and service links, both gift links, notifications and all four
navigation tabs reached their existing destinations. Banned, blocked and
withdrawal-blocked warnings remained visible with their corresponding fixtures.
Large financial values remained complete and separated on narrow screens; the
logout button was scrollable above the fixed navigation.

Mocked logout testing covered disabled pending controls, a rapid double click,
an error without clearing account data, and success clearing session data before
returning to login. A focused final visual check confirmed the white task title,
deep-green Recharge action, running-mark avatar and loaded marathon photos.
