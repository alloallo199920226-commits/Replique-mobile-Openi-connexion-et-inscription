import type { ChangeEvent } from 'react';
import { Link } from 'wouter';
import { ArrowLeft, ArrowRight, Bell, Check, ChevronRight, FileText, Headphones, Wallet, Zap } from 'lucide-react';
import { ManualDepositList } from '../components/ManualDeposits';
import { ErrorBox, photo, useTitle } from '../lib/ui';
import './recharge.css';

const PRESETS = [3000, 6000, 15000, 40000, 100000];

type Props = {
  amount: string;
  onAmountChange: (value: string) => void;
  min: number;
  max: number;
  valid: boolean;
  country: string;
  draftError: string;
  configError?: string;
  retryConfig?: () => void;
  onContinue: () => void;
  onManual: () => void;
};

const number = (value: number) => value.toLocaleString('en-US');

export default function AthlonRecharge({
  amount, onAmountChange, min, max, valid, country, draftError, configError, retryConfig, onContinue, onManual,
}: Props) {
  useTitle('Recharge');
  const chosen = Number(amount);
  return <main className="atrc-page">
    <header className="atrc-header">
      <Link href="/home" className="atrc-icon-button" aria-label="Retour à l’accueil" data-testid="link-back"><ArrowLeft size={21} /></Link>
      <Link href="/home" className="atrc-brand" aria-label="ATHLON WORLD — Accueil">
        <img src={photo('athlon-home-logo.png')} alt="ATHLON WORLD — Entreprise qui organise des courses" />
      </Link>
      <Link href="/notifications" className="atrc-icon-button atrc-bell" aria-label="Notifications" data-testid="button-bell"><Bell size={21} /><i aria-hidden="true" /></Link>
    </header>

    <section className="atrc-hero" aria-labelledby="atrc-title">
      <img className="atrc-hero-image" src={photo('athlon-withdraw-hero.webp')} alt="Athlète professionnel en compétition de marathon" />
      <div className="atrc-hero-shade" />
      <svg className="atrc-hero-curve atrc-curve-top" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h600C408 10 221 19 0 89V0Z" /><path d="M0 0h476C318 18 153 47 0 100V0Z" /></svg>
      <svg className="atrc-hero-curve atrc-curve-bottom" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 75C175 7 404 7 600 72C400 25 187 32 0 100Z" /><path d="M0 91C183 32 414 22 600 68" /></svg>
      <div className="atrc-hero-copy">
        <h1 id="atrc-title"><Wallet size={31} aria-hidden="true" />Recharge</h1>
        <p>Rechargez votre compte<br />rapidement et en toute<br />sécurité.</p>
        <span className="atrc-copy-mark" aria-hidden="true" />
      </div>
    </section>

    <div className="atrc-content">
      <section className="atrc-amount-card" aria-labelledby="atrc-amount-title">
        <div className="atrc-amount-copy">
          <span className="atrc-amount-rule" aria-hidden="true" />
          <div className="atrc-amount-fields">
            <h2 id="atrc-amount-title">Montant de recharge</h2>
            <div className="atrc-input-row">
              <span className="atrc-currency">FCFA</span>
              <label htmlFor="atrc-amount" className="atrc-sr-only">Montant de recharge en FCFA</label>
              <span className={`atrc-value-field${amount ? ' has-value' : ''}`}>
              <input
                id="atrc-amount"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={amount}
                onChange={(event: ChangeEvent<HTMLInputElement>) => onAmountChange(event.target.value)}
                placeholder="Saisir le montant"
                data-testid="input-amount"
                aria-describedby="atrc-amount-help"
              />
              {amount && <span className={`atrc-formatted-value${amount.length > 6 ? ' is-long' : ''}`} aria-hidden="true">{number(chosen)}</span>}
              </span>
            </div>
            <span id="atrc-amount-help" className="atrc-sr-only">Saisissez un montant entre {number(min)} et {number(max)} FCFA.</span>
          </div>
        </div>
        <svg className="atrc-wallet-art" viewBox="0 0 180 124" role="img" aria-label="Portefeuille et pièces">
          <ellipse cx="86" cy="108" rx="73" ry="9" fill="#071d16" opacity=".22" />
          <path d="M49 28 128 11a10 10 0 0 1 12 10v70a11 11 0 0 1-9 11L54 118a10 10 0 0 1-12-10V40a12 12 0 0 1 7-12Z" fill="#0d552f" stroke="#aaff36" strokeWidth="3" />
          <path d="m46 31 78-17a8 8 0 0 1 9 7v7L50 47Z" fill="#21c44b" />
          <path d="M39 44 125 27a9 9 0 0 1 11 9v45a9 9 0 0 1-8 9L39 108a9 9 0 0 1-11-9V55a11 11 0 0 1 11-11Z" fill="#087a3c" stroke="#d9ff8d" strokeWidth="3" />
          <path d="m30 57 97-19v19L30 77Z" fill="#19a84c" />
          <circle cx="112" cy="67" r="5" fill="#caff38" />
          <path d="M88 81c9-11 18-15 28-16l-6 9 12-2c-5 8-12 13-22 17l4-8-14 4Z" fill="#e7ffbd" />
          <ellipse cx="44" cy="96" rx="26" ry="8" fill="#b97500" /><path d="M18 87h52v9c0 5-12 9-26 9s-26-4-26-9Z" fill="#e49a00" /><ellipse cx="44" cy="87" rx="26" ry="8" fill="#ffd231" stroke="#fff08b" strokeWidth="2" />
          <ellipse cx="68" cy="83" rx="21" ry="7" fill="#bb7900" /><path d="M47 76h42v8c0 4-9 7-21 7s-21-3-21-7Z" fill="#eea900" /><ellipse cx="68" cy="76" rx="21" ry="7" fill="#ffe052" stroke="#fff29b" strokeWidth="2" />
          <ellipse cx="29" cy="77" rx="17" ry="6" fill="#c58000" /><path d="M12 71h34v7c0 4-8 6-17 6s-17-2-17-6Z" fill="#eca600" /><ellipse cx="29" cy="71" rx="17" ry="6" fill="#ffdc47" stroke="#fff29b" strokeWidth="2" />
        </svg>
      </section>

      {configError && <div className="atrc-query-error"><ErrorBox text={`Configuration indisponible : ${configError}`} onRetry={retryConfig} /></div>}
      {amount && !valid && <p className="atrc-validation" role="alert">Le montant doit être compris entre {number(min)} et {number(max)} FCFA.</p>}

      <section className="atrc-presets" aria-labelledby="atrc-presets-title">
        <h2 id="atrc-presets-title"><span className="atrc-zap"><Zap size={17} fill="currentColor" /></span>Sélection rapide du montant</h2>
        <div className="atrc-preset-grid">
          {PRESETS.filter((preset) => preset >= min && preset <= max).map((preset) => {
            const active = chosen === preset;
            return <button
              key={preset}
              type="button"
              className={`atrc-preset${active ? ' is-selected' : ''}`}
              aria-pressed={active}
              onClick={() => onAmountChange(String(preset))}
              data-testid={`chip-${preset}`}
            >{number(preset)}{active && <span className="atrc-check"><Check size={14} strokeWidth={3} /></span>}</button>;
          })}
        </div>
      </section>

      <div className="atrc-actions">
        <button type="button" className="atrc-continue" disabled={!valid} onClick={onContinue} data-testid="button-continue">
          <Wallet size={25} aria-hidden="true" /><span>Choisir l’opérateur</span><span className="atrc-arrow"><ArrowRight size={20} /></span>
        </button>
        {country === '+225' && <button type="button" className="atrc-manual" disabled={!valid} onClick={onManual} data-testid="button-wave-manual">Wave Côte d’Ivoire</button>}
        {!amount && <p className="atrc-hint">Saisissez ou sélectionnez un montant pour continuer.</p>}
      </div>
      {draftError && <p className="atrc-draft-error" role="alert" data-testid="status-draft-error">{draftError}</p>}

      <section className="atrc-requests" aria-labelledby="atrc-requests-title">
        <Link href="/recharge/history" className="atrc-request-link" aria-label="Voir l’historique de recharge" data-testid="link-recharge-history">
          <span className="atrc-request-icon"><FileText size={23} /></span><span className="atrc-request-divider" aria-hidden="true" />
          <span className="atrc-request-copy"><strong id="atrc-requests-title">Mes demandes de recharge</strong></span><ChevronRight size={23} className="atrc-request-arrow" />
        </Link>
        <div className="atrc-deposit-list"><ManualDepositList limit={3} /></div>
      </section>

      <section className="atrc-support" aria-labelledby="atrc-support-title">
        <div className="atrc-support-head">
          <span className="atrc-support-icon"><Headphones size={24} /></span>
          <h2 id="atrc-support-title">Une question sur une recharge ?</h2>
          <Link href="/support" className="atrc-support-button" data-testid="link-support"><Headphones size={16} />Service client</Link>
        </div>
        <ol className="atrc-instructions">
          <li>Montant minimum : {number(min)} FCFA.</li>
          <li>Les dépôts sont manuels pour tous les pays. Effectuez le transfert aux coordonnées affichées, puis cliquez sur « Obtenir le résultat ». Le solde est crédité après vérification par un administrateur.</li>
        </ol>
        <Link href="/recharge/history" className="atrc-history-link" data-testid="link-recharge-history-text">
          <FileText size={22} /><strong>Historique de recharge</strong><ChevronRight size={21} />
        </Link>
        <ol className="atrc-instructions atrc-final-instruction" start={3}>
          <li>Utilisez toujours les coordonnées affichées ici ; n’utilisez pas d’informations anciennes.</li>
        </ol>
      </section>
    </div>
  </main>;
}
