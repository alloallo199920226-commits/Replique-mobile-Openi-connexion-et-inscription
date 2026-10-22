import { useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, Clock3, Coins, Headphones, History, LockKeyhole, Smartphone, X } from 'lucide-react';
import { usePayLang } from './payI18n';
import './PaymentExperience.css';

export type PaymentState = 'form' | 'processing' | 'success' | 'failure';

const words = {
  fr: {
    mock: 'APERÇU · MAQUETTE', demo: 'DÉMO — aucun paiement réel',
    headlineA: 'UNE VISION', headlineB: 'PLUS CLAIRE', subA: 'DES LUNETTES', subB: 'POUR UN MEILLEUR DEMAIN',
    provider: 'Paiement Mobile Money direct', amount: 'Montant du paiement',
    choose: 'Choisissez votre opérateur Mobile Money', operators: 'Opérateurs de paiement',
    phone: 'Numéro Mobile Money qui paiera', placeholder: 'Votre numéro', pay: 'Payer maintenant',
    secure: 'Paiement sécurisé · Validation sur votre téléphone', manual: 'Payer manuellement à la place',
    note: 'Aucun paiement ne sera initié dans cette maquette.',
    invalid: 'Saisissez un numéro béninois valide de 10 chiffres.', demoStatus: 'Aperçu du design — aucun paiement n’a été initié.',
    sending: 'Vérification…', processing: 'Paiement en cours de traitement', refDemo: 'Aucune référence réelle — aperçu de maquette',
    confirm: 'Confirmez sur votre téléphone.', updates: 'État statique de démonstration — aucune vérification en cours.',
    success: 'Paiement crédité !', credited: 'Votre solde a été crédité avec succès.',
    history: 'Voir l’historique', back: 'Retour à Recharger',
    failure: 'Paiement échoué', failed: 'Le paiement n’a pas abouti. Vous pouvez en lancer un nouveau.',
    again: 'Nouveau paiement', close: 'Fermer', dialogManual: 'Paiement manuel indisponible dans cette maquette.',
    dialogHistory: 'Historique indisponible — cette maquette ne contient aucune transaction.',
    dialogClose: 'Fermer la fenêtre', selectDemo: 'Quitter le paiement',
    formChoice: 'Revenir au formulaire', processChoice: 'Voir le traitement', successChoice: 'Voir la réussite (démo)', failureChoice: 'Voir l’échec (démo)',
    footer: 'PRÉCISION À CHAQUE DÉTAIL', assurances: ['PAIEMENT SÉCURISÉ', 'CRÉDIT IMMÉDIAT', 'SERVICE FIABLE', 'ASSISTANCE 24H/24'],
    available: 'Disponible en maquette', noCharge: 'Aucun débit', noReference: 'Pas de référence réelle',
  },
  en: {
    mock: 'PREVIEW · MOCKUP', demo: 'DEMO — no real payment',
    headlineA: 'A CLEARER', headlineB: 'POINT OF VIEW', subA: 'EYEWEAR', subB: 'FOR A BETTER TOMORROW',
    provider: 'Direct Mobile Money payment', amount: 'Payment amount',
    choose: 'Choose your Mobile Money operator', operators: 'Payment operators',
    phone: 'Mobile Money number that will pay', placeholder: 'Your number', pay: 'Pay now',
    secure: 'Secure payment · Approval on your phone', manual: 'Pay manually instead',
    note: 'No payment will be initiated in this mockup.',
    invalid: 'Enter a valid 10-digit Beninese phone number.', demoStatus: 'Design preview — no payment was initiated.',
    sending: 'Checking…', processing: 'Payment processing', refDemo: 'No real reference — mockup preview',
    confirm: 'Confirm on your phone.', updates: 'Static mockup state — no payment check is active.',
    success: 'Payment credited!', credited: 'Your balance has been credited successfully.',
    history: 'View history', back: 'Back to top-up',
    failure: 'Payment failed', failed: 'The payment did not go through. You can start a new one.',
    again: 'New payment', close: 'Close', dialogManual: 'Manual payment is unavailable in this mockup.',
    dialogHistory: 'History is unavailable — this mockup contains no transactions.',
    dialogClose: 'Close dialog', selectDemo: 'Leave payment',
    formChoice: 'Return to form', processChoice: 'View processing', successChoice: 'View success (demo)', failureChoice: 'View failure (demo)',
    footer: 'PRECISION IN EVERY DETAIL', assurances: ['SECURE PAYMENT', 'IMMEDIATE CREDIT', 'RELIABLE SERVICE', '24/7 SUPPORT'],
    available: 'Mockup preview', noCharge: 'No charge', noReference: 'No real reference',
  },
} as const;

