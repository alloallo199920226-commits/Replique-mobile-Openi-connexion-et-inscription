import { useState, type FormEvent } from 'react';
import { PaymentFrame } from './_shared/PaymentFrame';
import { usePayLang } from './_shared/payI18n';
import './_group.css';

// Extracted form branch of the actual DirectPay page. Server-owned amount and
// operators are fixtures here; no API clients, credentials or payment mutations.
const operators = [
  { id: 'mtn_bj', name: 'MTN Mobile Money' },
  { id: 'moov_bj', name: 'Moov Money' },
  { id: 'celtiis_bj', name: 'Celtiis Cash' },
];

export function Current() {
  const { lang } = usePayLang();
  const en = lang === 'en';
  const t = {
    sub: en ? 'Direct Mobile Money payment' : 'Paiement Mobile Money direct',
    amount: en ? 'Payment amount' : 'Montant du paiement',
    pick: en ? 'Choose your Mobile Money operator' : 'Choisissez votre opérateur Mobile Money',
    group: en ? 'Payment operator' : 'Opérateur de paiement',
    phone: en ? 'Mobile Money number that will pay' : 'Numéro Mobile Money qui paiera',
    phonePh: en ? 'Your number' : 'Votre numéro',
    pay: en ? 'Pay now' : 'Payer maintenant',
    explicit: en ? 'Nothing starts until you press the button. You then approve on your phone.' : 'Le paiement ne démarre que lorsque vous appuyez sur le bouton. Vous validerez ensuite sur votre téléphone.',
    manual: en ? 'Pay manually instead' : 'Payer manuellement à la place',
  };
  const [sel, setSel] = useState('mtn_bj');
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState('');
  const chosen = operators.find(o => o.id === sel);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setErr(en ? 'Design preview — no payment is initiated.' : 'Aperçu du design — aucun paiement n’est initié.');
  };
  return (
    <PaymentFrame className="deposit-page deposit-page--operator oep-direct" step="design-current">
      <main className="oep-page"><section className="deposit-card"><div className="deposit-content"><div className="deposit-body">
        <header className="deposit-card-header">
          <h1 className="deposit-brand"><span>Open-Ear</span> <em>Pay</em><small>{t.sub}</small></h1>
          <button className="deposit-close" type="button" aria-label="Fermer" onClick={() => setErr(en ? 'Design preview — navigation is isolated.' : 'Aperçu du design — navigation isolée.')}>×</button>
        </header>
        <div className="deposit-amount-bar"><span className="deposit-amount-label">{t.amount}</span><strong className="deposit-amount-value">FCFA 500</strong></div>
        <form onSubmit={submit} noValidate>
          <h2 className="deposit-section-title">{t.pick}</h2>
          <div className="deposit-operator-set"><div className="deposit-operator-options" role="group" aria-label={t.group}>
            {operators.map(o => <div key={o.id} className="deposit-operator-choice">
              <button type="button" className="deposit-operator" aria-pressed={chosen?.id === o.id} onClick={() => setSel(o.id)}>
                <span className="deposit-operator-name">{o.name}</span><span className="deposit-check" aria-hidden="true">✓</span>
              </button>
            </div>)}
          </div></div>
          <label className="deposit-phone-label" htmlFor="current-phone">{t.phone}</label>
          <div className="deposit-phone-wrap"><span className="deposit-phone-prefix">+229</span>
            <input className="deposit-phone-input" id="current-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder={t.phonePh} maxLength={24} value={phone} onChange={e => setPhone(e.target.value)} />
          </div>
          <button className="deposit-submit" type="submit"><span>{t.pay}</span><span aria-hidden="true">→</span></button>
          <p className="deposit-form-warning">{t.explicit}</p>
        </form>
        {err && <p className="deposit-form-status" role="status">{err}</p>}
        <button type="button" className="oep-allreq" onClick={() => setErr(en ? 'Manual payment remains available in the application.' : 'Le paiement manuel reste disponible dans l’application.')}>{t.manual}</button>
      </div></div></section></main>
    </PaymentFrame>
  );
}
