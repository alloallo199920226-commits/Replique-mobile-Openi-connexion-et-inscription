---
name: Openi clone authorization
description: Ownership and expanded authorization for the Openi account platform.
---

The user stated that the referenced Openi site belongs to them. They initially requested a visual-only study, then explicitly approved applying the supplied backend specification to this project, including real accounts and a financial ledger while preserving the existing frontend.

**Why:** After the visual-only prototype, the user selected “Appliquer le cahier des charges au projet actuel” when told that this would replace the previous demonstration-only scope.

**How to apply:** Real secure registration, sessions and persistent account data are authorized. Preserve the frontend identity. Do not launch real payment collections during tests, connect to the original project's production database, or invent financial rules.

The user subsequently requested functioning user/admin features beyond the earlier disabled-page scope, not a demonstration. The initial exclusion list is not a permanent instruction to leave all these pages nonfunctional.

**Why:** The user explicitly said “l'utilisateur et administration et toutes autres fonctionnalités devront marcher correctement.”

**How to apply:** Build real operations rather than mock successes. Where screenshot amounts or financial conditions contradict the approved specification or are incomplete, obtain the missing rules before changing credits, debits or automated payouts.

The user requested the Règlement page text as shown in their reference, then chose the existing backend financial policy when asked to resolve the conflicting amounts.

**Why:** Visual/text fidelity is a separate request from authorizing new financial calculations; reference values conflict with the previously approved backend specification.

**How to apply:** Preserve reference layouts, but do not reintroduce the screenshot's conflicting signup or commission promises into operational notices. The owner explicitly selected “Conserver le backend : bonus 2 300, commissions 40 / 2 / 1 au premier dépôt.”

The user explicitly authorized activating product purchases, income, referral commissions, attendance, tasks, gift codes, deposits and withdrawals, and supplied a separate manual-payment frontend. Withdrawal wallet choices must follow the account country and available administrative channels.

**Why:** The user requested functioning financial features rather than disabled reference pages, while explicitly distinguishing manual payment from SonaraPay.

**How to apply:** This supersedes the previous exclusions for those features, not the need to resolve contradictory or missing financial terms. Manual-payment instructions or a client confirmation are never evidence that funds arrived; require administrative verification before crediting.

The user subsequently selected the direct API of sonarapay.app for collections, superseding the earlier request to keep SonaraPay disabled.

**Why:** The user stated “Nous allons utiliser le direct api de sonarapay.app” and supplied its API guide.

**How to apply:** Integrate SDK Payin, not hosted Gopay. Keep credentials server-only and request the SDK key securely before activation. Do not initiate real collections during tests. Withdrawals remain separate: the supplied API is payin-only.

“Réserver Niger sur manuel et wave Côte-d'Ivoire aussi sur manuel.”

**Why:** The user explicitly excluded these cases from the direct SonaraPay integration.

**How to apply:** Keep all Niger deposits and Wave Côte d’Ivoire deposits manual, even if SonaraPay lists these operators. Enforce the exclusion server-side as well as in the interface.

For task milestone rewards, the owner clarified: “Une fois le cumul atteint les fond sont versés une seule fois immédiatement (versement unique)”.

**Why:** Some screenshots call these rewards daily salaries, but the owner expressly chose a one-time payout on reaching the threshold.

**How to apply:** Do not turn team milestones into recurring salaries. Use the screenshot thresholds as references, with a single reward per reached threshold; keep product daily income separate.

Newly generated referral codes must contain exactly eight characters, using uppercase letters and digits only.

**Why:** The user explicitly requested this format.

**How to apply:** Preserve uniqueness with database conflict handling. Do not silently rotate existing codes or break shared invitation links when changing future generation.
