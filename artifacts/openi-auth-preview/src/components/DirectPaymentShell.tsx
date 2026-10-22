import { useEffect, type ReactNode } from 'react';
import { Link } from 'wouter';
import { ArrowRight, Check, Coins, Headphones, LockKeyhole, Smartphone, X } from 'lucide-react';
import { usePayLang } from '../lib/payI18n';
import '../styles/direct-payment.css';

type State = 'form' | 'processing' | 'success' | 'failure';
const asset = (name: string) => `${import.meta.env.BASE_URL}photos/shokz-payment/${name}.jpg`;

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

export function DirectPaymentShell({ children, state = 'form' }: { children: ReactNode; state?: State }) {
  const { lang, setLang } = usePayLang();
  const fr = lang === 'fr';
  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = lang;
    return () => { document.documentElement.lang = previous; };
  }, [lang]);
  // Native document scrolling, not viewport-based scaling: keyboard opening must
  // never shrink the card, its typography, or its inputs.
  useEffect(() => {
    let frame = 0;
    const revealInput = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const active = document.activeElement;
        if (active instanceof HTMLInputElement && active.closest('.shokz-pay')) {
          active.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }
      });
    };
    window.visualViewport?.addEventListener('resize', revealInput);
    return () => {
      cancelAnimationFrame(frame);
      window.visualViewport?.removeEventListener('resize', revealInput);
    };
  }, []);
  return <main className="shokz-pay sp-live" lang={lang} data-testid="direct-payment-frame" data-state={state}>
    <div className="sp-grain" aria-hidden="true" />
    <div className="sp-page">
      <header className="sp-hero">
        <div className="sp-topline">
          <BrandLogo />
          <div className="sp-language" role="group" aria-label={fr ? 'Langue' : 'Language'}>
            {(['fr', 'en'] as const).map((locale) => <button key={locale} type="button"
              lang={locale} aria-pressed={lang === locale} onClick={() => setLang(locale)}>{locale.toUpperCase()}</button>)}
          </div>
        </div>
        <div className="sp-hero-copy">
          <h1><span>{fr ? 'UNE VISION' : 'A CLEARER'}</span><strong>{fr ? 'PLUS CLAIRE' : 'POINT OF VIEW'}</strong></h1>
          <p>{fr ? 'DES LUNETTES' : 'EYEWEAR'}<br />{fr ? 'POUR UN MEILLEUR DEMAIN' : 'FOR A BETTER TOMORROW'}</p>
        </div>
        <img className="sp-hero-photo" src={asset('eyewear-hero')} alt="" />
        <div className="sp-hero-rule" aria-hidden="true" />
      </header>
      <section className={`sp-shell sp-${state}-shell`} aria-label={fr ? 'Paiement Open-Ear Pay' : 'Open-Ear Pay payment'}>
        {children}
      </section>
      <footer className={`sp-footer sp-footer-${state}`}>
        <img src={asset(state === 'success' ? 'eyewear-gold' : 'eyewear-pedestal')} alt="" />
        <div className={`sp-footer-brand ${state === 'success' || state === 'failure' ? 'sp-footer-brand-hidden' : ''}`}>
          <BrandLogo /><p>{fr ? 'PRÉCISION À CHAQUE DÉTAIL' : 'PRECISION IN EVERY DETAIL'}</p>
        </div>
        <ul className="sp-assurances">
          <li><LockKeyhole aria-hidden="true" /><span>{fr ? 'PAIEMENT SÉCURISÉ' : 'SECURE PAYMENT'}</span></li>
          <li><ArrowRight aria-hidden="true" /><span>{fr ? 'CRÉDIT VÉRIFIÉ' : 'VERIFIED CREDIT'}</span></li>
          <li><Coins aria-hidden="true" /><span>{fr ? 'SERVICE FIABLE' : 'RELIABLE SERVICE'}</span></li>
          <li><Headphones aria-hidden="true" /><span>{fr ? 'SERVICE CLIENT' : 'CUSTOMER SUPPORT'}</span></li>
        </ul>
      </footer>
    </div>
  </main>;
}

export function PaymentProvider({ amount, close = false }: { amount: number; close?: boolean }) {
  const { lang } = usePayLang();
  const fr = lang === 'fr';
  return <div className="sp-provider">
    <div className="sp-provider-row">
      <span className="sp-provider-mark" aria-hidden="true"><Smartphone /></span>
      <div className="sp-provider-copy"><h2>Open-Ear <em>Pay</em></h2>
        <p>{fr ? 'Paiement Mobile Money direct' : 'Direct Mobile Money payment'}</p></div>
      {close && <Link className="sp-close" href="/recharge" aria-label={fr ? 'Retour à Recharger' : 'Back to top-up'}><X aria-hidden="true" /></Link>}
    </div>
    <div className="sp-amount-row"><span>{fr ? 'Montant du paiement' : 'Payment amount'}</span>
      <strong data-testid="text-amount">FCFA <b>{new Intl.NumberFormat(fr ? 'fr-FR' : 'en-US').format(amount)}</b></strong></div>
  </div>;
}

export function PaymentOperators({ operators, selected, disabled, onSelect, label }: {
  operators: { id: string; name: string }[]; selected?: string; disabled: boolean;
  onSelect: (id: string) => void; label: string;
}) {
  return <div className="sp-operator-grid" role="group" aria-label={label}
    style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(3, operators.length))}, minmax(0, 1fr))` }}>
    {operators.map((operator) => {
      const [brand, ...sub] = operator.name.split(' ');
      const tone = /mtn/i.test(brand) ? 'mtn' : /moov/i.test(brand) ? 'moov' : /celti/i.test(brand) ? 'celtiis' : '';
      return <button key={operator.id} type="button" className="sp-operator" disabled={disabled}
        aria-pressed={selected === operator.id} onClick={() => onSelect(operator.id)} data-testid={`operator-${operator.id}`}>
        <span className={`sp-provider-word sp-provider-word-${tone}`}>{brand}</span>
        <span className="sp-operator-name">{sub.join(' ')}</span>
        <span className="sp-operator-check" aria-hidden="true"><Check /></span>
      </button>;
    })}
  </div>;
}
