import { useEffect, useMemo, useState } from 'react';
import './home.css';
import { useGetProducts, getGetProductsQueryKey } from '@workspace/api-client-react';
import { Link, useLocation } from 'wouter';
import { ArrowRight, Bell, CalendarCheck, Headset, Search, Wallet, Banknote, X, Trophy, CalendarDays, Activity, UsersRound } from 'lucide-react';
import { BottomNav, photo, useTitle } from '../lib/ui';
import { str } from '../lib/api';
import HomeNotification from '../components/HomeNotification';

const slides = [
  { image: 'athlon-home-hero.webp', position: '50% 20%' },
  { image: 'athlon-home-preparation.webp', position: '50% 20%' },
  { image: 'athlon-home-calendar.webp', position: '50% 20%' },
  { image: 'athlon-home-space.webp', position: '50% 20%' },
];

function CourseAccent() {
  return <svg className="aw-course-accent" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 100C145 28 265 10 400 0V27C259 31 140 56 0 100Z" fill="#a3ff00" />
    <path d="M45 100C171 51 285 31 400 27V48C267 52 153 71 45 100Z" fill="#58d600" />
  </svg>;
}

function SearchPanel() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [, navigate] = useLocation();
  const prods = useGetProducts({ query: { staleTime: 30_000, queryKey: getGetProductsQueryKey(), enabled: open } });
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return (prods.data || []).filter((p) => p.active && JSON.stringify(p.data).toLowerCase().includes(t)).slice(0, 5);
  }, [prods.data, q]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="aw-search-wrap">
      <button className="aw-head-icon" onClick={() => setOpen((value) => !value)} aria-label={open ? 'Fermer la recherche' : 'Rechercher'} aria-expanded={open} data-testid="button-search">
        {open ? <X size={22} /> : <Search size={22} />}
      </button>
      {open && (
        <form className="aw-search-popover" role="search" onSubmit={(event) => { event.preventDefault(); navigate('/products'); setOpen(false); }}>
          <div className="aw-search-field"><Search size={18} /><input autoFocus value={q} onChange={(event) => setQ(event.target.value)} placeholder="Rechercher un produit" aria-label="Rechercher un produit" data-testid="input-search" /><button type="button" aria-label="Fermer la recherche" onClick={() => setOpen(false)}><X size={18} /></button></div>
          {q.trim() && (
            <ul>
              {prods.isLoading && <li className="aw-result-state">Recherche…</li>}
              {prods.isError && <li className="aw-result-state">Catalogue indisponible</li>}
              {prods.isSuccess && hits.length === 0 && <li className="aw-result-state">Aucun résultat</li>}
              {hits.map((product) => <li key={product.id}><Link href="/products" onClick={() => setOpen(false)} data-testid={`link-search-${product.id}`}>{str(product.data.name) || 'Produit'}</Link></li>)}
            </ul>
          )}
        </form>
      )}
    </div>
  );
}

