import type { FormEvent, ReactNode } from 'react';
import { Link } from 'wouter';
import { ArrowLeft, ArrowRight, Bell, Check, ChevronDown, CreditCard, Landmark, LoaderCircle, ShieldCheck, Trash2, UserRound, WalletCards } from 'lucide-react';
import { photo, useTitle } from '../lib/ui';
import './bank.css';

export type BankWallet = {
  id: string;
  operator: string;
  phone: string;
  holder: string;
};

export type AthlonBankProps = {
  operator: string;
  onOperatorChange: (value: string) => void;
  holder: string;
  onHolderChange: (value: string) => void;
  phone: string;
  onPhoneChange: (value: string) => void;
  prefix: string;
  countryLoading: boolean;
  countryError?: string;
  onRetryCountries: () => void;
  wallets: BankWallet[];
  walletsLoading: boolean;
  walletsError?: string;
  onRetryWallets: () => void;
  pending: boolean;
  deletingId?: string;
  error?: string;
  success?: string;
  onSubmit: (event: FormEvent) => void;
  onRequestDelete: (wallet: BankWallet) => void;
  children?: ReactNode;
};

const operators = ['Moov', 'MTN', 'Orange', 'Togocom', 'Wave'];

function BrandHeader() {
  return <header className="atbk-header">
    <Link href="/my" className="atbk-round atbk-back" aria-label="Retour à Mon espace" data-testid="link-bank-back"><ArrowLeft size={21} strokeWidth={2.4} /></Link>
    <Link href="/home" className="atbk-brand" aria-label="ATHLON WORLD — Accueil" data-testid="link-bank-brand">
      <img src={photo('athlon-home-logo.png')} alt="ATHLON WORLD — Entreprise qui organise des courses" />
    </Link>
    <Link href="/notifications" className="atbk-round atbk-bell" aria-label="Notifications" data-testid="link-bank-notifications">
      <Bell size={21} strokeWidth={2.2} /><i aria-hidden="true" />
    </Link>
  </header>;
}

function BankHero() {
  return <section className="atbk-hero" aria-labelledby="atbk-title">
    <img className="atbk-hero-athlete" src={photo('athlon-bank-hero.webp')} alt="" />
    <div className="atbk-hero-shade" aria-hidden="true" />
    <div className="atbk-hero-copy">
      <div className="atbk-hero-title"><CreditCard size={34} strokeWidth={2.2} aria-hidden="true" /><h1 id="atbk-title">Lier une<br />carte bancaire</h1></div>
      <span className="atbk-dash" />
      <p>Enregistrez votre carte<br className="atbk-hero-break" /> bancaire pour recevoir<br /> vos gains en toute sécurité.</p>
    </div>
    <svg className="atbk-hero-ribbons" viewBox="0 0 600 76" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 28C135 1 220 11 310 35c107 28 189 13 290-23v64H0Z" fill="#39ff00" />
      <path d="M0 43C119 18 218 22 309 45c119 31 196 12 291-19v50H0Z" fill="#f6fff8" />
      <path d="M0 52C132 29 218 34 309 54c121 27 202 11 291-13v35H0Z" fill="#17a34a" />
      <path d="M0 62C128 41 219 46 309 63c121 24 202 9 291-7v20H0Z" fill="#eaffef" />
    </svg>
  </section>;
}

function FieldIcon({ kind }: { kind: 'operator' | 'holder' | 'phone' }) {
  const Icon = kind === 'operator' ? Landmark : kind === 'holder' ? UserRound : CreditCard;
  return <span className="atbk-field-icon" aria-hidden="true"><Icon size={21} strokeWidth={2.4} /></span>;
}

function Status({ kind, children, testId }: { kind: 'error' | 'success' | 'note'; children: ReactNode; testId?: string }) {
  return <div className={`atbk-status is-${kind}`} role={kind === 'error' ? 'alert' : kind === 'success' ? 'status' : 'note'} data-testid={testId}>{children}</div>;
}