type Props = { state: PaymentState; amount?: number; children?: ReactNode };

export function PaymentExperience({ state, amount = 500, children }: Props) {
  const { lang, setLang } = usePayLang();
  const t = words[lang];
  const [dialog, setDialog] = useState<'manual' | 'history' | 'navigation' | null>(null);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);
  const phoneRef = useRef<HTMLInputElement>(null);
  const go = (name: PaymentState) => { window.location.href = `/__mockup/preview/shokz-payment/${name === 'form' ? 'Form' : name === 'processing' ? 'Processing' : name === 'success' ? 'Success' : 'Failure'}`; };
  const formatted = new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US').format(amount);

  return (
    <main className="shokz-pay" lang={lang}>
      <div className="sp-grain" aria-hidden="true" />
      <div className="sp-page">
        <header className="sp-hero">
          <div className="sp-topline">
            <BrandLogo />
            <div className="sp-language" role="group" aria-label={lang === 'fr' ? 'Langue' : 'Language'}>
              {(['fr', 'en'] as const).map((locale) => (
                <button key={locale} type="button" lang={locale} aria-pressed={lang === locale}
                  onClick={() => setLang(locale)}>{locale.toUpperCase()}</button>
              ))}
            </div>
          </div>
          <div className="sp-hero-copy">
            <h1><span>{t.headlineA}</span><strong>{t.headlineB}</strong></h1>
            <p>{t.subA}<br />{t.subB}</p>
          </div>
          <img className="sp-hero-photo" src="/__mockup/images/shokz-payment/eyewear-hero.jpg" alt="" />
          <div className="sp-hero-rule" aria-hidden="true" />
        </header>

        {state === 'form' ? (
          <section className="sp-shell sp-form-shell" aria-labelledby="sp-form-title">
            <div className="sp-demo-line"><span>{t.mock}</span><span>{t.demo}</span></div>
            <ProviderHeader titleId="sp-form-title" amount={formatted} t={t} />
            <form className="sp-form" onSubmit={(event) => {
              event.preventDefault();
              if (busy.current) return;
              const digits = phoneRef.current?.value.replace(/\D/g, '') ?? '';
              if (digits.length !== 10 || !digits.startsWith('01')) {
                setMessage(t.invalid);
                phoneRef.current?.focus();
                return;
              }
              busy.current = true;
              setSubmitting(true);
              setMessage('');
              window.setTimeout(() => {
                busy.current = false;
                setSubmitting(false);
                setMessage(t.demoStatus);
              }, 420);
            }} noValidate>
              <fieldset className="sp-operators">
                <legend>{t.choose}</legend>
                <OperatorCards label={t.operators} />
              </fieldset>
              <label className="sp-phone-label" htmlFor="sp-phone">{t.phone}</label>
              <div className="sp-phone">
                <span className="sp-prefix">+229</span>
                <input ref={phoneRef} id="sp-phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national"
                  aria-describedby="sp-validation" placeholder={t.placeholder} maxLength={10}
                  onChange={(event) => { event.currentTarget.value = event.currentTarget.value.replace(/\D/g, '').slice(0, 10); setMessage(''); }} />
              </div>
              <p className="sp-validation" id="sp-validation" aria-live="polite" role={message ? 'alert' : undefined}>{message}</p>
              <button className="sp-primary" type="submit" disabled={submitting}><span>{submitting ? t.sending : t.pay}</span><ArrowRight aria-hidden="true" /></button>
              <p className="sp-secure"><LockKeyhole aria-hidden="true" />{t.secure}</p>
              <p className="sp-notice">{t.note}</p>
              <button className="sp-manual-link" type="button" onClick={() => setDialog('manual')}>{t.manual}</button>
            </form>
          </section>
        ) : state === 'processing' ? (
          <section className="sp-shell sp-processing-shell" aria-labelledby="sp-processing-title">
            <div className="sp-demo-line"><span>{t.mock}</span><span>{t.demo}</span></div>
            <ProviderHeader titleId="sp-processing-title" amount={formatted} t={t} />
            <div className="sp-status-panel sp-status-processing" role="status" aria-live="polite">
              <div className="sp-ring" aria-hidden="true"><span /></div>
              <h2>{t.processing}</h2>
              <p className="sp-reference">{t.refDemo}</p>
              <div className="sp-confirm-row"><span className="sp-confirm-icon"><Smartphone aria-hidden="true" /></span>
                <p>{t.confirm}<br />{t.updates}</p></div>
              <p className="sp-state-note">{t.noReference}</p>
            </div>
          </section>
        ) : state === 'success' ? (
          <section className="sp-shell sp-success-shell" aria-labelledby="sp-success-title">
            <div className="sp-demo-line"><span>{t.mock}</span><span>{t.demo}</span></div>
            <div className="sp-success-mark" aria-hidden="true"><Check /></div>
            <p className="sp-fixture-label">{lang === 'fr' ? 'ÉTAT DE RÉUSSITE · DÉMO' : 'SUCCESS STATE · DEMO'}</p>
            <h2 className="sp-result-title" id="sp-success-title">{t.success}</h2>
            <p className="sp-result-copy">{t.credited}</p>
            <ProviderHeader titleId="sp-success-provider" amount={formatted} t={t} compact />
            <button className="sp-primary sp-history" type="button" onClick={() => setDialog('history')}>
              <History aria-hidden="true" /><span>{t.history}</span><span className="sp-round-arrow"><ArrowRight /></span>
            </button>
            <button className="sp-return-link" type="button" onClick={() => go('form')}><ArrowLeft aria-hidden="true" />{t.back}</button>
          </section>
        ) : (
          <section className="sp-shell sp-failure-shell" aria-labelledby="sp-failure-title">
            <div className="sp-demo-line"><span>{t.mock}</span><span>{t.demo}</span></div>
            <ProviderHeader titleId="sp-failure-provider" amount={formatted} t={t} showClose onClose={() => setDialog('navigation')} />
            <div className="sp-status-panel sp-status-failure" role="status">
              <div className="sp-failure-icon" aria-hidden="true"><X /></div>
              <div className="sp-failure-copy">
                <h2 id="sp-failure-title">{t.failure}</h2>
                <p className="sp-reference">{t.refDemo}</p>
              </div>
              <p className="sp-failure-message">{t.failed}</p>
            </div>
            <button className="sp-primary sp-again" type="button" onClick={() => go('form')}><span>{t.again}</span><span className="sp-round-arrow"><ArrowRight /></span></button>
            <div className="sp-or"><span>{lang === 'fr' ? 'OU' : 'OR'}</span></div>
            <button className="sp-manual-link" type="button" onClick={() => setDialog('manual')}>{t.manual}</button>
          </section>
        )}

        <Footer t={t} state={state} />
        {children}
      </div>
      {dialog && <div className="sp-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}>
        <section className="sp-dialog" role="dialog" aria-modal="true" aria-labelledby="sp-dialog-title">
          <button className="sp-dialog-close" type="button" aria-label={t.dialogClose} onClick={() => setDialog(null)}><X /></button>
          <span className="sp-dialog-icon"><Clock3 /></span>
          <h2 id="sp-dialog-title">{dialog === 'manual' ? t.manual : dialog === 'history' ? t.history : t.selectDemo}</h2>
          <p>{dialog === 'manual' ? t.dialogManual : dialog === 'history' ? t.dialogHistory : t.available}</p>
          <button className="sp-dialog-done" type="button" onClick={() => setDialog(null)}>{t.close}</button>
        </section>
      </div>}
    </main>
  );
}

