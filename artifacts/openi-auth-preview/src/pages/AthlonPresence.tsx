import { useLocation, Link } from 'wouter';
import { ArrowLeft, Bell, CalendarCheck2, CalendarDays, CircleCheck, Coins, Info } from 'lucide-react';
import { fcfa } from '../lib/api';
import { photo, useTitle } from '../lib/ui';
import './presence.css';

type AthlonPresenceProps = {
  dailyAmount?: number;
  total?: number;
  days?: number;
  checkedIn: boolean;
  loading: boolean;
  pending: boolean;
  queryError?: string;
  mutationError?: string;
  successMessage?: string;
  onCheckIn: () => void;
  onRetry: () => void;
};

function LaurelMedal() {
  return (
    <svg className="atpr-medal-art" viewBox="0 0 148 92" role="img" aria-label="Médaille de présence">
      <defs><linearGradient id="atpr-medal-gold" x2=".8" y2="1"><stop stopColor="#fff2ac" /><stop offset=".48" stopColor="#e6ae2c" /><stop offset="1" stopColor="#9b5e09" /></linearGradient></defs>
      <path d="M36 78C18 66 11 48 15 26c13 7 22 18 25 33M30 67l-13-4m19-10-12-6m14-3-7-12m82 46c18-12 25-30 21-52-13 7-22 18-25 33m14-25 13-4m-19 14 12-6m-14-3 7-12" fill="none" stroke="#f4c84f" strokeWidth="4" strokeLinecap="round" />
      {[0, 1].map((side) => <g key={side} transform={side ? 'translate(148 0) scale(-1 1)' : undefined}>{[0, 1, 2, 3, 4, 5].map((leaf) => <g key={leaf} transform={`translate(${17 + leaf * 3.3} ${35 + leaf * 7}) rotate(${-38 + leaf * 11})`}><path d="M0 0C-12-8-8-16-7-17C2-12 4-5 0 0Z" fill="#efc543" /><path d="M1 2C5-9 13-10 15-9C14 0 7 4 1 2Z" fill="#d7a91f" /></g>)}</g>)}
      <circle cx="74" cy="37" r="30" fill="url(#atpr-medal-gold)" stroke="#fff0a0" strokeWidth="3" />
      <circle cx="74" cy="37" r="23" fill="#f8cf58" stroke="#986811" strokeWidth="2" />
      <path d="m74 18 5.3 11 12.2 1.8-8.8 8.6 2.1 12.1L74 45.8l-10.8 5.7 2.1-12.1-8.8-8.6L68.7 29 74 18Z" fill="#fff7cd" stroke="#bf8617" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  );
}

