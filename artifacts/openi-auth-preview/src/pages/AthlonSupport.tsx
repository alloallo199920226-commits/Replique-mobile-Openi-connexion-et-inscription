import { ArrowLeft, Bell, ChevronRight, Headset, Info, ShieldCheck, Zap } from 'lucide-react';
import { FaTelegramPlane, FaWhatsapp } from 'react-icons/fa';
import { Link } from 'wouter';
import { photo, useTitle } from '../lib/ui';
import './support.css';

type SupportSite = {
  support_url?: string;
  whatsapp_url?: string;
  telegram_group_url?: string;
  telegram_channel_url?: string;
  support_hours?: string;
  service_image_url?: string;
};

type AthlonSupportProps = {
  loading: boolean;
  error?: string;
  retry: () => void;
  site?: SupportSite;
};

const secureUrl = (value?: string) => {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value.trim())) return '';
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && url.hostname && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
};

function TrackArt() {
  return <svg className="atsu-track-art" viewBox="0 0 473 150" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="atsu-track-wash" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#effcf4" stopOpacity="0" /><stop offset="1" stopColor="#64c98c" stopOpacity=".57" /></linearGradient>
      <radialGradient id="atsu-track-light"><stop stopColor="#faffd7" /><stop offset="1" stopColor="#faffd7" stopOpacity="0" /></radialGradient>
    </defs>
    <path d="M0 65Q78 70 126 104T184 150H0Zm473 0q-78 5-126 39t-58 46h184Z" fill="url(#atsu-track-wash)" />
    <ellipse cx="236.5" cy="119" rx="105" ry="52" fill="url(#atsu-track-light)" />
    <g fill="none" stroke="#fff" strokeWidth="2" opacity=".9">
      <path d="M236 78Q215 106 159 150M236 78q-7 31-6 72m6-72q7 31 6 72m-6-72q21 28 77 72" />
      <path d="M0 113q96 8 184 37m289-37q-96 8-184 37" opacity=".7" />
    </g>
    <g fill="none" stroke="#31a961" strokeWidth="1.4" opacity=".52">
      <path d="M0 48q101 28 150 102M0 34q123 25 172 116m301-102q-101 28-150 102m150-116q-123 25-172 116" />
      <path d="M0 85q75 16 122 65m351-65q-75 16-122 65" />
    </g>
    <g fill="#087d32" opacity=".72">
      <circle cx="45" cy="84" r="5" /><path d="m43 90-8 17 10 6 7 13 4-2-6-17 10-8 8 2 2-4-12-5-11 8-1-10Zm-1 22-9 14 4 3 12-12m4-4 9 12 4-3-7-13" />
      <circle cx="428" cy="84" r="5" /><path d="m430 90 8 17-10 6-7 13-4-2 6-17-10-8-8 2-2-4 12-5 11 8 1-10Zm1 22 9 14-4 3-12-12m-4-4-9 12-4-3 7-13" />
    </g>
  </svg>;
}

function Laurel({ side }: { side: 'left' | 'right' }) {
  return <svg className={`atsu-laurel atsu-laurel-${side}`} viewBox="0 0 34 62" aria-hidden="true">
    <path d="M28 56C10 44 6 26 10 7c12 8 18 19 18 35M11 18l11 7m-9 5 12 5m-9-16 2 12m4 8 10 6m-10-1 11 1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M10 7c-2 7 2 11 10 14C19 13 16 9 10 7Zm1 15c-1 7 3 10 12 12-2-7-6-10-12-12Zm4 14c1 7 5 10 14 10-4-7-8-10-14-10Zm8 12c3 6 8 7 15 4-5-4-10-6-15-4Z" fill="currentColor" />
  </svg>;
}

function SupportHeader() {
  return <header className="atsu-header">
    <Link href="/my" className="atsu-round atsu-back" aria-label="Retour à Mon espace" data-testid="link-support-back"><ArrowLeft size={22} strokeWidth={2.4} /></Link>
    <Link href="/home" className="atsu-brand" aria-label="ATHLON WORLD — Accueil" data-testid="link-support-brand">
      <img src={photo('athlon-home-logo.png')} alt="ATHLON WORLD — Entreprise qui organise des courses" />
    </Link>
    <Link href="/notifications" className="atsu-round atsu-bell" aria-label="Notifications" data-testid="link-support-notifications">
      <Bell size={22} strokeWidth={2.1} /><span className="atsu-notice-dot" aria-hidden="true" />
    </Link>
  </header>;
}

function ContactCard({ href, label, description, kind, testId }: {
  href?: string;
  label: string;
  description: string;
  kind: 'telegram' | 'whatsapp';
  testId: string;
}) {
  const url = secureUrl(href);
  const content = <>
    <span className={`atsu-contact-icon atsu-contact-icon-${kind}`} aria-hidden="true">
      {kind === 'whatsapp' ? <FaWhatsapp size={27} /> : <FaTelegramPlane size={25} />}
    </span>
    <span className="atsu-contact-divider" aria-hidden="true" />
    <span className="atsu-contact-copy">
      <strong>{label}</strong>
      <span>{description}</span>
    </span>
    <ChevronRight className="atsu-contact-arrow" size={24} strokeWidth={2.8} aria-hidden="true" />
  </>;
  return url
    ? <a className="atsu-contact-card" href={url} target="_blank" rel="noopener noreferrer" data-testid={testId}>{content}</a>
    : <div className="atsu-contact-card is-disabled" aria-disabled="true" data-testid={testId}>{content}</div>;
}

