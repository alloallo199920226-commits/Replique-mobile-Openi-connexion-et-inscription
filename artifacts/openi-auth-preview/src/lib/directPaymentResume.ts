import type { Draft } from './idem';

type Candidate = {
  amount: number;
  operator: string;
  payer_phone: string;
  status: string;
};

const RESUMABLE = new Set(['pending', 'processing', 'settling', 'unknown', 'otp_required', 'review']);

/** An amount-only draft is a new checkout, not permission to resume an old payment. */
export function findSubmittedPayment<T extends Candidate>(draft: Draft | null, requests: T[]): T | undefined {
  if (!draft?.direct_operator || !draft.payer_phone) return undefined;
  return requests.find((request) =>
    request.amount === draft.amount &&
    request.operator === draft.direct_operator &&
    request.payer_phone === draft.payer_phone &&
    RESUMABLE.has(request.status));
}