export default function AthlonPresence({
  dailyAmount, total, days, checkedIn, loading, pending, queryError, mutationError,
  successMessage, onCheckIn, onRetry,
}: AthlonPresenceProps) {
  const [, navigate] = useLocation();
  useTitle('Présence');
  const error = mutationError || (queryError ? `Présence indisponible : ${queryError}` : undefined);

  return (
    <main className="atpr-page">
      <div className="atpr-shell">
        <header className="atpr-header">
          <button className="atpr-round atpr-back" type="button" aria-label="Retour à l’accueil" data-testid="button-back-home" onClick={() => navigate('/home')}>
            <ArrowLeft size={21} strokeWidth={2.2} />
          </button>
          <Link href="/home" className="atpr-brand" aria-label="ATHLON WORLD — Accueil" data-testid="link-athlon-home">
            <img src={photo('athlon-home-logo.png')} alt="ATHLON WORLD — Entreprise qui organise des courses" />
          </Link>
          <Link href="/notifications" className="atpr-round atpr-bell" aria-label="Notifications" data-testid="link-notifications">
            <Bell size={21} strokeWidth={2} />
            <span className="atpr-notice-dot" aria-hidden="true" />
          </Link>
        </header>

        <section className="atpr-hero" aria-labelledby="atpr-heading">
          <div className="atpr-hero-image" aria-hidden="true">
            <img src={photo('athlon-presence-hero.webp')} alt="" />
          </div>
          <div className="atpr-hero-shade" aria-hidden="true" />
          <svg className="atpr-hero-top-wave" viewBox="0 0 480 46" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40C85-12 157 15 235 12S399 2 480 0" fill="none" stroke="#a8f000" strokeWidth="11" /></svg>
          <div className="atpr-hero-copy">
            <div className="atpr-hero-heading">
            <CalendarCheck2 className="atpr-hero-icon" size={37} strokeWidth={2.6} aria-hidden="true" />
            <h1 id="atpr-heading">Présence</h1>
            </div>
            <span className="atpr-accent-line" />
            <p>Pointez chaque jour et recevez votre bonus de présence.</p>
          </div>
          <svg className="atpr-hero-wave" viewBox="0 0 480 82" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 23C94 70 179 50 264 57c91 7 147 18 216-36v61H0Z" fill="#a8f000" />
            <path d="M0 35c88 42 181 31 271 37 87 6 139 2 209-36v46H0Z" fill="#f4fff9" />
          </svg>
        </section>

        <section className={`atpr-reward${checkedIn ? ' atpr-reward-earned' : ''}`} aria-label="Bonus quotidien">
          <div className="atpr-plaque">
            <svg className="atpr-plaque-shape" viewBox="0 0 400 190" preserveAspectRatio="none" aria-hidden="true">
              <defs><linearGradient id="atpr-plaque-green" x2=".3" y2="1"><stop stopColor="#087c24" /><stop offset=".6" stopColor="#004c1d" /><stop offset="1" stopColor="#002e13" /></linearGradient></defs>
              <path d="M200 5C260 8 339 21 373 37Q394 48 391 78L383 132Q382 153 354 162C305 177 251 185 200 187C149 185 95 177 46 162Q18 153 17 132L9 78Q6 48 27 37C61 21 140 8 200 5Z" fill="url(#atpr-plaque-green)" stroke="#a8f000" strokeWidth="6" />
              <path d="M200 12C267 17 333 26 367 43Q385 53 383 78L375 130Q374 147 350 155C303 170 249 179 200 180C151 179 97 170 50 155Q26 147 25 130L17 78Q15 53 33 43C67 26 133 17 200 12Z" fill="none" stroke="#60af1a" strokeWidth="1" />
            </svg>
            <div className="atpr-plaque-inner">
              <LaurelMedal />
              <div className="atpr-reward-amount" data-testid="text-daily" aria-live="polite">
                {loading && dailyAmount === undefined ? <span className="atpr-value-skeleton" aria-label="Chargement du bonus" /> : dailyAmount !== undefined ? (
                  <><span className="atpr-currency">FCFA</span><strong>{dailyAmount.toLocaleString('fr-FR')}</strong></>
                ) : <span className="atpr-unavailable">Indisponible</span>}
              </div>
              <span className="atpr-reward-label">Bonus quotidien</span>
            </div>
          </div>
        </section>

        <section className="atpr-stats" aria-label="Statistiques de présence">
          <div className="atpr-stat">
            <Coins className="atpr-stat-icon" size={31} strokeWidth={2.4} aria-hidden="true" />
            <strong data-testid="text-total" className="atpr-stat-value">
              {loading && total === undefined ? <span className="atpr-small-skeleton" /> : total !== undefined ? fcfa(total) : '—'}
            </strong>
            <span className="atpr-stat-label">Bonus cumulé</span>
          </div>
          <span className="atpr-stat-divider" aria-hidden="true" />
          <div className="atpr-stat">
            <CalendarDays className="atpr-stat-icon" size={31} strokeWidth={2.4} aria-hidden="true" />
            <strong data-testid="text-days" className="atpr-stat-value">
              {loading && days === undefined ? <span className="atpr-small-skeleton" /> : days !== undefined ? days.toLocaleString('fr-FR') : '—'}
            </strong>
            <span className="atpr-stat-label">Jours de présence</span>
          </div>
        </section>

        <div className="atpr-action-wrap">
          <button
            className={`atpr-checkin${checkedIn ? ' atpr-checkin-done' : ''}`}
            type="button"
            onClick={onCheckIn}
            disabled={loading || pending || checkedIn || !!queryError || dailyAmount === undefined}
            aria-busy={pending}
            data-testid="button-pointer"
          >
            <span className="atpr-check-icon" aria-hidden="true">
              {pending ? <span className="atpr-button-skeleton" /> : <CircleCheck size={35} strokeWidth={1.8} />}
            </span>
            <span>{pending ? 'Enregistrement…' : checkedIn ? 'Déjà pointé aujourd’hui' : 'Pointer ma présence aujourd’hui'}</span>
          </button>
        </div>

        {error && (
          <div className="atpr-feedback atpr-feedback-error" role="alert" data-testid="status-error">
            <span>{error}</span>
            {queryError && <button type="button" onClick={onRetry} data-testid="button-retry">Réessayer</button>}
          </div>
        )}
        {successMessage && <p className="atpr-feedback atpr-feedback-success" role="status" data-testid="status-ok">{successMessage}</p>}

        <section className="atpr-info" aria-labelledby="atpr-info-title">
          <header className="atpr-info-heading">
            <span className="atpr-info-icon"><Info size={21} strokeWidth={2.4} /></span>
            <h2 id="atpr-info-title">Informations importantes</h2>
          </header>
          <ol className="atpr-info-list">
            <li>Récompense de présence quotidienne : {dailyAmount !== undefined ? fcfa(dailyAmount) : loading ? <span className="atpr-inline-skeleton" aria-label="Chargement du montant" /> : 'indisponible'}.</li>
            <li>Pointez une seule fois par jour.</li>
            <li>Le jour change à minuit UTC (00h00 UTC) ; pointez à nouveau après ce moment.</li>
          </ol>
        </section>
      </div>
    </main>
  );
}
