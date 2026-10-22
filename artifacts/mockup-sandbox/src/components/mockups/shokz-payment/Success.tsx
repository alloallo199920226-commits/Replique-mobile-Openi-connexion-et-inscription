import { PaymentExperience } from './_shared/PaymentExperience';
export function Success({ amount = 500 }: { amount?: number }) {
  return <PaymentExperience state="success" amount={amount} />;
}
