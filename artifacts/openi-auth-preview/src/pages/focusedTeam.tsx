import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowLeft, ArrowRight, Bell, Check, Coins, Copy, Info, Link2, Users } from 'lucide-react';
import { useGetTeam } from '@workspace/api-client-react';
import { BottomNav, ErrorBox, Loading, photo, useTitle, BASE } from '../lib/ui';
import { errMsg, fcfa } from '../lib/api';
import { useConfig } from '../lib/session';
import './team.css';

type TeamLevel = { level: number; rate: number; count: number; commission: number };

function LaurelBadge({ level }: { level: number }) {
  return <svg className="team-badge-svg" viewBox="0 0 70 74" aria-hidden="true">
    <path className="laurel" d="M11 62C2 48 4 28 15 16M59 62c9-14 7-34-4-46" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path className="laurel-leaf" d="M8 48l-6-3 1 8 7 1M8 36l-6-1 3 7 6-1M11 25l-5-3 1 7 7 2M16 16l-3-5 5 3 2 6M62 48l6-3-1 8-7 1M62 36l6-1-3 7-6-1M59 25l5-3-1 7-7 2M54 16l3-5-5 3-2 6" fill="currentColor" />
    <path className="shield" d="M35 5 57 13v19c0 16-9 26-22 33C22 58 13 48 13 32V13L35 5Z" fill="currentColor" />
    <path className="shield-inner" d="M35 10 52 16v16c0 12-7 21-17 27-10-6-17-15-17-27V16l17-6Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
    <path className="crown" d="m27 24 5 4 3-7 3 7 5-4-2 8H29l-2-8Z" fill="currentColor" />
    <text x="35" y="48" textAnchor="middle" className="badge-level">Lv{level}</text>
  </svg>;
}

