import { Link } from 'wouter';
import { useConfig } from '../lib/session';
import { AthlonSecondary, SecondaryHero } from './AthlonSecondary';
import './about.css';

const lines = (t?: string) => (t || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);
const SECTIONS = [
  { n: '01', label: 'Votre espace personnel', title: 'Un compte, toutes vos informations.', text: 'ATHLON WORLD réunit votre profil et les principaux repères de votre compte dans un espace personnel. Consultez vos informations et les mouvements associés depuis les pages dédiées.' },
  { n: '02', label: 'Produits', title: 'Des détails accessibles avant de choisir.', text: 'La rubrique produits présente le catalogue disponible et les informations associées à chaque offre. Les produits déjà détenus restent consultables dans votre espace, avec leurs détails et leur statut.' },
  { n: '03', label: 'Équipe', title: 'Gardez le fil de votre équipe.', text: 'Retrouvez les membres associés à votre équipe et les niveaux disponibles dans la rubrique dédiée. Les règles applicables sont précisées dans le règlement de la plateforme.' },
  { n: '04', label: 'Course à pied', title: 'Une identité tournée vers le running.', text: 'La course à pied donne son énergie à l’univers ATHLON WORLD : des images de terrain, des profils en mouvement et une présentation sportive au fil de votre parcours dans l’application.' },
];

export function About() {
  const t = lines(useConfig().data?.site?.about_text);
  return <AthlonSecondary title="À propos de nous">
    <SecondaryHero eyebrow="ATHLON WORLD" title="Avancer, à votre rythme." description="Un espace dédié à votre compte, vos produits, votre équipe et l’univers de la course à pied." />
    <div className="athsec-content" data-testid="text-about">
      {t.length > 0 ? <section className="athsec-panel athsec-copy oea-custom">{t.map((l, i) => <p key={i}>{l}</p>)}</section>
        : SECTIONS.map((s) => <section key={s.n} className="athsec-panel oea-sec">
          <p className="athsec-kicker">{s.n} / {s.label}</p><h2 className="athsec-heading">{s.title}</h2><p className="athsec-copy">{s.text}</p>
        </section>)}
      <nav className="oea-links" aria-label="Pour aller plus loin">
        <Link href="/products" data-testid="link-about-products">Voir les produits</Link>
        <Link href="/support" data-testid="link-about-support">Service client</Link>
        <Link href="/rules" data-testid="link-about-rules">Règlement</Link>
      </nav>
    </div>
  </AthlonSecondary>;
}
