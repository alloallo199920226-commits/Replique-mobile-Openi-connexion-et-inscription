---
name: Diagnostic arithmetic
description: Avoid misleading payment-reference comparisons from unsigned BigInt calculations in the tool runtime.
---

Run unsigned 64-bit payment-reference calculations in workspace Node, not the durable CodeExecution runtime.

**Why:** The same `BigInt.asUintN(64, …)` calculation produced negative remainder aliases in CodeExecution but positive aliases matching the actual browser when run in Node. This was a diagnostic-runtime discrepancy, not an application-reference bug.

**How to apply:** When matching an on-screen reference to a stored request, execute the existing algorithm with Node. Do not change stored identifiers or the application algorithm based on a mismatching CodeExecution calculation.