export default function Home({ notif = false }: { notif?: boolean }) {
  useTitle(notif ? 'Notifications' : 'Accueil');
  const [location] = useLocation();
  const [notificationOpen, setNotificationOpen] = useState(true);
  const [slide, setSlide] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  useEffect(() => { document.title = `${notif ? 'Notifications' : 'Accueil'} - ATHLON WORLD`; }, [notif]);
  useEffect(() => { setNotificationOpen(true); }, [location, notif]);
  useEffect(() => {
    if (carouselPaused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setSlide((current) => (current + 1) % slides.length), 6500);
    return () => window.clearInterval(timer);
  }, [carouselPaused]);

  const featureList = [
    [Trophy, 'Marathons', 'internationaux'],
    [CalendarDays, 'Courses', 'sportives'],
    [UsersRound, 'Communauté', 'de coureurs'],
    [Activity, 'Suivi de', 'performance'],
  ] as const;

  return (
    <div className="page athlon-home">
      {notificationOpen && <HomeNotification onClose={() => { setNotificationOpen(false); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[data-testid="button-bell"]')?.focus()); }} />}
      <header className="aw-header">
        <Link href="/home" onClick={() => setNotificationOpen(true)} className="aw-brand" aria-label="Athlon World, accueil" data-testid="link-brand">
          <img src={photo('athlon-home-logo.png')} alt="ATHLON WORLD — ENTREPRISE QUI ORGANISE DES COURSES" />
        </Link>
        <div className="aw-header-actions">
          <SearchPanel />
          <button className="aw-head-icon" onClick={() => setNotificationOpen(true)} aria-label="Notifications" data-testid="button-bell"><Bell size={22} strokeWidth={2.1} /></button>
        </div>
      </header>

      <main className="aw-content">
        <section className="aw-hero" aria-label="Marathons et courses" onMouseEnter={() => setCarouselPaused(true)} onMouseLeave={() => setCarouselPaused(false)} onFocus={() => setCarouselPaused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setCarouselPaused(false); }}>
          {slides.map((item, index) => <img key={item.image} className={`aw-hero-image ${index === slide ? 'is-active' : ''}`} src={photo(item.image)} alt={index === 0 ? 'Athlète en course, prête pour un marathon' : ''} aria-hidden={index !== 0} style={{ objectPosition: item.position }} />)}
          <div className="aw-hero-shade" />
          <CourseAccent />
          <div className="aw-hero-copy">
            <span className="aw-eyebrow"><CalendarDays size={16} /> MARATHONS &amp; COURSES</span>
            <h1>Vivez l’expérience<br />de <em>la course</em></h1>
            <p>Participez à nos marathons et courses internationales et vivez des moments sportifs uniques.</p>
            <Link href="/products" className="aw-cta aw-cta-lime" data-testid="link-buy">Découvrir les courses <ArrowRight size={18} /></Link>
          </div>
          <ul className="aw-feature-list">
            {featureList.map(([Icon, first, second]) => <li key={first}><span className="aw-feature-icon"><Icon size={20} strokeWidth={2} /></span><span>{first}<br />{second}</span></li>)}
          </ul>
          <div className="aw-carousel-dots" aria-label="Choisir une image du carrousel">
            {slides.map((item, index) => <button key={item.image} type="button" className={slide === index ? 'is-active' : ''} aria-label={`Afficher l’image ${index + 1} sur ${slides.length}`} aria-pressed={slide === index} onClick={() => setSlide(index)} data-testid={`button-carousel-${index + 1}`} />)}
          </div>
        </section>

        <nav className="aw-shortcuts" aria-label="Raccourcis du compte">
          {([
            ['/recharge', 'Dépôt', Wallet, 'recharge'],
            ['/withdraw', 'Retrait', Banknote, 'withdraw'],
            ['/attendance', 'Présence', CalendarCheck, 'attendance'],
            ['/support', 'Assistance', Headset, 'support'],
          ] as const).map(([href, label, Icon, id]) => <Link key={href} href={href} data-testid={`link-${id}`}><Icon size={34} strokeWidth={1.8} /><span>{label}</span></Link>)}
        </nav>

        <section className="aw-space">
          <img src={photo('athlon-home-space.webp')} alt="Coureur observant un paysage de montagne au lever du soleil" />
          <div className="aw-space-shade" />
          <CourseAccent />
          <div className="aw-space-copy">
            <h2>Mon espace coureur</h2>
            <span className="aw-lime-rule" />
            <p>Gérez vos inscriptions, suivez vos résultats et préparez vos prochaines courses.</p>
            <Link href="/tasks" className="aw-cta" data-testid="link-tasks">Accéder <ArrowRight size={17} /></Link>
          </div>
        </section>

        <section className="aw-card-grid" aria-label="Découvrir Athlon World">
          <article className="aw-card aw-card-preparation">
            <img src={photo('athlon-home-preparation.webp')} alt="Athlète en préparation avant une course" />
            <div className="aw-card-shade" />
            <div className="aw-card-copy">
              <h2>Préparez<br />votre course</h2>
              <p>Programmes, conseils et ressources pour performer.</p>
              <Link href="/products" className="aw-cta aw-cta-lime" data-testid="link-collection">Voir les programmes <ArrowRight size={17} /></Link>
            </div>
          </article>
          <article className="aw-card aw-card-calendar">
            <img src={photo('athlon-home-calendar.webp')} alt="Coureurs franchissant l’arrivée d’une course" />
            <div className="aw-card-shade" />
            <div className="aw-card-copy">
              <h2>Nos prochaines<br />courses</h2>
              <Link href="/products" className="aw-cta" data-testid="link-discover">Voir le calendrier <ArrowRight size={17} /></Link>
            </div>
          </article>
          <article className="aw-card aw-card-equipment">
            <img src={photo('athlon-home-equipment.webp')} alt="Équipement de course soigneusement préparé" />
            <div className="aw-card-shade" />
            <div className="aw-card-copy">
              <h2>Équipement<br />du coureur</h2>
              <p>Sélection premium pour vos courses.</p>
              <Link href="/about" className="aw-cta" data-testid="link-about">Découvrir <ArrowRight size={17} /></Link>
            </div>
          </article>
        </section>
      </main>
      <BottomNav onHome={() => setNotificationOpen(true)} />
    </div>
  );
}
