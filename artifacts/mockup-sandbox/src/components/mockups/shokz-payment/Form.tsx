import { PaymentExperience } from './_shared/PaymentExperience';
export function Form({ amount = 500 }: { amount?: number }) {
  return <PaymentExperience state="form" amount={amount} />;
}
