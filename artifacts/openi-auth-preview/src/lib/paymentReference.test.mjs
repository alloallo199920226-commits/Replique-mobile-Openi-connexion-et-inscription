import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { paymentReference, historyPaymentReference } from './paymentReference.ts';

const ref = 'PAY-12345678-1234-4567-8910-123456789012';
test('display alias is stable, numeric and short', () => {
  const alias = paymentReference(ref);
  assert.match(alias, /^TXN\d{12}$/);
  assert.equal(paymentReference(ref), alias);
  assert.notEqual(alias, paymentReference(`${ref}-other`));
  assert.equal(ref, 'PAY-12345678-1234-4567-8910-123456789012');
});
test('payment and recharge history use the same alias', () => {
  assert.equal(historyPaymentReference(ref, 'mtn_bj'), paymentReference(ref));
  assert.equal(historyPaymentReference(ref), paymentReference(ref));
  assert.equal(historyPaymentReference('other-provider-reference', 'moov_ci'), paymentReference('other-provider-reference'));
});
test('manual receipts and withdrawals are not altered', () => {
  assert.equal(historyPaymentReference('MANUAL-123', 'Recharge manuelle'), 'MANUAL-123');
  assert.equal(historyPaymentReference('RECEIPT-123', 'Wave'), 'RECEIPT-123');
  assert.equal(paymentReference(null), '—');
  assert.equal(paymentReference(undefined), '—');
});