function BrandLogo() {
  return <div className="sp-brand" aria-label="SHOKZ INDUSTRIE — Fabrication de lunettes">
    <svg className="sp-glasses" viewBox="0 0 86 28" aria-hidden="true">
      <path d="M4 7 Q17 1 37 6 L35 18 Q33 25 23 24 L12 22 Q7 20 6 14 Z M49 6 Q69 1 82 7 L80 14 Q79 20 74 22 L63 24 Q53 25 51 18 Z M37 8 Q43 4 49 8 M4 8 L0 6 M82 8 L86 6" />
    </svg>
    <div className="sp-wordmark">SH<span>O</span>KZ</div>
    <div className="sp-industrie"><i />INDUSTRIE<i /></div>
    <div className="sp-brand-caption">FABRICATION DE LUNETTES</div>
  </div>;
}

function ProviderHeader({ titleId, amount, t, compact = false, showClose = false, onClose }: {
  titleId: string; amount: string; t: typeof words.fr | typeof words.en; compact?: boolean; showClose?: boolean; onClose?: () => void;
}) {
  return <div className={`sp-provider ${compact ? 'sp-provider-compact' : ''}`}>
    <div className="sp-provider-row">
      <span className="sp-provider-mark" aria-hidden="true"><Smartphone /></span>
      <div className="sp-provider-copy"><h2 id={titleId}>Open-Ear <em>Pay</em></h2><p>{t.provider}</p></div>
      {showClose && <button className="sp-close" type="button" aria-label={t.close} onClick={onClose}><X /></button>}
    </div>
    <div className="sp-amount-row"><span>{t.amount}</span><strong>FCFA <b>{amount}</b></strong></div>
  </div>;
}

