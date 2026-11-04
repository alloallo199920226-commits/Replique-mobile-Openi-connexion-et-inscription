import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'wouter';
import { ArrowLeft, ArrowRight, Award, Bell, CalendarDays, Search, X } from 'lucide-react';
import type { Resource } from '@workspace/api-client-react';
import { BottomNav, ErrorBox, Loading, photo, useTitle } from '../lib/ui';
import { fcfa, str } from '../lib/api';
import { athlonProductImage } from '../lib/athlonProductImage';
import './AthlonProducts.css';

type Props = {
  products: Resource[];
  loading: boolean;
  error: string;
  retry: () => void;
  onSelect: (product: Resource) => void;
  children: ReactNode;
};

const number = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const vipNumber = (name: string) => {
  const match = name.match(/\bVIP\s*([1-9]\d*)\b/i);
  return match ? Number(match[1]) : null;
};

function AthlonProducts({ products, loading, error, retry, onSelect, children }: Props) {
  useTitle('Produits');
  const [slide, setSlide] = useState(0);
  const [focused, setFocused] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [term, setTerm] = useState('');
  const [heroFailed, setHeroFailed] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (focused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setSlide((current) => (current + 1) % 3), 6500);
    return () => window.clearInterval(timer);
  }, [focused]);

  const visibleProducts = useMemo(() => {
    const query = term.trim().toLocaleLowerCase('fr');
    return query ? products.filter((product) => str(product.data.name).toLocaleLowerCase('fr').includes(query)) : products;
  }, [products, term]);
  const heroSources = [
    photo('athlon-products-hero.webp'),
    photo('athlon-products-vip2.webp'),
    photo('athlon-products-vip5.webp'),
  ];

  return (
    <main className="aw-products" onFocusCapture={() => setFocused(true)} onBlurCapture={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
    }}>
      <header className="aw-products-header">
        <Link href="/home" className="aw-products-icon" aria-label="Retour à l’accueil" data-testid="link-back">
          <ArrowLeft size={21} />
        </Link>
        <Link href="/home" className="aw-products-brand" aria-label="ATHLON WORLD, accueil">
          <img src={photo('athlon-products-logo.png')} alt="ATHLON WORLD — Entreprise qui organise les marathons" />
          <span className="sr-only">Les marathons</span>
        </Link>
        <div className="aw-products-actions">
          <div className="aw-products-search">
            {searchOpen && <label className="aw-search-field aw-products-search-field">
              <Search size={17} aria-hidden="true" />
              <input autoFocus aria-label="Rechercher un produit" value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Rechercher un produit" autoComplete="off" data-testid="input-product-search" />
              <button type="button" onClick={() => { setTerm(''); setSearchOpen(false); }} aria-label="Fermer la recherche"><X size={17} /></button>
            </label>}
            <button className="aw-products-icon" type="button" onClick={() => setSearchOpen((open) => !open)} aria-label={searchOpen ? 'Fermer la recherche' : 'Rechercher un produit'} aria-expanded={searchOpen} data-testid="button-product-search">
              {searchOpen ? <X size={20} /> : <Search size={20} />}
            </button>
          </div>
          <Link href="/notifications" className="aw-products-icon aw-bell-link" aria-label="Notifications" data-testid="link-notifications">
            <Bell size={21} /><span className="aw-bell-dot" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <section className="aw-products-hero" aria-label="Marathons internationaux">
        {!heroFailed && <img key={heroSources[slide]} className="aw-products-hero-image" src={heroSources[slide]} alt="Scène de marathon international" onError={() => setHeroFailed(true)} />}
        <div className="aw-products-hero-shade" />
        <svg className="aw-products-hero-mark" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 100C145 32 266 10 400 0V27C259 31 140 56 0 100Z" />
          <path d="M45 100C171 51 285 31 400 27V48C267 52 153 71 45 100Z" />
        </svg>
        <div className="aw-products-hero-copy">
          <h1>Participez à nos<br /><em>Marathons</em><br />internationaux</h1>
          <p>Courses officielles, défis et événements uniques.</p>
          <a href="#mes-produits" className="aw-products-hero-cta">Voir les marathons <ArrowRight size={17} /></a>
        </div>
        <div className="aw-products-dots" role="group" aria-label="Visuels de la bannière">
          {heroSources.map((_, index) => <button key={index} type="button" onClick={() => { setSlide(index); setHeroFailed(false); }} aria-label={`Afficher le visuel ${index + 1}`} aria-pressed={slide === index} className={slide === index ? 'is-active' : ''} />)}
        </div>
      </section>

      <section className="aw-products-catalog" id="mes-produits" aria-labelledby="aw-products-title">
        <div className="aw-products-heading">
          <h2 id="aw-products-title"><span aria-hidden="true" />Mes produits</h2>
          <Link href="/products/active" className="aw-products-all" aria-label="Voir tous les produits achetés" data-testid="link-active-products">Voir tout <ArrowRight size={18} /></Link>
        </div>
        {loading && <div className="aw-products-state"><Loading label="Chargement des produits…" /></div>}
        {!loading && error && <div className="aw-products-state"><ErrorBox text={error} onRetry={retry} /></div>}
        {!loading && !error && products.length === 0 && <p className="aw-products-empty" data-testid="text-no-products">Aucun produit n’est configuré pour le moment.</p>}
        {!loading && !error && products.length > 0 && visibleProducts.length === 0 && <p className="aw-products-empty" role="status">Aucun produit ne correspond à « {term} ».</p>}
        {!loading && !error && <div className="aw-products-list">
          {visibleProducts.map((product) => {
            const name = str(product.data.name);
            const vip = vipNumber(name);
            const imagePath = athlonProductImage(product.data, photo(''));
            const imageFailed = failedImages[product.id] || !imagePath;
            return <article key={product.id} className="aw-product-card" data-testid={`product-${product.id}`}>
              <div className="aw-product-visual">
                {!imageFailed && <img
                  src={imagePath}
                  alt={`${name}, scène de course à pied`}
                  loading="lazy"
                  onError={() => setFailedImages((old) => ({ ...old, [product.id]: true }))}
                />}
                <span className="aw-product-vip">{vip ? `VIP${vip}` : name}</span>
              </div>
              <div className="aw-product-info">
                <div className="aw-product-name"><Award size={18} aria-hidden="true" /> <span>{name}</span></div>
                <strong className="aw-product-price" data-testid={`text-product-price-${product.id}`}>{fcfa(number(product.data.price))}</strong>
                {product.data.daily_income != null && <span className="aw-product-income">{fcfa(number(product.data.daily_income))} / jour</span>}
                {product.data.duration_days != null && <span className="aw-product-duration"><CalendarDays size={14} aria-hidden="true" />{str(product.data.duration_days)} jours</span>}
              </div>
              <button
                type="button"
                className="aw-product-buy"
                onClick={() => onSelect(product)}
                data-testid={`button-detail-${product.id}`}
                aria-label={`Acheter ${name}`}
              >Acheter <ArrowRight size={16} aria-hidden="true" /></button>
            </article>;
          })}
        </div>}
      </section>
      <BottomNav />
      {children}
    </main>
  );
}

export default AthlonProducts;
