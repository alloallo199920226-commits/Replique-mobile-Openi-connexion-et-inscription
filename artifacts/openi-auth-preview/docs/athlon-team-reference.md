# Verified behavior

TypeScript and production build checks passed. Browser checks used intercepted
API responses and synthetic team/config/account data, with no live account edits
or payment requests.

The 473px reference viewport and widths 320, 375, 390, 414, 430, 768 and 1280px
were checked for overflow, readable stats, safe fixed navigation and complete
policy text. Long invitation codes/URLs and large counts/reward amounts wrapped
without clipping or column overlap. Copy controls measure 44×44px.

Both clipboard buttons wrote the exact dynamic code and origin/base-path-derived
registration URL. Rejected and unavailable clipboard cases showed explicit error
feedback while preserving selectable text. Loading, error/retry, all three detail
filters, aggregate links, header controls and the existing notification modal
were also verified. A final visual check confirmed the normal nine-character
code remains on one line and the lower green arch does not obscure the runner.
# ATHLON WORLD — Team page reference

## Scope
The `/team` screen now owns its presentation in `src/pages/focusedTeam.tsx` and `src/pages/team.css`. `Main.tsx` imports and re-exports `Team`; its adjacent `My` and `Recharge` implementations and the existing `/team/details` workflow remain intact. No backend, API, authentication, commission logic, or navigation component was changed.

## Reference geometry and visual treatment
Source: `attached_assets/2B61678A-0FC4-4A70-9BF6-26EE81B79720_1793786787849.png` (852 × 1846 reference capture, displayed at 473 × 1024 including 67 px native browser chrome). Measurements below subtract that 67 px chrome; it is not recreated in the app.

- Centered, pale neutral mobile canvas; white ATHLON WORLD logo header with back and notification controls, about 72 px tall.
- Cinematic deep-forest running-athlete hero, about 246 px high, overlapping the invitation panel by 8 px.
- Compact two-column invitation panel; dynamic code and origin/base-aware invite URL are visible and selectable. Its copy controls show the required COPIER label.
- Three distinct Lv1–Lv3 metallic-accent level strips, 80 px minimum height, 9 px gaps; all rates, member counts, and FCFA rewards use API data.
- Tinted commission policy panel; fixed four-item existing BottomNav with Équipe active.
- Reinterpreted swooshes and custom SVG shield/laurel badges keep the sports identity without reproducing device/browser framing.

The updated hero expects `public/photos/athlon-team-hero.webp`; this newly commissioned athlete asset is managed by the parent task. The header uses the existing `athlon-products-logo.png`.

## Data and behavior
`useGetTeam`, `useConfig().data`, `BASE`, `photo`, `ErrorBox`, `Loading`, and the shared `BottomNav` are retained. Team aggregates remain available as compact detail links, with legacy test IDs preserved. Every level is rendered from `t.levels` and links to `/team/details?level=N`. The policy text retains the first-deposit-only and no-retroactivity conditions and highlights configured rates, falling back to actual level rates when configuration is unavailable. Copy feedback reports success only after clipboard write resolves; denied/unavailable clipboard access produces explicit failure and preserves selectable source text.

Responsive rules adapt the referral panel and metric columns at 320–473 px and center the main column on desktop. Reduced-motion preferences disable decorative animation.
