# Athlon World withdrawal reconstruction

Scope: `/withdraw` presentation only. The supplied mobile reference is rebuilt
with responsive elements, separate marathon photography and an independent
page-style namespace. Native browser/status bars are not reproduced.

The real account balance and recipient wallets replace screenshot examples.
Existing query hooks, amount sanitization, 1,500 FCFA minimum, rounded-down 20%
fee, eligibility, account blocks, request identity, error/retry and cache refresh
remain in the existing financial component. No backend, database, provider,
authentication or administration rules were changed.

All six withdrawal instructions and real history, account-link, home and
notification destinations remain available. Success means a recorded request
awaiting manual verification, not a completed payout.

Verification used intercepted synthetic API data only. It covered amount
boundaries and fee rounding, recipient changes, pending/double-click protection,
retry with the same request UUID, success/reset/refresh, blocked and ineligible
accounts, active VIP eligibility, wallet errors/retry/empty state, eligibility
loading/errors and navigation. No live withdrawal was sent.

Responsive checks covered 320, 390, 430, 473, 768 and 1280px, including long
recipients and large balances/amounts. Inputs retain a 16px native font, with
wrapping presentation for empty hints and recipient summaries.

Known pre-existing contract drift: the generated withdrawal input documentation
still describes a 2,300 FCFA minimum, while the existing UI minimum is 1,500.
It is not runtime validation in this client. Contract cleanup is separate from
this presentation change; no live backend or production-schema check was made.