export function Team() {
  useTitle('Équipe');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const q = useGetTeam();
  const cfg = useConfig().data;
  if (q.isLoading) return <main className="page focused-team"><TeamHeader /><Loading label="Chargement de votre équipe" /><BottomNav /></main>;
  if (q.isError || !q.data) return <main className="page focused-team"><TeamHeader /><ErrorBox text={`Équipe indisponible : ${errMsg(q.error)}`} onRetry={() => q.refetch()} /><BottomNav /></main>;
  const t = q.data;
  const link = `${window.location.origin}${BASE}register?code=${encodeURIComponent(t.referral_code)}`;
  const rates = cfg?.rates;
  const actualRates = t.levels.map((l: TeamLevel) => l.rate);
  const displayRates = rates && rates.length >= 3 ? rates : actualRates;
  const rateText = displayRates.length >= 3
    ? <> <strong>{displayRates[0]} %</strong> (niveau 1), <strong>{displayRates[1]} %</strong> (niveau 2) et <strong>{displayRates[2]} %</strong> (niveau 3)</>
    : <> {t.levels.map((l: TeamLevel, i: number) => <span key={l.level}>{i > 0 ? (i === t.levels.length - 1 ? ' et ' : ', ') : ''}<strong>{l.rate} %</strong> (niveau {l.level})</span>)}</>;
  const copy = async (value: string, label: string) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(value);
      setMsg({ ok: true, t: `${label} copié.` });
    } catch {
      setMsg({ ok: false, t: `Échec de la copie : votre navigateur a refusé l'accès au presse-papiers. Sélectionnez le texte et copiez-le manuellement.` });
    }
  };
  return (
    <main className="page focused-team" data-testid="page-team">
      <TeamHeader />
      <section className="team-hero" aria-label="Équipe ATHLON WORLD">
        <img className="team-hero-photo" src={photo('athlon-team-hero.webp')} alt="Athlète africain courant un marathon" />
        <div className="team-hero-shade" />
        <svg className="team-swoosh team-swoosh-top" viewBox="0 0 250 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h250C160 6 93 31 0 90V0Z" /><path d="M0 0h197C117 12 65 38 0 78V0Z" /></svg>
        <svg className="team-swoosh team-swoosh-bottom" viewBox="0 0 420 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 80C118-10 224-12 420 94C244 20 140 12 0 100Z" /><path d="M0 100C130 17 248 18 420 94C242 34 143 32 0 100Z" /></svg>
        <svg className="team-swoosh team-swoosh-edge" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true"><path d="M100 0C48 88 80 191 0 300h100V0Z" /><path d="M100 0C68 92 95 186 33 300h67V0Z" /></svg>
        <div className="team-hero-copy">
          <h1><Users size={34} strokeWidth={2.5} />Équipe</h1>
          <Link href="/team/details" className="team-hero-cta" data-testid="link-team-details-btn">Détails de l’équipe <ArrowRight size={17} /></Link>
        </div>
      </section>
      <section className="team-invites" aria-label="Informations d’invitation">
        <div className="team-invite-panel team-invite-code">
          <div className="team-invite-heading"><span className="team-round-icon"><Users size={17} /></span><span>Code d’invitation</span></div>
          <div className="team-code-copy">
            <span className="team-code-value" data-testid="text-code">{t.referral_code}</span>
            <button className="team-copy" onClick={() => void copy(t.referral_code, 'Code')} data-testid="button-copy-code" aria-label="COPIER le code d’invitation"><Copy size={16} /><span>COPIER</span></button>
          </div>
        </div>
        <div className="team-invite-panel team-invite-url">
          <div className="team-invite-heading"><span className="team-round-icon"><Link2 size={17} /></span><span>Lien d’invitation</span></div>
          <div className="team-url-copy">
            <span className="team-url-value" data-testid="text-link">{link}</span>
            <button className="team-copy" onClick={() => void copy(link, 'Lien')} data-testid="button-copy-link" aria-label="COPIER le lien d’invitation"><Copy size={16} /><span>COPIER</span></button>
          </div>
        </div>
      </section>
      {msg && <p className={`team-copy-status ${msg.ok ? 'is-ok' : 'is-error'}`} role="status" data-testid="status-copy">{msg.ok && <Check size={15} />}{msg.t}</p>}
      <div className="team-aggregate-links" aria-label="Statistiques totales">
        <Link href="/team/details" data-testid="link-team-details"><span><strong data-testid="text-commissions">{fcfa(t.commissions)}</strong> Récompenses totales</span><ArrowRight size={14} /></Link>
        <Link href="/team/details" data-testid="link-total-users"><span><strong data-testid="text-total-users">{t.total}</strong> Utilisateurs totaux</span><ArrowRight size={14} /></Link>
      </div>
      <section className="team-levels" aria-label="Niveaux de commission">
        {t.levels.map((l: TeamLevel) => (
          <Link key={l.level} href={`/team/details?level=${l.level}`} className={`team-level level-${l.level}`} data-testid={`level-${l.level}`}>
            <span className="team-level-medal"><LaurelBadge level={l.level} /></span>
            <span className="sr-only">Lv{l.level}</span>
            <span className="team-level-stat team-level-rate"><strong>{l.rate}%</strong><span>Commission</span></span>
            <span className="team-level-stat"><span className="team-stat-label"><Users size={15} />Utilisateurs</span><strong>{l.count}</strong></span>
            <span className="team-level-stat team-level-reward"><span className="team-stat-label"><Coins size={15} />Récompenses</span><strong>{fcfa(l.commission)}</strong></span>
          </Link>
        ))}
      </section>
      <aside className="team-policy">
        <span className="team-policy-icon"><Info size={28} strokeWidth={2.3} /></span>
        <p>Lorsqu’un membre que vous avez invité effectue son premier dépôt approuvé, vous recevez une commission{rateText} sur ce premier dépôt uniquement. Aucun effet rétroactif.</p>
      </aside>
      <BottomNav />
    </main>
  );
}

function TeamHeader() {
  return <header className="team-header">
    <Link href="/home" className="team-back" aria-label="Retour à l’accueil" data-testid="link-back"><ArrowLeft size={23} /></Link>
    <Link href="/home" className="team-brand" aria-label="ATHLON WORLD — Accueil"><img src={photo('athlon-products-logo.png')} alt="ATHLON WORLD — Entreprise qui organise les marathons" /></Link>
    <Link href="/notifications" className="team-bell" aria-label="Notifications" data-testid="button-bell"><Bell size={21} /><i /></Link>
  </header>;
}
