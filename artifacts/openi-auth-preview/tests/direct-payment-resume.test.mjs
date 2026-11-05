import assert from 'node:assert/strict';
import test from 'node:test';
import { findSubmittedPayment } from '../src/lib/directPaymentResume.ts';

const body = { amount: 3000, operator: 'mtn_bj', payer_phone: '+2290100000000' };
const old = { ...body, client_request_id: 'old-attempt', status: 'unknown', id: 'old-payment' };
const current = { ...body, client_request_id: 'current-attempt', status: 'processing', id: 'current-payment' };
const draft = { amount: 3000, direct_operator: body.operator, payer_phone: body.payer_phone, direct_request_id: 'current-attempt', created_at: Date.now() };

test('fresh amount or legacy draft never resumes a matching historical payment', () => {
  assert.equal(findSubmittedPayment({ amount: 3000, created_at: Date.now() }, [old]), undefined);
  assert.equal(findSubmittedPayment({ ...draft, direct_request_id: undefined }, [old]), undefined);
});

test('only the exact submitted attempt can resume, regardless of list order', () => {
  assert.equal(findSubmittedPayment(draft, [old, current]), current);
  assert.equal(findSubmittedPayment(draft, [current, old]), current);
  assert.equal(findSubmittedPayment({ ...draft, direct_request_id: 'new-attempt' }, [old, current]), undefined);
});

test('same UUID with conflicting payer or amount is not resumed', () => {
  assert.equal(findSubmittedPayment(draft, [{ ...current, amount: 6000 }]), undefined);
  assert.equal(findSubmittedPayment(draft, [{ ...current, payer_phone: '+2290100000001' }]), undefined);
});

test('reload preserves the exact attempt including its final result', () => {
  const failed = { ...current, status: 'failed' };
  assert.equal(findSubmittedPayment(draft, [old, failed]), failed);
});
