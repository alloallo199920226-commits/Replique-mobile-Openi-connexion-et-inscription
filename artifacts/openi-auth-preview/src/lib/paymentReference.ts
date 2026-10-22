/**
 * Stable display alias only. Not a security boundary or an accounting ID:
 * all requests, reconciliation and administrator records keep the original.
 */
export function paymentReference(reference: string | null | undefined): string {
  if (!reference) return '—';
  let hash = 14695981039346656037n;
  for (const char of reference) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(char.codePointAt(0)!)) * 1099511628211n);
  }
  return `TXN${(hash % 1_000_000_000_000n).toString().padStart(12, '0')}`;
}

export function historyPaymentReference(reference: string, channel?: string): string {
  const automatic = /^PAY-/i.test(reference) || /^[a-z]+_(?:bj|tg|ci|bf|cm)$/i.test(channel || '') || channel === 'Recharge mobile';
  return automatic ? paymentReference(reference) : reference;
}
