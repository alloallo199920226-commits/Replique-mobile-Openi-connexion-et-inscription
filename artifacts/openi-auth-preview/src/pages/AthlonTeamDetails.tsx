import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowLeft, Bell, CalendarDays, Coins, Users } from 'lucide-react';
import { dt, fcfa, str } from '../lib/api';
import { photo, useTitle } from '../lib/ui';
import './team-details.css';

type TeamMember = {
  phone?: unknown;
  created_at?: unknown;
  deposit_amount?: unknown;
};

type TeamLevel = {
  level: number;
  count: number;
  members: TeamMember[];
};

type AthlonTeamDetailsProps = {
  loading: boolean;
  error?: string;
  retry: () => void;
  levels: TeamLevel[];
  selectedLevel?: number;
  page: number;
  onSelectLevel: (level: number) => void;
  onPage: (page: number) => void;
};

const PAGE_SIZE = 30;

function MoneyMark() {
  return <span className="attd-coins" aria-hidden="true"><Coins size={25} strokeWidth={2.6} /></span>;
}

function Laurel({ className = '' }: { className?: string }) {
  return <svg className={`attd-laurel ${className}`} viewBox="0 0 46 64" aria-hidden="true">
    <path d="M36 58C14 49 7 30 12 8c13 8 21 21 22 38M11 20l11 7m-11 4 13 5m-7-17 1 12m9 9 12 7m-12-1 15 1" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M12 8c-2 7 1 11 10 14C21 14 18 10 12 8Zm-1 14c-2 7 2 11 12 13-2-7-6-11-12-13Zm5 15c0 7 5 10 15 10-4-7-9-10-15-10Zm9 12c3 7 9 8 18 5-6-5-12-7-18-5Z" fill="currentColor" />
  </svg>;
}

function TrackArtwork() {
  return <svg className="attd-track" viewBox="0 0 430 245" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="attd-track-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eaf8ef" stopOpacity="0" /><stop offset=".58" stopColor="#b5e8c7" stopOpacity=".23" /><stop offset="1" stopColor="#63c58a" stopOpacity=".5" /></linearGradient>
      <linearGradient id="attd-track-edge" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#42bf73" stopOpacity=".68" /><stop offset=".5" stopColor="#a0db76" stopOpacity=".38" /><stop offset="1" stopColor="#42bf73" stopOpacity=".68" /></linearGradient>
    </defs>
    <path d="M0 96Q64 102 103 141Q145 184 162 245H0Zm430 0q-64 6-103 45-42 43-59 104h162Z" fill="url(#attd-track-floor)" />
    <g fill="none" stroke="url(#attd-track-edge)" strokeWidth="1.5" opacity=".58">
      <path d="M0 72Q56 93 82 132T126 245M0 54Q70 77 101 122t55 123M430 72q-56 21-82 60t-44 113M430 54q-70 23-101 68t-55 123" />
      <path d="M0 111q58 19 83 58t38 76M430 111q-58 19-83 58t-38 76" opacity=".65" />
    </g>
    <path d="M0 157Q104 164 215 93q111 71 215 64" fill="none" stroke="#8ed5a5" strokeWidth="1.4" opacity=".45" />
    <path d="M215 93C202 133 177 181 142 245m73-152c-2 49-5 101-4 152m4-152c2 49 5 101 4 152m-4-152c13 40 38 88 73 152" fill="none" stroke="#fff" strokeWidth="2" opacity=".82" />
    <path d="M0 177Q101 187 215 103q114 84 215 74" fill="none" stroke="#66c58a" strokeWidth="2" opacity=".42" />
    <g fill="none" stroke="#238e52" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" opacity=".37">
      <circle cx="39" cy="113" r="5" fill="#238e52" stroke="none" />
      <path d="m38 120-7 15 11 7 7 15m-10-21-12-2-7 8m17-7 11-9 8 5m-20 15-9 17m13-16 11 13" />
      <circle cx="391" cy="113" r="5" fill="#238e52" stroke="none" />
      <path d="m392 120 7 15-11 7-7 15m10-21 12-2 7 8m-17-7-11-9-8 5m20 15 9 17m-13-16-11 13" />
    </g>
  </svg>;
}

