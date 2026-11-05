---
name: Publish constraint drift
description: A clean Publish diff does not prove PostgreSQL CHECK constraints match development.
---

Verify actual production CHECK definitions before promising that republishing will synchronize a financial threshold.

**Why:** Production inspection confirmed a withdrawal minimum CHECK of 2,200 while development enforced 1,500, yet explainSchemaDiff reported hasDiff=false and no statements. The generic database-unavailable message concealed a deterministic constraint rejection.

**How to apply:** Use read-only production catalog queries and compare with development. Check both floors and ceilings across pending requests and settled records: one flow can have multiple independently stale constraints. If the Publish diff omits a constraint change, report the unresolved synchronization issue explicitly. Do not add startup/build-time DDL, invent a production migration script, overwrite production data, or bypass read-only production access.