function TrackFooter() {
  return <footer className="atbk-track" aria-hidden="true">
    <svg viewBox="0 0 600 172" preserveAspectRatio="none">
      <defs>
        <linearGradient id="atbk-track-green" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#e9fff0" stopOpacity=".2" /><stop offset=".58" stopColor="#23b95a" stopOpacity=".8" /><stop offset="1" stopColor="#087633" /></linearGradient>
        <radialGradient id="atbk-horizon"><stop stopColor="#fffdd4" /><stop offset="1" stopColor="#fffdd4" stopOpacity="0" /></radialGradient>
      </defs>
      <path d="M0 15Q126 27 199 77L260 172H0Zm600 0Q474 27 401 77l-61 95h260Z" fill="#dbf8e7" />
      <path d="M0 55Q128 42 224 85L270 172H0Zm600 0Q472 42 376 85l-46 87h270Z" fill="#9be5b2" opacity=".7" />
      <path d="M0 94Q140 64 245 106l39 66H0Zm600 0Q460 64 355 106l-39 66h284Z" fill="url(#atbk-track-green)" />
      <ellipse cx="300" cy="90" rx="119" ry="68" fill="url(#atbk-horizon)" />
      <g fill="none" stroke="#fff" strokeWidth="2" opacity=".9"><path d="M300 76Q276 113 225 172m75-96q-8 44-6 96m6-96q8 44 6 96m-6-96q24 37 75 96" /><path d="M0 113q143 9 284 59m316-59q-143 9-284 59" opacity=".65" /></g>
      <g fill="#067b36"><circle cx="68" cy="78" r="5" /><path d="m65 84-9 22 13 5 7 20 5-2-4-19 13-12 9 2 1-5-14-5-13 10-2-13Zm-2 29-10 17 5 3 14-15m6-7 8 15 5-3-7-16" /><circle cx="532" cy="78" r="5" /><path d="m535 84 9 22-13 5-7 20-5-2 4-19-13-12-9 2-1-5 14-5 13 10 2-13Zm2 29 10 17-5 3-14-15m-6-7-8 15-5-3 7-16" /></g>
      <path d="M0 150q124-28 225 22H0Zm600 0q-124-28-225 22h225Z" fill="#39ff00" />
    </svg>
  </footer>;
}

