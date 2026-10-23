---
name: Withdrawal operators
description: Separation of withdrawal recipients from deposit collection configuration.
---

Allow users to link Moov, MTN, Orange, Togocom and Wave withdrawal recipients without requiring an active merchant deposit channel.

**Why:** The owner requested these choices on the account-linking page; deposit collection configuration should not make manual withdrawal recipients unavailable.

**How to apply:** Keep operator-only recipients distinct from merchant channels. Do not interpret linking a recipient as enabling automated payouts or deposits. Preserve withdrawal eligibility, ownership, balance holds, fees, idempotency and administrative confirmation of actual disbursement. Previously channel-linked wallets retain their existing validation.

Manual withdrawal approval must not require a typed comment or transfer reference.

**Why:** The owner explicitly requested removing the mandatory prompt when validating a withdrawal.

**How to apply:** Keep explicit confirmation that the money was actually sent. A reference, when voluntarily supplied, remains unique. Do not substitute a fabricated reference, change balances again on approval, or weaken administrator authorization.

Do not treat a corrected public JavaScript response as proof that an already-open administration is using it.

**Why:** The owner repeatedly reported the old mandatory payout prompt even though live asset requests contained the corrected handler. Reload instructions alone did not resolve their report.

**How to apply:** Account for the nested administration document and its independently cached scripts. For payout UI regressions, verify the actual button journey in a browser with mocked financial mutations; never approve a real withdrawal as a test.
