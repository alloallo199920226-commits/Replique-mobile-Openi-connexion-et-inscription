---
name: Withdrawal operators
description: Separation of withdrawal recipients from deposit collection configuration.
---

Allow users to link Moov, MTN, Orange, Togocom and Wave withdrawal recipients without requiring an active merchant deposit channel.

**Why:** The owner requested these choices on the account-linking page; deposit collection configuration should not make manual withdrawal recipients unavailable.

**How to apply:** Keep operator-only recipients distinct from merchant channels. Do not interpret linking a recipient as enabling automated payouts or deposits. Preserve withdrawal eligibility, ownership, balance holds, fees, idempotency and administrative confirmation of actual disbursement. Previously channel-linked wallets retain their existing validation.