function ConfigState({ error, retry }: { error?: string; retry: () => void }) {
  return <section className="atsu-state" role="alert" data-testid="status-support-config-error">
    <Info size={25} aria-hidden="true" />
    <div><strong>Le service client n’est pas disponible.</strong><span>{error || 'La configuration n’a pas pu être chargée.'}</span></div>
    <button type="button" onClick={retry} data-testid="button-support-retry">Réessayer</button>
  </section>;
}

export default function AthlonSupport({ loading, error, retry, site }: AthlonSupportProps) {
  useTitle('Service client');
  const supportHandle = typeof site?.support_url === 'string'
    ? site.support_url.match(/^https:\/\/t\.me\/([a-zA-Z0-9_]+)\/?$/)?.[1]
    : undefined;
  const profileImage = secureUrl(site?.service_image_url) || photo('athlon-support-profile-wide.webp');

  return <main className="atsu-page" data-testid="page-support">
    <div className="atsu-shell">
      <SupportHeader />
      {loading ? <div className="atsu-loading" role="status" aria-busy="true" aria-label="Chargement du service client" data-testid="status-support-loading">
        <span className="atsu-skeleton atsu-skeleton-hero" /><span className="atsu-skeleton atsu-skeleton-row" /><span className="atsu-skeleton atsu-skeleton-row" /><span className="atsu-skeleton atsu-skeleton-row" />
      </div> : error ? <ConfigState error={error} retry={retry} /> : <>
        <section className="atsu-hero" aria-labelledby="atsu-title">
          <img className="atsu-hero-image" src={photo('athlon-support-hero.webp')} alt="" />
          <div className="atsu-hero-shade" aria-hidden="true" />
          <div className="atsu-hero-copy">
            <div className="atsu-hero-heading">
              <Headset className="atsu-hero-icon" size={37} strokeWidth={2.5} aria-hidden="true" />
              <h1 id="atsu-title">Service client</h1>
            </div>
            <span className="atsu-hero-dash" />
            <p>Votre conseiller<br />client dédié</p>
          </div>
          <svg className="atsu-hero-ribbons" viewBox="0 0 473 54" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 12C82 24 143 9 218 17c84 10 162 19 255-7v44H0Z" fill="#a8f000" />
            <path d="M0 25c80 7 144-2 218 7 88 10 166 15 255-7v21c-92 24-170 14-257 6C139 46 75 57 0 44Z" fill="#f8fff7" />
            <path d="M0 35c76 6 141-5 216 4 91 10 168 16 257-8v15c-91 23-170 13-257 5C138 44 74 54 0 45Z" fill="#22a94c" />
          </svg>
        </section>

        <section className="atsu-contacts" aria-label="Contacter ATHLON WORLD">
          <ContactCard href={site?.support_url} kind="telegram" label={supportHandle ? `@${supportHandle}` : 'Assistance sur Telegram'} description="Assistance rapide sur Telegram" testId="link-support-url" />
          <ContactCard href={site?.whatsapp_url} kind="whatsapp" label="Chaîne WhatsApp officielle" description="Recevez nos actualités et assistance" testId="link-support-whatsapp" />
          <ContactCard href={site?.telegram_group_url} kind="telegram" label="Communauté Telegram officielle" description="Échangez avec la communauté Athlon World" testId="link-telegram-group" />
          {site?.telegram_channel_url && <ContactCard href={site.telegram_channel_url} kind="telegram" label="Chaîne Telegram officielle" description="Suivez les actualités ATHLON WORLD" testId="link-telegram-channel" />}
        </section>

        <section className="atsu-benefits" aria-label="Engagements du service client">
          <Laurel side="left" />
          <div className="atsu-benefit">
            <ShieldCheck size={25} strokeWidth={2.1} aria-hidden="true" />
            <span>Privé</span><strong>1 à 1</strong>
          </div>
          <span className="atsu-benefit-divider" aria-hidden="true" />
          <div className="atsu-benefit">
            <Zap size={26} strokeWidth={2.5} aria-hidden="true" />
            <span>Rapide</span><strong>&lt;1 min</strong>
          </div>
          <span className="atsu-benefit-divider" aria-hidden="true" />
          <div className="atsu-benefit">
            <Headset size={26} strokeWidth={2.1} aria-hidden="true" />
            <span>Prioritaire</span><strong>24/7</strong>
          </div>
          <Laurel side="right" />
        </section>
        {site?.support_hours && <p className="atsu-hours" data-testid="text-hours"><span>Disponibilité réelle</span>{site.support_hours}</p>}

        <img className="atsu-profile" src={profileImage} alt="Portrait de profil d’une athlète" data-testid="img-support-profile" />

        <section className="atsu-advice" aria-labelledby="atsu-advice-title">
          <header className="atsu-advice-heading"><span><Info size={24} strokeWidth={2.2} aria-hidden="true" /></span><h2 id="atsu-advice-title">CONSEILS :</h2></header>
          <ol className="atsu-advice-list">
            <li><span className="atsu-advice-number">1</span><p>Si vous avez des questions, n’hésitez pas à contacter notre service client en ligne ; nous sommes à votre entière disposition.</p></li>
            <li><span className="atsu-advice-number">2</span><p>Veuillez conserver votre mot de passe en toute sécurité et ne jamais le divulguer. Le personnel officiel ne vous le demandera jamais.</p></li>
          </ol>
        </section>
        <footer className="atsu-finish"><TrackArt /></footer>
      </>}
    </div>
  </main>;
}
