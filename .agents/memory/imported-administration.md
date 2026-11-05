---
name: Imported administration
description: Owner-approved administration import, financial-policy precedence and data-preservation constraints.
---

The owner chose “Adopter aussi les règles du ZIP, après préparation d’une migration” for the supplied administration.

**Why:** Explicit owner approval supersedes the earlier choice to retain Open-Ear's previous withdrawal rules.

**How to apply:** The owner now requires a minimum deposit of 300 FCFA for automatic and manual deposits, a minimum withdrawal of 1,500 FCFA, a 1,500 FCFA welcome bonus and 200 FCFA daily check-in. The unchanged withdrawal rules are 20% fees rounded down, net = gross minus fees, and normal hours 10:00–18:00 Africa/Casablanca. An unexpired purchased product or active administrative VIP qualifies. Keep existing balances, earlier bonuses and submitted requests' recorded fees and net amounts unchanged, including idempotent retries and settlement after policy changes.

Do not replace existing identities, referral relationships, account ledgers or balances with the imported empty schema or a second database.

**Why:** The chosen option explicitly requires preparing a migration, not destroying existing platform data.

**How to apply:** Import the actual supplied interface, adapt its API to existing account/finance services, and use additive development migrations. Preserve authentication, CSRF, idempotency and explicit confirmations of externally received/sent funds. Do not enable SonaraPay as part of this import.

Read the archive's real backend behavior rather than trusting every label in its frontend.

**Why:** Its frontend advertised Algeria/midnight hours while its actual withdrawal implementation uses Casablanca/18:00; it also offers UI modules its backend explicitly rejects.

**How to apply:** Preserve truthful non-connected states for blog/support reception/provider activation/bulk deletion instead of fake success. Keep existing working attendance/tasks, and the native administration's content/audit tools. Update customer financial instructions, including notification text, when policy changes; this is not permission for an unrelated home/notification redesign.
