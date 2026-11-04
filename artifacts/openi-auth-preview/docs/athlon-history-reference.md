# Athlon World history reconstruction

The supplied history reference applies to `/recharge/history`,
`/withdraw/history` and `/history`. The three global route labels remain
**Recharges**, **Retraits** and **Solde**. The header uses the race-organizer
signature; the panoramic athlete photograph is separate from responsive text,
controls and cards. Native browser/status bars are not part of the page.

Existing transaction queries, reference-display helper, status interpretation,
amount/date formatting, freshness and pagination remain unchanged. Withdrawal
records retain received amounts. The deposit view still includes actual manual
requests, receipt references, rejection notes and pending-request polling.
The balance view retains signed activity amounts and both original type filters.

Only presentation changed. No authentication, financial API, database, payment
provider or administrative rule was modified. New styles and keyframes use an
independent `athh-` namespace, including reduced-motion handling.

Verification uses synthetic intercepted GET responses and blocks all mutations.
It checks status fidelity, manual records, page transitions and busy controls,
the three destinations, activity filters, empty/loading/error/retry states,
long content, narrow viewports and desktop centering. No real transactions are
created or changed by these checks.
