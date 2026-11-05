---
name: SonaraPay live response differences
description: Differences between the supplied guide and actual authenticated payment-detail responses.
---

Treat the authenticated payment-detail transaction status as authoritative, not the nested raw operator response.

**Why:** An actual failed payment still contained an initial raw operator acknowledgement reporting pending and asking the customer to validate. The provider's final failure reason was null, so neither a precise failure cause nor delivery of the phone prompt could be established from that acknowledgement.

**How to apply:** Never credit from the raw acknowledgement or claim that a handset prompt arrived. If SonaraPay supplies no failure reason, report that uncertainty instead of guessing insufficient funds or user rejection.

The SDK contract states that repeating the same `Idempotency-Key` returns the already-created payment. A recovery retry must retain that key and the original payer/operator/amount; it must not manufacture a fresh order to obtain another prompt.

**Why:** The owner reported missing prompts, and an unresolved request may already exist at the provider even when no reference reached the application. Replacing its identity risks a duplicate charge.

**How to apply:** Keep explicit customer recovery distinct from passive status checks, and never treat transport uncertainty as proof that a payment failed or a prompt was delivered. Do not assume idempotency is shared across different SDK keys.

The owner deleted the previous SDK key and explicitly requested that checkout work with the current key rather than asking for the deleted key again.

**Why:** The owner said “J'ai déjà suprimer l'ancienne clés” and then required the correction, references and prompt initiation for Benin.

**How to apply:** A key handover must require explicit customer consent warning of a possible new charge, retain the original request identity and an audit trail, and never occur from a page load or passive poll. A local request reference is not a provider reference or proof of prompt delivery.

The supplied guide describes snake_case transaction fields, but the live authenticated detail endpoint has also returned camelCase fields.

**Why:** The live transaction included countryCode, operatorId, customerPhone, failureReason and rawApiResponse, unlike the guide's examples.

**How to apply:** When evolving transaction validation or diagnostics, account for both documented and observed spellings. Never expose the raw provider response or customer information in client messages or logs.

The owner reports that another API key on the same SonaraPay account successfully triggers payments on another website.

**Why:** This contradicts assuming a general merchant-account outage solely from this integration's failures.

**How to apply:** Compare the working integration's endpoint, request formatting and per-key configuration before attributing failures to the entire account. Request sanitized code, never credentials in chat.

User-facing automatic-payment references should be stable `TXN…` display aliases, shared by payment screens and recharge history. Do not show a manual-payment switch inside the automatic checkout.

**Why:** The user explicitly requested frontend-only reference masking and removal of the manual option from automatic-payment screens.

**How to apply:** Keep original references for API requests, reconciliation, credits and administration; display aliases are not security credentials. Preserve the dedicated manual routes for Niger and Wave Côte d’Ivoire rather than disabling those operators.

Return the customer to the home page 10 seconds after an automatic payment is credited or definitively fails.

**Why:** The user requested an automatic return after either final outcome.

**How to apply:** Never redirect while payment or credit confirmation is pending. Cancel the timer if the customer retries or leaves the payment screen.

A newly selected recharge amount must show the operator and payer-phone form, not automatically resume any old request of the same amount.

**Why:** The owner reported being sent straight to “Résultat en cours de confirmation” after choosing 3,000 FCFA because a prior unresolved request shared that amount.

**How to apply:** Resume only a previously submitted checkout matching amount, operator and payer phone. Keep lost-response recovery and server-side deduplication; never cancel or mark an uncertain transaction failed just to reopen the form.
