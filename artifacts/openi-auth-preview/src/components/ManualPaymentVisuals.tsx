import type { Resource } from '@workspace/api-client-react';
import { BASE } from '../lib/ui';
import { norm } from '../lib/channels';
import { str } from '../lib/api';

export type CopyKey = 'cName' | 'cAcct' | 'cAmt' | 'cCode';

export function ManualPaymentBanner({ sub, alt }: { sub: string; alt: string }) {
  return <section className="oep-top" aria-label="ATHLON WORLD Pay">
    <img className="oep-top-img" src={`${BASE}photos/athlon-bank-hero.webp`} alt={alt} />
    <div className="oep-top-brand">
      <span className="oep-top-athlete"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="21" cy="4.5" r="2.8" /><path d="m14 9 5 2 3 5 6 1M16 10l-6 5 5 3 2 6M10 15 5 13M15 18l-6 8M18 24l6 4" /></svg></span>
      <div className="oep-top-lockup"><p className="oep-top-name">ATHLON <em>WORLD</em></p><p className="oep-top-signature">ENTREPRISE QUI ORGANISE DES COURSES</p></div>
    </div>
    <div className="oep-top-pay">
      <span className="oep-top-wallet" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 8h16a2 2 0 0 1 2 2v2h-5a2 2 0 0 0 0 4h5" /><circle cx="16" cy="14" r=".6" /></svg></span>
      <span className="oep-top-pay-copy"><strong>Pay</strong><small>{sub}</small></span>
    </div>
    <div className="oep-top-ribbon" aria-hidden="true" />
  </section>;
}

export function OperatorLogo({ r }: { r: Resource }) {
  const operator = str(r.data.operator);
  const n = norm(operator);
  const url = str(r.data.logo);
  const src = /^https:\/\//.test(url) ? url : n.includes('wave') ? `${BASE}pay/wave-logo.png` : n.includes('mtn') ? `${BASE}pay/mtn-logo.png` : n.includes('moov') ? `${BASE}pay/moov-africa-logo.png` : '';
  const brand = n.includes('mtn') ? ' operator-logo--mtn' : n.includes('moov') ? ' operator-logo--moov' : '';
  if (n.includes('wave')) return <span className="operator-logo operator-logo--wave"><img src={`${BASE}pay/wave-penguin.png`} alt="" /><small>WAVE</small></span>;
  return <span className={`operator-logo${brand}`}>{src ? <img src={src} alt="" /> : <span className="operator-logo-fallback">{operator.slice(0, 12)}</span>}</span>;
}

function StoreIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10h18l-2-6H5l-2 6Z" /><path d="M5 10v10h14V10M9 20v-6h6v6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" /></svg>;
}
function WalletIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 8h16a2 2 0 0 1 2 2v2h-5a2 2 0 0 0 0 4h5" /><circle cx="16" cy="14" r=".6" /></svg>;
}
function CoinsIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v5c0 1.7 3.6 3 8 3 1.5 0 2.9-.2 4-.5M4 10v5c0 1.7 3.6 3 8 3h1M4 15v4c0 1.7 3.6 3 8 3 1.7 0 3.2-.2 4.5-.6M20 14c0 1.1-1.8 2-4 2s-4-.9-4-2 1.8-2 4-2 4 .9 4 2Zm0 0v5c0 1.1-1.8 2-4 2s-4-.9-4-2v-5" /></svg>;
}

export function DepositInfoCards({ merchantLabel, accountLabel, amountLabel, merchant, account, amount, rawAmount, copyLabel, onCopy }: {
  merchantLabel: string;
  accountLabel: string;
  amountLabel: string;
  merchant: string;
  account: string;
  amount: string;
  rawAmount: string;
  copyLabel: string;
  onCopy: (value: string, key: CopyKey) => void | Promise<void>;
}) {
  const cards = [
    { label: merchantLabel, value: merchant, raw: merchant, key: 'cName' as const, test: 'merchant', Icon: StoreIcon },
    { label: accountLabel, value: account, raw: account, key: 'cAcct' as const, test: 'account', Icon: WalletIcon },
    { label: amountLabel, value: amount, raw: rawAmount, key: 'cAmt' as const, test: 'amount', Icon: CoinsIcon },
  ];
  return <div className="deposit-details">{cards.map(({ label, value, raw, key, test, Icon }) =>
    <div className="deposit-detail-card" key={key}>
      <span className="deposit-detail-icon"><Icon /></span>
      <span className="deposit-detail-label">{label}</span>
      <strong className="deposit-detail-value" data-testid={`text-${test}`}>{value}</strong>
      <button className="deposit-copy" type="button" onClick={() => onCopy(raw, key)} data-testid={`copy-${test}`}>{copyLabel}</button>
    </div>)}</div>;
}
