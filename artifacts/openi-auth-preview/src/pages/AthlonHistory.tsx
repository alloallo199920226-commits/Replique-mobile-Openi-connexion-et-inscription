import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowLeft, Bell, CalendarDays, Clock3, Coins, CreditCard, Layers3, ListChecks, RotateCw, ShoppingCart, Activity as ActivityIcon } from 'lucide-react';
import { dt, fcfa } from '../lib/api';
import { photo, useTitle } from '../lib/ui';
import './history.css';

type HistoryRoute = 'deposit' | 'withdrawal' | 'balance';
const historyRoutes: { href: string; label: string; route: HistoryRoute; Icon: typeof CreditCard }[] = [
  { href: '/recharge/history', label: 'Recharges', route: 'deposit', Icon: CreditCard },
  { href: '/withdraw/history', label: 'Retraits', route: 'withdrawal', Icon: Coins },
  { href: '/history', label: 'Solde', route: 'balance', Icon: Layers3 },
];

export function AthlonHistory({ title, back, active, children }: {
  title: string; back: string; active: HistoryRoute; children: React.ReactNode;
}) {
  useTitle(title);
  return <main className="athh-root">
    <div className="athh-frame">
      <header className="athh-header">
        <Link href={back} className="athh-icon-link" aria-label="Retour" data-testid="link-back"><ArrowLeft size={23} strokeWidth={2.1} /></Link>
        <div className="athh-brand"><img src={photo('athlon-home-logo.png')} alt="ATHLON WORLD — Entreprise qui organise des courses" /></div>
        <Link href="/notifications" className="athh-icon-link athh-bell" aria-label="Notifications" data-testid="link-notifications"><Bell size={22} strokeWidth={1.8} /></Link>
      </header>
      <section className="athh-hero" aria-labelledby="athh-hero-title">
        <img className="athh-hero-image" src={photo('athlon-withdraw-hero.webp')} alt="" />
        <div className="athh-hero-copy">
          <div className="athh-kicker"><ListChecks size={28} strokeWidth={1.8} aria-hidden="true" />
            <h1 id="athh-hero-title">Historique de <em>recharge</em></h1>
          </div>
          <p>Suivez toutes vos opérations de recharge, retrait et de solde en temps réel.</p>
        </div>
      </section>
      <nav className="athh-tabs" role="tablist" aria-label="Historique des opérations">
        {historyRoutes.map(({ href, label, route, Icon }) => <Link key={route} href={href} role="tab"
          aria-selected={active === route} aria-current={active === route ? 'page' : undefined}
          data-testid={`tab-${href.slice(1).replaceAll('/', '-')}`} className="athh-tab">
          <Icon size={21} strokeWidth={2.2} aria-hidden="true" /><span>{label}</span>
        </Link>)}
      </nav>
      <section className="athh-content">{children}</section>
    </div>
  </main>;
}

export function HistorySkeleton() {
  return <div className="athh-skeleton" role="status" aria-busy="true" aria-label="Chargement de l’historique">
    <span className="athh-load-label">Chargement de l’historique…</span>
    <div className="athh-skel" /><div className="athh-skel" />
  </div>;
}

export function HistoryError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="athh-empty" role="alert">
    <ActivityIcon size={25} aria-hidden="true" />
    <p>{message}</p>
    <button type="button" className="athh-reload" onClick={onRetry} data-testid="button-retry"><RotateCw size={14} /> Réessayer</button>
  </div>;
}

export function HistoryEmpty({ children }: { children: React.ReactNode }) {
  return <div className="athh-empty" data-testid="text-empty">
    <ListChecks size={27} aria-hidden="true" /><p>{children}</p>
  </div>;
}

export function HistoryPager({ page, pages, busy, onPage }: {
  page: number; pages: number; busy: boolean; onPage: (n: number) => void;
}) {
  if (pages <= 1) return null;
  return <div className="athh-pager">
    <button type="button" disabled={busy || page <= 1} onClick={() => onPage(page - 1)} data-testid="button-prev">Précédent</button>
    <span aria-live="polite">{page} / {pages}</span>
    <button type="button" disabled={busy || page >= pages} onClick={() => onPage(page + 1)} data-testid="button-next">Suivant</button>
  </div>;
}

export function TransactionCard({ id, withdrawal, amount, rows }: {
  id: string; withdrawal: boolean; amount: string; rows: { label: string; value: React.ReactNode; icon: 'reference' | 'channel' | 'status' | 'date' | 'received' }[];
}) {
  const Icon = withdrawal ? Coins : CreditCard;
  const rowIcon = (name: string) => {
    if (name === 'reference') return <ShoppingCart size={17} />;
    if (name === 'channel') return <Layers3 size={17} />;
    if (name === 'date') return <CalendarDays size={17} />;
    if (name === 'received') return <Coins size={17} />;
    return <ActivityIcon size={17} />;
  };
  return <article className="athh-tx-card" data-testid={`tx-${id}`}>
    <header className="athh-tx-head">
      <span className="athh-tx-kind"><Icon size={22} strokeWidth={2.2} aria-hidden="true" />{withdrawal ? 'Ordre de retrait' : 'Ordre de dépôt'}</span>
      <span className="athh-amount-divider" aria-hidden="true" />
      <strong className="athh-amount">{amount}</strong>
    </header>
    <div className="athh-rows">{rows.map(({ label, value, icon }) => <div className="athh-row" key={label}>
      <span className="athh-row-label">{rowIcon(icon)}<span>{label}</span></span>
      <span className="athh-row-value">{value}</span>
    </div>)}</div>
  </article>;
}

export function StatusBadge({ label, color }: { label: string; color: string }) {
  const tone = color === '#1f9d55' ? 'athh-status-success' : color === '#f5a623' || label === 'À vérifier' ? 'athh-status-pending' : color === '#d64545' ? 'athh-status-failed' : 'athh-status-neutral';
  return <span className={`athh-status ${tone}`}><Clock3 size={13} aria-hidden="true" />{label}</span>;
}

export function ActivityCard({ id, label, createdAt, amount }: {
  id: string | number; label: string; createdAt: string; amount: number;
}) {
  return <article className="athh-activity" data-testid={`entry-${id}`}>
    <div><div className="athh-activity-label">{label}</div><div className="athh-activity-date">{dt(createdAt)}</div></div>
    <strong className={`athh-activity-amount ${amount < 0 ? 'athh-negative' : 'athh-positive'}`}>{amount < 0 ? '-' : '+'}{fcfa(Math.abs(amount))}</strong>
  </article>;
}

export function LegacyBalanceFilters({ value, onChange }: { value: number; onChange: (next: number) => void }) {
  const [focus, setFocus] = useState(false);
  return <div className="athh-legacy-tabs" role="tablist" aria-label="Filtres du solde" onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} data-focused={focus || undefined}>
    {['Historique du solde', 'Historique des retraits'].map((label, index) => <button key={label} type="button"
      role="tab" aria-selected={value === index} onClick={() => onChange(index)}
      data-testid={`tab-${index}`} className="athh-legacy-tab">{label}</button>)}
  </div>;
}
