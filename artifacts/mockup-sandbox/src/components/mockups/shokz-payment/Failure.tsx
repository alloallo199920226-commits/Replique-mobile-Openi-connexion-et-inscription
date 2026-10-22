import { PaymentExperience } from './_shared/PaymentExperience';
export function Failure({ amount = 500 }: { amount?: number }) {
  return <PaymentExperience state="failure" amount={amount} />;
}
