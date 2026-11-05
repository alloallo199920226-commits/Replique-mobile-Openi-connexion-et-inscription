import type { ManualDeposit } from '@workspace/api-client-react';

/** An internal request reference, not an operator's transfer receipt. */
export function manualDepositReference(deposit: Pick<ManualDeposit, 'id' | 'payer_phone' | 'receipt_reference'>): string {
  return deposit.receipt_reference || `MANUAL-REQUEST:${deposit.payer_phone}:${deposit.id}`;
}
