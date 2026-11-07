import type { FormEvent, ReactNode } from 'react';
import { Link } from 'wouter';
import { ArrowLeft, ArrowRight, Bell, CheckCircle2, ChevronDown, CircleAlert, Clock3, Coins, Info, Smartphone, Wallet, Send } from 'lucide-react';
import { photo, useTitle } from '../lib/ui';
import './withdraw.css';

type WalletChoice = { id: string; operator: string; phone: string; holder: string };
type WithdrawalResult = { amount: number; net: number };

type Props = {
  balance: number;
  wallets?: WalletChoice[];
  selectedWallet: string;
  onWalletChange: (id: string) => void;
  walletLoading: boolean;
  walletError: string;
  retryWallets: () => void;
  amount: string;
  onAmountChange: (value: string) => void;
  net: number;
  gross: number;
  blocked: boolean;
  hints: string[];
  canSubmit: boolean;
  pending: boolean;
  error: string;
  done: WithdrawalResult | null;
  eligibilityLoading: boolean;
  eligibilityError: string;
  onSubmit: (event: FormEvent) => void;
  formatAmount: (value: number) => string;
};

function BrandHeader() {
  return <header className="athw-header">
    <Link href="/home" className="aw-header-back" aria-label="Retour à l’accueil" data-testid="link-back"><ArrowLeft size={21} /></Link>
    <Link href="/home" className="athw-brand" aria-label="ATHLON WORLD — Accueil">
      <img src={photo('athlon-home-logo.png')} alt="ATHLON WORLD — Entreprise qui organise des courses" />
    </Link>
    <Link href="/notifications" className="aw-bell" aria-label="Notifications" data-testid="button-bell"><Bell size={21} /><i /></Link>
  </header>;
}

function Hero({ balance }: { balance: number }) {
  return <section className="athw-hero" aria-labelledby="withdraw-heading">
    <img className="aw-hero-photo" src={photo('athlon-withdraw-hero.webp')} alt="Athlète professionnel en compétition de marathon" />
    <div className="athw-hero-shade" />
    <svg className="aw-sweep aw-sweep-top" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h600C417 10 250 19 0 89V0Z" /><path d="M0 0h470C306 19 158 45 0 100V0Z" /></svg>
    <svg className="aw-sweep aw-sweep-bottom" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 75C174 7 400 7 600 72C405 24 198 31 0 100Z" /><path d="M0 91C183 32 408 23 600 68" /></svg>
    <div className="athw-hero-copy">
      <h1 id="withdraw-heading"><Wallet size={28} aria-hidden="true" />Retrait</h1>
      <p>Retirez vos gains rapidement<br />et en toute sécurité.</p>
    </div>
    <div className="aw-balance" data-testid="text-balance">
      <span className="aw-balance-icon"><Coins size={27} /></span>
      <span className="aw-balance-copy"><small>Solde du compte</small><strong><em>FCFA</em> {balance.toLocaleString('en-US')}</strong></span>
      <span className="aw-balance-mark" aria-hidden="true" />
    </div>
  </section>;
}

function Status({ children, kind = 'info', testId }: { children: ReactNode; kind?: 'info' | 'error' | 'success'; testId?: string }) {
  return <div className={`aw-status is-${kind}`} role={kind === 'error' ? 'alert' : kind === 'success' ? 'status' : 'note'} data-testid={testId}>{children}</div>;
}

