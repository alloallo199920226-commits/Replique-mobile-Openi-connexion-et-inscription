import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import {
  ArrowRight, Banknote, Bell, ChartNoAxesColumn, ClipboardList,
  CreditCard, Download, Gift, Headset, History, Info, Lock, LogOut,
  ScrollText, Wallet,
} from 'lucide-react';
import { useLogoutAccount } from '@workspace/api-client-react';
import './my.css';
import { BottomNav, ErrorBox, photo, useTitle } from '../lib/ui';
import { errMsg, fcfa } from '../lib/api';
import { useAccount, useAuthReset } from '../lib/session';

const firstRow = [
  ['/about', 'À propos de nous', Info],
  ['/support', 'Service client', Headset],
  ['/history', 'Historique', History],
  ['/rules', 'Règlement', ScrollText],
  ['/download', 'Télécharger l’app', Download],
] as const;
const secondRow = [
  ['/bank', 'Lier un portefeuille', CreditCard],
  ['/password', 'Modifier MDP', Lock],
  ['/gift', 'Échanger un cadeau', Gift],
] as const;

export function My() {
  useTitle('Moi');
  const account = useAccount();
  const [, nav] = useLocation();
  const reset = useAuthReset();
  const logoutMutation = useLogoutAccount();
  const [err, setErr] = useState('');

  const logout = () => {
    setErr('');
    logoutMutation.mutate(undefined, {
      onSuccess: () => { reset(); nav('/login'); },
      onError: (error) => setErr(errMsg(error)),
    });
  };

  return (
    <main className="page my2" data-testid="page-my">
      <header className="my-header">
        <Link href="/home" className="my-brand" aria-label="ATHLON WORLD — Accueil">
          <img src={photo('athlon-products-logo.png')} alt="ATHLON WORLD — Entreprise qui organise les marathons" />
        </Link>
        <Link href="/notifications" className="my-bell" aria-label="Notifications" data-testid="button-bell">
          <Bell size={21} strokeWidth={1.9} /><span aria-hidden="true" />
        </Link>
      </header>

      <section className="my-profile" aria-label="Profil">
        <img className="my-profile-photo" src={photo('athlon-account-profile.webp')} alt="Athlète africain en course lors d’un marathon" />
        <div className="my-profile-shade" />
        <svg className="my-profile-swoosh" viewBox="0 0 500 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M190 100C315 35 369 92 500 2v98H190Z" />
          <path d="M286 100C376 60 430 89 500 38v62H286Z" />
        </svg>
        <div className="my-avatar" aria-hidden="true"><img src={photo('athlon-account-mark.png')} alt="" /></div>
        <div className="my-profile-copy" data-testid="text-phone">
          <span className="my-greeting">Bonjour,</span>
          <strong>ATHLON WORLD</strong>
          <span>Compte : {account.phone}</span>
          <span>Code d’invitation : {account.referral_code}</span>
        </div>
      </section>

      {(account.blocked || account.banned || account.withdrawals_blocked) && (
        <p className="my-status" role="alert" data-testid="status-flags">
          {account.banned ? 'Compte banni.' : account.blocked ? 'Compte bloqué.' : 'Retraits bloqués.'}
        </p>
      )}

      <section className="my-finances" aria-label="Situation financière">
        <div className="my-finance">
          <div className="my-finance-heading"><Wallet size={22} strokeWidth={2.2} /><span>Solde du compte</span></div>
          <strong data-testid="text-balance">{fcfa(account.balance)}</strong>
          <span className="my-finance-badge">Disponible</span>
        </div>
        <div className="my-finance my-finance-income">
          <div className="my-finance-heading"><ChartNoAxesColumn size={22} strokeWidth={2.2} /><span>Revenus cumulés</span></div>
          <strong data-testid="text-income">{fcfa(account.income)}</strong>
          <span className="my-finance-badge">Depuis l’inscription</span>
        </div>
      </section>

      <nav className="my-actions" aria-label="Actions financières">
        <Link href="/recharge" className="my-action my-action-primary" data-testid="link-action-recharge">
          <Wallet size={25} strokeWidth={1.9} /><span>Recharge</span><i><ArrowRight size={15} /></i>
        </Link>
        <Link href="/withdraw" className="my-action" data-testid="link-action-withdraw">
          <Banknote size={25} strokeWidth={1.9} /><span>Retrait</span><i><ArrowRight size={15} /></i>
        </Link>
        <Link href="/history" className="my-action" data-testid="link-action-history">
          <ClipboardList size={24} strokeWidth={1.9} /><span>Historique</span><i><ArrowRight size={15} /></i>
        </Link>
      </nav>

      <Link href="/tasks" className="my-task" data-testid="link-tasks">
        <img src={photo('athlon-products-hero.webp')} alt="Athlète professionnelle courant un marathon" />
        <span className="my-task-shade" />
        <span className="my-task-copy">
          <span className="my-task-kicker"><ClipboardList size={17} />Centre des tâches</span>
          <strong>Gérez votre compte<br />en toute simplicité</strong>
          <span className="my-task-description">Consultez vos tâches et suivez votre activité.</span>
          <span className="my-task-cta">Voir <ArrowRight size={16} /></span>
        </span>
        <svg className="my-task-swoosh" viewBox="0 0 220 80" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 80C78 34 139 79 220 0v80H0Z" />
        </svg>
      </Link>

      <section className="my-links" aria-label="Services du compte">
        <div className="my-links-first">
          {firstRow.map(([href, label, Icon]) => (
            <Link key={href} href={href} data-testid={`link-${href.slice(1)}`}>
              <Icon size={22} strokeWidth={1.7} aria-hidden="true" /><span>{label}</span>
            </Link>
          ))}
        </div>
        <div className="my-links-second">
          {secondRow.map(([href, label, Icon]) => (
            <Link key={href} href={href} data-testid={`link-${href.slice(1)}`}>
              <Icon size={22} strokeWidth={1.7} aria-hidden="true" /><span>{label}</span>
            </Link>
          ))}
          <Link href="/gift" className="my-promo" data-testid="link-gift-promo">
            <span><strong>Échanger un cadeau</strong><small>Voir la page cadeau</small></span>
            <span className="my-promo-icon"><Gift size={25} strokeWidth={1.8} /></span>
            <i aria-hidden="true"><ArrowRight size={15} /></i>
          </Link>
        </div>
      </section>

      {err && <ErrorBox text={err} />}
      <button className="my-logout" onClick={logout} disabled={logoutMutation.isPending} data-testid="link-logout">
        <LogOut size={19} strokeWidth={2.1} />
        <span>{logoutMutation.isPending ? 'Déconnexion…' : 'Déconnexion'}</span>
        <svg viewBox="0 0 130 52" preserveAspectRatio="none" aria-hidden="true"><path d="M36 52C69 14 96 43 130 0v52H36Z" /></svg>
      </button>
      <BottomNav />
    </main>
  );
}
