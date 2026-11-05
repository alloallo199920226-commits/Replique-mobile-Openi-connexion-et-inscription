import { useEffect, type ReactNode } from 'react';
import { Link } from 'wouter';
import { ArrowRight, Check, Coins, Headphones, LockKeyhole, Smartphone, X } from 'lucide-react';
import { usePayLang } from '../lib/payI18n';
import '../styles/direct-payment.css';

type State = 'form' | 'processing' | 'success' | 'failure';
const asset = (name: string) => `${import.meta.env.BASE_URL}photos/${name}`;

function BrandLogo() {
  return <div className="sp-brand" aria-label="ATHLON WORLD">
    <img src={asset('athlon-home-logo.png')} alt="ATHLON WORLD — Courses et communauté" />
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
        if (active instanceof HTMLInputElement && active.closest('.athlon-payment')) {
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
  return <main className="athlon-payment sp-live" lang={lang} data-testid="direct-payment-frame" data-state={state}>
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
          <h1><span>ATHLON</span><strong>WORLD</strong></h1>
          <p>{fr ? 'LE SPORT NOUS RASSEMBLE' : 'SPORT BRINGS US TOGETHER'}<br />{fr ? 'VOTRE PAIEMENT EN TOUTE CONFIANCE' : 'PAY WITH CONFIDENCE'}</p>
        </div>
        <img className="sp-hero-photo" src={asset('athlon-bank-hero.webp')} alt="" />
        <div className="sp-hero-rule" aria-hidden="true" />
      </header>
      <section className={`sp-shell sp-${state}-shell`} aria-label={fr ? 'Paiement ATHLON WORLD Pay' : 'ATHLON WORLD Pay payment'}>
        {children}
      </section>
      <footer className={`sp-footer sp-footer-${state}`}>
        <img src={asset('athlon-home-space.webp')} alt="" />
        <div className={`sp-footer-brand ${state === 'success' || state === 'failure' ? 'sp-footer-brand-hidden' : ''}`}>
          <BrandLogo /><p>{fr ? 'COURIR PLUS LOIN ENSEMBLE' : 'RUN FURTHER TOGETHER'}</p>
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
      <div className="sp-provider-copy"><h2>ATHLON WORLD <em>Pay</em></h2>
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
