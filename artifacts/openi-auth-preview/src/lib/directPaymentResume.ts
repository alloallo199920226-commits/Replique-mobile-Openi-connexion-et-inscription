import type { Draft } from './idem';

type Candidate = {
  client_request_id?: string;
  amount: number;
  operator: string;
  payer_phone: string;
  status: string;
};

/** Resume exactly this submitted attempt, never a matching historical amount. */
export function findSubmittedPayment<T extends Candidate>(draft: Draft | null, requests: T[]): T | undefined {
  if (!draft?.direct_request_id || !draft.direct_operator || !draft.payer_phone) return undefined;
  return requests.find((request) =>
    request.client_request_id === draft.direct_request_id &&
    request.amount === draft.amount &&
    request.operator === draft.direct_operator &&
    request.payer_phone === draft.payer_phone);
}