function EndOfTeamList() {
  return <section className="attd-end" data-testid="team-end-of-list" aria-label="Fin de la liste des membres">
    <TrackArtwork />
    <div className="attd-end-content">
      <span className="attd-end-icon"><Users size={48} strokeWidth={2.5} aria-hidden="true" /></span>
      <h2>Plus aucune donnée</h2>
      <p>Aucun autre membre dans cette équipe<br className="attd-wide-break" /> pour le moment.</p>
    </div>
  </section>;
}

function LoadingTeam() {
  return <div className="attd-loading" role="status" aria-label="Chargement de votre équipe" aria-busy="true" data-testid="status-loading">
    <span className="attd-skeleton attd-skeleton-hero" />
    <span className="attd-skeleton attd-skeleton-levels" />
    <span className="attd-skeleton attd-skeleton-row" />
  </div>;
}

export default function AthlonTeamDetails({
  loading, error, retry, levels, selectedLevel, page, onSelectLevel, onPage,
}: AthlonTeamDetailsProps) {
  useTitle('Mon équipe');
  const [expandedMember, setExpandedMember] = useState<number | null>(null);
  const current = levels.find((level) => level.level === selectedLevel) ?? levels[0];
  const members = current?.members ?? [];
  const pageCount = Math.max(1, Math.ceil(members.length / PAGE_SIZE));
  const pageMembers = members.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hasEnd = members.length > 0 && page >= pageCount && pageMembers.length > 0;

  return <main className="attd-page" data-testid="page-team-details">
    <div className="attd-shell">
      <header className="attd-header">
        <Link href="/team" className="attd-round attd-back" aria-label="Retour à Mon équipe" data-testid="link-team-back"><ArrowLeft size={22} strokeWidth={2.3} /></Link>
        <Link href="/team" className="attd-brand" aria-label="ATHLON WORLD — Mon équipe" data-testid="link-team-brand">
          <img src={photo('athlon-home-logo.png')} alt="ATHLON WORLD — Entreprise qui organise des courses" />
        </Link>
        <Link href="/notifications" className="attd-round attd-bell" aria-label="Notifications" data-testid="link-notifications">
          <Bell size={21} strokeWidth={2.1} /><span aria-hidden="true" />
        </Link>
      </header>

      <section className="attd-hero" aria-labelledby="attd-title">
        <img className="attd-hero-photo" src={photo('athlon-team-hero.webp')} alt="" />
        <div className="attd-hero-shade" aria-hidden="true" />
        <svg className="attd-hero-ribbons" viewBox="0 0 480 300" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 236C74 218 124 230 188 248c88 24 178 14 292-51v103H0Z" fill="#84ff00" />
          <path d="M0 247C77 229 125 244 190 259c89 21 174 10 290-48v55c-106 45-198 50-293 27C113 279 62 260 0 270Z" fill="#f6fff4" />
          <path d="M0 262C74 246 127 264 193 277c91 19 179 8 287-37v35c-99 40-192 44-287 21-76-18-129-36-193-22Z" fill="#22a94c" />
        </svg>
        <div className="attd-hero-copy">
          <h1 id="attd-title"><Users size={34} strokeWidth={2.6} aria-hidden="true" />Mon équipe</h1>
          <p>Suivez la performance de<br /> votre équipe et vos gains<br /> par niveau.</p>
          <span className="attd-hero-dash" />
        </div>
      </section>

      {loading && <LoadingTeam />}
      {error && <div className="attd-error" role="alert" data-testid="status-error">
        <div><strong>L’équipe n’est pas disponible.</strong><span>{error}</span></div>
        <button type="button" onClick={retry} data-testid="button-retry">Réessayer</button>
      </div>}

      {!loading && !error && levels.length === 0 && <div className="attd-no-levels" role="status" data-testid="status-no-levels">
        <Users size={25} aria-hidden="true" /><span>Les niveaux de votre équipe sont momentanément indisponibles.</span>
      </div>}

      {!loading && !error && current && <>
        <section className="attd-levels" aria-label="Niveaux de mon équipe" role="tablist">
          {[1, 2, 3].map((levelNumber) => {
            const level = levels.find((item) => item.level === levelNumber);
            const active = level?.level === current.level;
            const totalDeposits = level
              ? level.members.reduce((total, member) => total + (Number(member.deposit_amount) || 0), 0)
              : undefined;
            return <button
              key={levelNumber}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="attd-members"
              className={`attd-level${active ? ' is-selected' : ''}`}
              onClick={() => level && onSelectLevel(level.level)}
              disabled={!level}
              data-testid={`tab-level-${levelNumber}`}
            >
              {active && totalDeposits !== undefined && totalDeposits < 100000 && <Laurel className="attd-laurel-left" />}
              <MoneyMark />
              <strong className="attd-level-total" data-testid={`text-deposits-${levelNumber}`}>{totalDeposits === undefined ? '—' : fcfa(totalDeposits)}</strong>
              <span className="attd-level-label">Niveau {levelNumber} <i>({level?.count ?? '—'})</i></span>
              {active && totalDeposits !== undefined && totalDeposits < 100000 && <Laurel className="attd-laurel-right" />}
            </button>;
          })}
        </section>

        <section className="attd-member-heading" id="attd-members">
          <span className="attd-heading-group"><Users size={28} strokeWidth={2.6} aria-hidden="true" /><h2>Membres de mon équipe</h2></span>
          <span className="attd-member-count" data-testid="text-member-count">{current.count} {current.count === 1 ? 'membre' : 'membres'}</span>
        </section>

        {members.length === 0 && <div className="attd-empty-level" data-testid="text-empty">
          <span className="attd-empty-mark"><Users size={31} aria-hidden="true" /></span>
          <p>Aucun membre à ce niveau.</p>
        </div>}

        <div className="attd-member-list">
          {pageMembers.map((member, index) => {
            const memberIndex = (page - 1) * PAGE_SIZE + index;
            const deposit = member.deposit_amount;
            const phone = str(member.phone);
            const createdAt = str(member.created_at);
            return <article className={`attd-member${expandedMember === memberIndex ? ' is-expanded' : ''}`} key={`${phone}-${createdAt}-${memberIndex}`} data-testid={`member-${current.level}-${memberIndex}`}>
              <span className="attd-runner-avatar" aria-hidden="true">
                <svg viewBox="0 0 48 48"><circle cx="27" cy="11" r="5" /><path d="m24 17 8 2 5 8-5 2-4-5-4 8-5-2 4-9-8 2-2-4 11-2Zm7 4 8 2m-22-3-5-4m9 15-7 7m11-6 8 8" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
              <div className="attd-member-copy">
                <strong className="attd-phone" data-testid={`text-member-phone-${memberIndex}`}>{phone || '—'}</strong>
                <span className="attd-date"><CalendarDays size={18} strokeWidth={2.3} aria-hidden="true" />{createdAt ? dt(createdAt) : '—'}</span>
              </div>
              <span className="attd-member-divider" aria-hidden="true" />
              <button
                className="attd-deposit"
                type="button"
                aria-expanded={expandedMember === memberIndex}
                aria-label={`${expandedMember === memberIndex ? 'Masquer' : 'Afficher'} le montant du dépôt de ${phone || 'ce membre'}`}
                onClick={() => setExpandedMember(expandedMember === memberIndex ? null : memberIndex)}
                data-testid={`button-member-detail-${memberIndex}`}
              >{deposit == null || deposit === '' ? '—' : `${Number(deposit).toLocaleString('en-US')} FCFA`}</button>
              <span className="attd-member-chevron" aria-hidden="true">›</span>
              {expandedMember === memberIndex && <p className="attd-member-detail" role="status">Montant du dépôt enregistré : {deposit == null || deposit === '' ? 'indisponible' : fcfa(Number(deposit))}</p>}
            </article>;
          })}
        </div>

        {pageCount > 1 && <nav className="attd-pagination" aria-label="Pagination des membres">
          <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1} data-testid="button-prev">Précédent</button>
          <span aria-live="polite">Page {page} / {pageCount}</span>
          <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pageCount} data-testid="button-next">Suivant</button>
        </nav>}

        {hasEnd && <EndOfTeamList />}
      </>}
    </div>
  </main>;
}
