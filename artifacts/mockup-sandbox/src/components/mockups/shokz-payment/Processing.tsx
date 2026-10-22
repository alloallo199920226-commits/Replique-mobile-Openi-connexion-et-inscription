import { PaymentExperience } from './_shared/PaymentExperience';
export function Processing({ amount = 500 }: { amount?: number }) {
  return <PaymentExperience state="processing" amount={amount} />;
}
