import type { ReactNode } from 'react';
import { Link } from 'wouter';
import { ArrowLeft, Bell } from 'lucide-react';
import { photo, useTitle } from '../lib/ui';
import './secondary.css';

export function SecondaryHeader({ title, back = '/my', profile = false, brandTestId, notificationTestId, profileTestId }: { title: string; back?: string; profile?: boolean; brandTestId?: string; notificationTestId?: string; profileTestId?: string }) {
  return <header className="athsec-header" aria-label={title}>
    <Link href={back} className="athsec-round" aria-label="Retour" data-testid="link-back"><ArrowLeft size={21} /></Link>
    <Link href="/home" className="athsec-brand" aria-label="ATHLON WORLD — Accueil" data-testid={brandTestId}>
      <img src={photo('athlon-home-logo.png')} alt="ATHLON WORLD — Entreprise qui organise des courses" />
    </Link>
    <span className="athsec-header-actions">
      <Link href="/notifications" className="athsec-round athsec-bell" aria-label="Notifications" data-testid={notificationTestId || 'button-bell'}><Bell size={20} /><i aria-hidden="true" /></Link>
      {profile && <Link href="/my" className="athsec-round" aria-label="Mon profil" data-testid={profileTestId}><span className="athsec-profile-mark">M</span></Link>}
    </span>
  </header>;
}

export function SecondaryHero({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <section className="athsec-hero">
    <img src={photo('athlon-products-hero.webp')} alt="" />
    <span className="athsec-hero-shade" aria-hidden="true" />
    <div className="athsec-hero-copy"><span>{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>
    <div className="athsec-stripe" aria-hidden="true" />
  </section>;
}

export function AthlonSecondary({ title, back = '/my', children, className = '' }: { title: string; back?: string; children: ReactNode; className?: string }) {
  useTitle(title);
  return <main className={`athsec-page ${className}`}>
    <div className="athsec-shell">
      <SecondaryHeader title={title} back={back} />
      {children}
    </div>
  </main>;
}
