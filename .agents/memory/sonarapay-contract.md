---
name: SonaraPay live response differences
description: Differences between the supplied guide and actual authenticated payment-detail responses.
---

Treat the authenticated payment-detail transaction status as authoritative, not the nested raw operator response.

**Why:** An actual failed payment still contained an initial raw operator acknowledgement reporting pending and asking the customer to validate. The provider's final failure reason was null, so neither a precise failure cause nor delivery of the phone prompt could be established from that acknowledgement.

**How to apply:** Never credit from the raw acknowledgement or claim that a handset prompt arrived. If SonaraPay supplies no failure reason, report that uncertainty instead of guessing insufficient funds or user rejection.

The supplied guide describes snake_case transaction fields, but the live authenticated detail endpoint has also returned camelCase fields.

**Why:** The live transaction included countryCode, operatorId, customerPhone, failureReason and rawApiResponse, unlike the guide's examples.

**How to apply:** When evolving transaction validation or diagnostics, account for both documented and observed spellings. Never expose the raw provider response or customer information in client messages or logs.