export default function AthlonBank(props: AthlonBankProps) {
  useTitle('Lier un compte de retrait');
  const {
    operator, onOperatorChange, holder, onHolderChange, phone, onPhoneChange, prefix,
    countryLoading, countryError, onRetryCountries, wallets, walletsLoading, walletsError,
    onRetryWallets, pending, deletingId, error, success, onSubmit, onRequestDelete, children,
  } = props;

  return <main className="atbk-page" data-testid="page-bank">
    <div className="atbk-shell">
      <BrandHeader />
      <BankHero />
      <form className="atbk-form" onSubmit={onSubmit}>
        <section className="atbk-fields" aria-label="Informations du compte de retrait">
          <div className="atbk-field">
            <FieldIcon kind="operator" />
            <div className="atbk-field-copy">
              <label htmlFor="atbk-operator"><span aria-hidden="true">*</span> Sélectionner l’opérateur</label>
              <div className="atbk-control-wrap">
                <select id="atbk-operator" value={operator} onChange={(event) => onOperatorChange(event.target.value)} required disabled={countryLoading || pending || Boolean(deletingId)} aria-describedby={countryError ? 'atbk-country-error' : 'atbk-operator-help'} data-testid="select-bank">
                  <option value="">Veuillez sélectionner</option>
                  {operators.map((name) => <option key={name} value={name}>{name}</option>)}
                </select><ChevronDown className="atbk-chevron" size={20} aria-hidden="true" />
              </div>
              {countryLoading ? <span className="atbk-field-help" role="status" aria-busy="true"><span className="atbk-inline-skeleton" />Chargement de la disponibilité…</span>
                : countryError ? <span id="atbk-country-error" className="atbk-field-help atbk-field-help-error">{countryError} <button type="button" onClick={onRetryCountries}>Réessayer</button></span>
                  : <span className="atbk-field-help" id="atbk-operator-help">Choisissez votre portefeuille Mobile Money.</span>}
            </div>
          </div>
          <div className="atbk-field">
            <FieldIcon kind="holder" />
            <div className="atbk-field-copy">
              <label htmlFor="atbk-holder"><span aria-hidden="true">*</span> Nom du titulaire</label>
              <div className="atbk-text-control">
                <input id="atbk-holder" type="text" value={holder} onChange={(event) => onHolderChange(event.target.value)} placeholder="Veuillez saisir le nom du titulaire" autoComplete="name" required maxLength={120} disabled={pending || Boolean(deletingId)} data-testid="input-holder" />
                {!holder && <span className="atbk-placeholder" aria-hidden="true">Veuillez saisir le nom du titulaire</span>}
              </div>
            </div>
          </div>
          <div className="atbk-field">
            <FieldIcon kind="phone" />
            <div className="atbk-field-copy">
              <label htmlFor="atbk-phone"><span aria-hidden="true">*</span> Compte bancaire</label>
              <div className="atbk-text-control">
                <input id="atbk-phone" type="tel" inputMode="numeric" value={phone} onChange={(event) => onPhoneChange(event.target.value)} placeholder="Veuillez saisir le numéro de compte" autoComplete="tel-national" required disabled={pending || Boolean(deletingId)} aria-describedby="atbk-phone-help" data-testid="input-wallet-phone" />
                {!phone && <span className="atbk-placeholder" aria-hidden="true">Veuillez saisir le numéro de compte</span>}
              </div>
              <span className="atbk-field-help" id="atbk-phone-help">{prefix ? <>Indicatif : <strong>{prefix}</strong> · Saisissez le numéro national, sans indicatif.</> : 'Saisissez le numéro Mobile Money associé au compte.'}</span>
            </div>
          </div>
        </section>

        {error && <Status kind="error" testId="status-error"><ShieldCheck size={19} aria-hidden="true" /><span>{error}</span></Status>}
        {success && <Status kind="success" testId="status-ok"><Check size={19} aria-hidden="true" /><span>{success}</span></Status>}

        <button type="submit" className="atbk-submit" disabled={pending || Boolean(deletingId) || countryLoading || Boolean(countryError)} data-testid="button-confirm">
          <span className="atbk-submit-shield" aria-hidden="true">{pending ? <LoaderCircle className="atbk-spin" size={27} /> : <ShieldCheck size={31} strokeWidth={1.9} />}</span>
          <span className="atbk-submit-divider" aria-hidden="true" />
          <span className="atbk-submit-label">{pending ? 'Enregistrement…' : 'Confirmer'}</span>
          <span className="atbk-submit-arrow" aria-hidden="true"><ArrowRight size={23} strokeWidth={3} /></span>
        </button>
      </form>

      <section className="atbk-linked" aria-labelledby="atbk-linked-title">
        <header className="atbk-linked-heading">
          <span className="atbk-linked-icon"><WalletCards size={23} strokeWidth={2.3} aria-hidden="true" /></span>
          <h2 id="atbk-linked-title">Cartes bancaires liées</h2>
        </header>
        <span className="atbk-heading-rule" aria-hidden="true" />

        {walletsLoading && <div className="atbk-wallet-loading" role="status" aria-busy="true" aria-label="Chargement des comptes liés" data-testid="status-wallet-loading">
          <span className="atbk-wallet-skeleton"><i /><b /><em /></span>
          <span className="atbk-wallet-skeleton"><i /><b /><em /></span>
        </div>}
        {!walletsLoading && walletsError && <div className="atbk-load-error" role="alert" data-testid="status-wallet-load-error">
          <span><strong>Comptes indisponibles</strong><small>{walletsError}</small></span>
          <button type="button" onClick={onRetryWallets} data-testid="button-retry-wallets">Réessayer</button>
        </div>}
        {!walletsLoading && !walletsError && wallets.length === 0 && <div className="atbk-empty" data-testid="text-no-wallet">
          <span className="atbk-empty-mark"><WalletCards size={22} aria-hidden="true" /></span>
          <div><strong>Aucun compte lié pour le moment</strong><p>Ajoutez un compte Mobile Money pour recevoir vos gains de course.</p></div>
        </div>}
        {!walletsLoading && !walletsError && wallets.length > 0 && <div className="atbk-wallet-list">
          {wallets.map((wallet) => <article className="atbk-wallet" key={wallet.id} data-testid={`wallet-${wallet.id}`}>
            <span className="atbk-wallet-mark" aria-hidden="true"><Landmark size={22} strokeWidth={2.2} /></span>
            <div className="atbk-wallet-copy">
              <strong className="atbk-wallet-operator">{wallet.operator}</strong>
              <span className="atbk-wallet-phone">{wallet.phone}</span>
              <span className="atbk-wallet-holder">{wallet.holder}</span>
            </div>
            <button className="atbk-delete" type="button" onClick={() => onRequestDelete(wallet)} disabled={pending || Boolean(deletingId)} aria-label={`Demander la suppression du compte ${wallet.operator}`} data-testid={`button-delete-${wallet.id}`}>
              {deletingId === wallet.id ? <LoaderCircle size={18} className="atbk-spin" /> : <Trash2 size={18} strokeWidth={2.2} />}
              <span>{deletingId === wallet.id ? 'En cours…' : 'Supprimer'}</span>
            </button>
          </article>)}
        </div>}
      </section>
      {children}
      <TrackFooter />
    </div>
  </main>;
}