function OperatorCards({ label }: { label: string }) {
  const [selected, setSelected] = useState('mtn');
  return <div className="sp-operator-grid" role="group" aria-label={label}>
    {[
      { id: 'mtn', name: 'MTN', sub: 'Mobile Money' },
      { id: 'moov', name: 'Moov', sub: 'Money' },
      { id: 'celtiis', name: 'Celtiis', sub: 'Cash' },
    ].map((operator) => <button key={operator.id} type="button" className="sp-operator" aria-pressed={selected === operator.id}
      onClick={() => setSelected(operator.id)}>
      <span className={`sp-provider-word sp-provider-word-${operator.id}`}>{operator.name}</span>
      <span className="sp-operator-name">{operator.sub}</span>
      <span className="sp-operator-check" aria-hidden="true"><Check /></span>
    </button>)}
  </div>;
}

function Footer({ t, state }: { t: typeof words.fr | typeof words.en; state: PaymentState }) {
  return <footer className={`sp-footer sp-footer-${state}`}>
    <img src="/__mockup/images/shokz-payment/eyewear-pedestal.jpg" alt="" />
    <div className={`sp-footer-brand ${state === 'success' || state === 'failure' ? 'sp-footer-brand-hidden' : ''}`}><BrandLogo /><p>{t.footer}</p></div>
    <ul className="sp-assurances">
      <li><LockKeyhole aria-hidden="true" /><span>{t.assurances[0]}</span></li>
      <li><ArrowRight aria-hidden="true" /><span>{t.assurances[1]}</span></li>
      <li><Coins aria-hidden="true" /><span>{t.assurances[2]}</span></li>
      <li><Headphones aria-hidden="true" /><span>{t.assurances[3]}</span></li>
    </ul>
  </footer>;
}
