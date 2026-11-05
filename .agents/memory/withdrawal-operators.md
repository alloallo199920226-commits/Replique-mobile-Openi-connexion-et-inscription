---
name: Withdrawal operators
description: Separation of withdrawal recipients from deposit collection configuration.
---

Les retraits doivent être illimités en nombre et sans plafond commercial de montant, dans la limite du solde disponible.

**Why:** L’utilisateur a demandé « Rend les retrai illimité et corrige le frontend », puis confirmé « Illimité ».

**How to apply:** Ne pas réintroduire de plafond journalier ou de plafond commercial par retrait. Préserver le minimum, les frais, l’éligibilité, les horaires, les réservations atomiques et la validation réelle des versements. Vérifier séparément les contraintes de production avant d’annoncer la correction en ligne.

Allow users to link Moov, MTN, Orange, Togocom and Wave withdrawal recipients without requiring an active merchant deposit channel.

**Why:** The owner requested these choices on the account-linking page; deposit collection configuration should not make manual withdrawal recipients unavailable.

**How to apply:** Keep operator-only recipients distinct from merchant channels. Do not interpret linking a recipient as enabling automated payouts or deposits. Preserve withdrawal eligibility, ownership, balance holds, fees, idempotency and administrative confirmation of actual disbursement. Previously channel-linked wallets retain their existing validation.

Manual withdrawal approval must not require a typed comment or transfer reference.

**Why:** The owner explicitly requested removing the mandatory prompt when validating a withdrawal.

**How to apply:** Keep explicit confirmation that the money was actually sent. A reference, when voluntarily supplied, remains unique. Do not substitute a fabricated reference, change balances again on approval, or weaken administrator authorization.

Pending-withdrawal reception numbers in administration should display and copy without the country calling prefix, with the copy button before the number; retain the original international wallet coordinates internally.

**Why:** The owner requested that country prefixes not precede the reception numbers in pending withdrawals and confirmed the copy button should be before the number.

**How to apply:** This is an administration presentation rule, not a change to stored recipient details or payment validation. Preserve national leading zeros, including Benin's `01`.

When changing withdrawal cards, verify the active paginated history renderer, not only the older overview-list renderers.

**Why:** The owner still saw international reception numbers and no copy button after publishing because the active queue used a separate card callback that bypassed the formatter.

**How to apply:** Exercise normal and administratively assisted pending queues through their actual history-card integration; a formatter unit test alone does not cover the screen.

Do not treat a corrected public JavaScript response as proof that an already-open administration is using it.

**Why:** The owner repeatedly reported the old mandatory payout prompt even though live asset requests contained the corrected handler. Reload instructions alone did not resolve their report.

**How to apply:** Account for the nested administration document and its independently cached scripts. For payout UI regressions, verify the actual button journey in a browser with mocked financial mutations; never approve a real withdrawal as a test.

Do not add a required global helper to admin card rendering solely through a separately cached bootstrap loader.

**Why:** A previously cached loader can omit a newly added helper while still fetching the latest admin script. A card-render exception can then leave the history displaying its earlier loading state.

**How to apply:** Keep small essential formatters within their consumer, version changed bootstraps, and test with the old loader as well as fresh assets. Rendering failures must show a safe error without financial actions, not block the queue indefinitely.
