---
name: Imported administration
description: Owner-approved administration import, financial-policy precedence and data-preservation constraints.
---

The owner chose “Adopter aussi les règles du ZIP, après préparation d’une migration” for the supplied administration.

**Why:** Explicit owner approval supersedes the earlier choice to retain Open-Ear's previous withdrawal rules.

**How to apply:** The owner now requires a minimum deposit of 3,000 FCFA for automatic and manual deposits, a minimum withdrawal of 1,500 FCFA, a 1,500 FCFA welcome bonus and 200 FCFA daily check-in. Withdrawal fees remain 20% rounded down, net = gross minus fees. The owner changed normal hours to 10:00–00:00 Nigeria time (Africa/Lagos, UTC+1); midnight closes the preceding day's window. An unexpired purchased product or active administrative VIP qualifies. Keep existing balances, earlier bonuses and submitted requests' recorded fees and net amounts unchanged, including idempotent retries and settlement after policy changes.

Do not replace existing identities, referral relationships, account ledgers or balances with the imported empty schema or a second database.

Explicit exception: the owner later requested an administration option to erase all existing users and their activity immediately. This is an intentional destructive maintenance action, not a display-only reset or a seven-day age filter.

**Why:** The owner clarified: « Je veux vider toute les anciens utilisateurs et leur activités ajouter une option dans l'administration ... le faire immédiatement ».

**How to apply:** Keep products, merchant channels, site settings and the independent administration security journal/session. Require authenticated administrative re-confirmation, exact typed consent and a fresh snapshot, with atomic deletion and safe retries. Preserve registrations after the confirmed snapshot. Disable redeemed gift codes rather than refilling their quotas when redemption history is removed. Do not execute a real purge merely to verify the feature.

**Why:** The chosen option explicitly requires preparing a migration, not destroying existing platform data.

**How to apply:** Import the actual supplied interface, adapt its API to existing account/finance services, and use additive development migrations. Preserve authentication, CSRF, idempotency and explicit confirmations of externally received/sent funds. Do not enable SonaraPay as part of this import.

Read the archive's real backend behavior rather than trusting every label in its frontend.

**Why:** The imported frontend originally advertised Algeria/midnight hours while its backend enforced Casablanca/18:00; those original labels were not authoritative. The owner later explicitly replaced that schedule with Nigeria/00:00. The imported UI also offers modules its backend explicitly rejects.

**How to apply:** Preserve truthful non-connected states for blog/support reception/provider activation/bulk deletion instead of fake success. Keep existing working attendance/tasks, and the native administration's content/audit tools. Update customer financial instructions, including notification text, when policy changes; this is not permission for an unrelated home/notification redesign.