export default function AthlonWithdraw(props: Props) {
  useTitle('Retrait');
  const {
    balance, wallets, selectedWallet, onWalletChange, walletLoading, walletError, retryWallets,
    amount, onAmountChange, net, gross, blocked, hints, canSubmit, pending, error, done,
    eligibilityLoading, eligibilityError, onSubmit, formatAmount,
  } = props;
  const selected = wallets?.find((wallet) => wallet.id === selectedWallet);
  const additionalHints = hints.filter((hint) => !hint.startsWith('Le montant minimum est de'));
  return <main className="aw-withdraw" data-testid="page-withdraw">
    <BrandHeader />
    <Hero balance={balance} />
    <form className="athw-content" onSubmit={onSubmit}>
      {done && <Status kind="success" testId="status-withdraw-ok"><CheckCircle2 size={20} /><span><strong>Demande de retrait enregistrée.</strong><br />{formatAmount(done.amount)} sont retenus sur votre solde. Après vérification, un administrateur enverra {formatAmount(done.net)} sur votre compte. En cas de rejet, les fonds vous sont restitués.<br /><Link href="/withdraw/history">Voir l'historique</Link></span></Status>}

      <section className="aw-panel aw-wallet-panel" aria-labelledby="wallet-title">
        <span className="aw-icon-tile"><Smartphone size={20} /></span>
        <div className="aw-field-main">
          <label id="wallet-title" htmlFor="wsel">Compte de retrait</label>
          <div className="aw-select-wrap">
            <select id="wsel" value={selectedWallet} onChange={(e) => onWalletChange(e.target.value)} data-testid="select-wallet" aria-describedby="wallet-meta">
              <option value="">Sélectionnez le compte portefeuille de retrait</option>
              {wallets?.map((wallet) => <option key={wallet.id} value={wallet.id}>{wallet.operator} - {wallet.phone} - {wallet.holder}</option>)}
            </select><ChevronDown className="aw-select-chevron" size={19} aria-hidden="true" />
            <span className="aw-selected-summary" aria-hidden="true">{selected ? `${selected.operator} - ${selected.phone} - ${selected.holder}` : 'Sélectionnez le compte portefeuille de retrait'}</span>
          </div>
          <span className="aw-wallet-meta" id="wallet-meta">{walletLoading ? 'Chargement de vos comptes…' : selectedWallet ? 'Compte de versement sélectionné' : 'Choisissez votre compte de versement'}</span>
        </div>
        {walletError && <div className="aw-inline-error" role="alert" data-testid="status-wallet-error">{walletError} <button type="button" onClick={retryWallets} data-testid="button-retry-wallets">Réessayer</button></div>}
        {!walletLoading && !walletError && wallets?.length === 0 && <p className="aw-wallet-empty" data-testid="text-no-wallet">Aucun compte lié. <Link href="/bank" data-testid="link-bank">Lier un compte</Link></p>}
      </section>

      <section className="aw-panel aw-amount-panel" aria-labelledby="amount-title">
        <div className="aw-section-heading">
          <span className="aw-icon-tile"><Coins size={20} /></span>
          <h2 id="amount-title">Montant du retrait</h2>
          <span className="aw-fee-pill">Frais : 20 %</span>
        </div>
        <div className="aw-input-shell">
          <span className="aw-currency">FCFA</span>
          <label htmlFor="wamt" className="sr-only">Montant du retrait en FCFA</label>
          <input id="wamt" inputMode="numeric" autoComplete="off" value={amount} onChange={(e) => onAmountChange(e.target.value)} placeholder="Veuillez choisir le montant du retrait" data-testid="input-amount" />
          {!amount && <span className="aw-input-placeholder" aria-hidden="true">Veuillez choisir le montant du retrait</span>}
        </div>
        <div className="aw-net-row">
          <div className="aw-net-label"><span className="aw-mini-coin"><Coins size={17} /></span><span data-testid="text-net">Montant reçu : <strong>FCFA {net.toLocaleString('en-US')}.00</strong></span></div>
          <span className="aw-minimum">Minimum FCFA 1,500</span>
        </div>
        <p className="aw-fee-note" data-testid="text-withdrawal-unlimited">Retraits illimités : aucun plafond de montant ni limite de nombre, dans la limite de votre solde disponible.</p>
        {gross > 0 && <p className="aw-fee-note">Frais retenus : {formatAmount(gross - net)}</p>}
        {blocked && <Status kind="error" testId="status-blocked">Les retraits sont indisponibles pour ce compte.</Status>}
        {eligibilityLoading && <div className="aw-query-note" role="status" aria-busy="true" data-testid="status-eligibility-loading"><span className="aw-skeleton-line" />Vérification de l’éligibilité au retrait…</div>}
        {eligibilityError && <Status kind="error" testId="status-eligibility-error">{eligibilityError}</Status>}
        {(amount || selectedWallet) && additionalHints.length > 0 && <Status kind="error" testId="list-hints"><ul>{additionalHints.map((hint) => <li key={hint}>{hint}</li>)}</ul></Status>}
        {error && <Status kind="error" testId="status-withdraw-error">{error}</Status>}
        <div className="aw-warning">
          <span className="aw-warning-icon"><CircleAlert size={19} /></span>
          <p>Le montant minimum est de FCFA 1,500.<br />Un produit acheté encore valide ou un VIP administratif actif est nécessaire.</p>
        </div>
        <button type="submit" disabled={!canSubmit} className="aw-submit" data-testid="button-withdraw">
          {pending ? <><span className="aw-submit-loader" aria-hidden="true" />Envoi en cours…</> : <><Send size={19} fill="currentColor" />Retirer de l'argent maintenant<ArrowRight size={18} /></>}
        </button>
        <Link href="/withdraw/history" className="aw-history" data-testid="link-withdraw-history"><Clock3 size={20} /><span>Historique des retraits</span><ArrowRight size={17} /></Link>
      </section>

      <section className="aw-instructions" aria-labelledby="instructions-title">
        <div className="aw-instructions-head"><span><Info size={18} /></span><h2 id="instructions-title">Instructions de retrait</h2><svg viewBox="0 0 140 46" aria-hidden="true"><path d="M0 38C50 2 93 2 140 0C93 13 54 25 0 46Z" /><path d="M0 45C57 16 98 12 140 5" /></svg></div>
        <ol>
          <li>Le montant minimum de retrait est de 1 500 FCFA.</li>
          <li>Aucun plafond de montant ni limite du nombre de retraits. Chaque demande doit être couverte par votre solde disponible.</li>
          <li>Des frais de 20 % sont retenus, arrondis à l'entier inférieur. Le montant reçu correspond au montant demandé moins ces frais.</li>
          <li>Le montant demandé est retenu immédiatement sur votre solde ; le versement est effectué manuellement après vérification par un administrateur.</li>
          <li>Si la demande est rejetée, la totalité des fonds est restituée à votre solde.</li>
          <li>Un produit acheté encore valide ou un VIP administratif actif est nécessaire avant tout retrait.</li>
          <li>Horaires normaux : de 10 h à 00 h (minuit), heure du Nigeria (Africa/Lagos, UTC+1), sauf ouverture ou fermeture exceptionnelle par l’administration.</li>
        </ol>
      </section>
      <footer className="aw-page-foot"><span>ATHLON WORLD</span><span>ENDURANCE • PERFORMANCE • FAIR PLAY</span></footer>
    </form>
  </main>;
}
