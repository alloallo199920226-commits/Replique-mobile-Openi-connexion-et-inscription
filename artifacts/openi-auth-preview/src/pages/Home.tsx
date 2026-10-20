import { useEffect, useMemo, useState } from 'react';
import './home.css';
import { useGetProducts, getGetProductsQueryKey } from '@workspace/api-client-react';
import { Link, useLocation } from 'wouter';
import { Wallet, Banknote, Headset, CalendarCheck, Search, ArrowRight, Leaf, Ear, ShieldCheck, BatteryCharging, House, ShoppingCart, Users, User, X } from 'lucide-react';
import { photo, useTitle } from '../lib/ui';
import { str } from '../lib/api';
import HomeNotification from '../components/HomeNotification';

function HomeNav({ onHome }: { onHome: () => void }) {
  const [loc] = useLocation();
  const items = [['/home', 'Accueil', House], ['/products', 'Produit', ShoppingCart], ['/team', 'Équipe', Users], ['/my', 'Moi', User]] as const;
  return (
    <nav className="ss-nav" aria-label="Navigation principale">
      {items.map(([h, l, I]) => { const on = h === '/home' ? (loc === '/' || loc === '/home') : loc.startsWith(h);
        return <Link key={h} href={h} onClick={h === '/home' ? onHome : undefined} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} data-testid={`nav-${l}`}><I size={24} strokeWidth={1.6} /><span>{l}</span></Link>; })}
    </nav>
  );
}
function Search_() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [, navigate] = useLocation();
  const prods = useGetProducts({ query: { staleTime: 30_000, queryKey: getGetProductsQueryKey(), enabled: open } });
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase(); if (!t) return [];
    return (prods.data || []).filter((p) => p.active && JSON.stringify(p.data).toLowerCase().includes(t)).slice(0, 5);
  }, [prods.data, q]);
  return (
    <>
      <button className="ss-ic" onClick={() => setOpen(!open)} aria-label={open ? 'Fermer la recherche' : 'Rechercher'} aria-expanded={open} data-testid="button-search">{open ? <X size={24} /> : <Search size={24} />}</button>
      {open && (
        <form className="ss-search" role="search" onSubmit={(e) => { e.preventDefault(); navigate('/products'); }}>
          <Search size={18} />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un produit" aria-label="Rechercher un produit" data-testid="input-search" />
          {q.trim() && (
            <ul>
              {prods.isLoading && <li className="m">Recherche…</li>}
              {prods.isError && <li className="m">Catalogue indisponible</li>}
              {prods.isSuccess && hits.length === 0 && <li className="m">Aucun résultat</li>}
              {hits.map((p) => <li key={p.id}><Link href="/products" data-testid={`link-search-${p.id}`}>{str(p.data.name) || 'Produit VIP'}</Link></li>)}
            </ul>
          )}
        </form>
      )}
    </>
  );
}
export default function Home({ notif = false }: { notif?: boolean }) {
  useTitle(notif ? 'Notifications' : 'Accueil');
  const [location] = useLocation();
  const [open, setOpen] = useState(true);
  useEffect(() => { setOpen(true); }, [location, notif]);
  const close = () => setOpen(false);
  const feats = [[Leaf, 'Légers', 'et confortables'], [Ear, 'Ouverture', "sur l'environnement"], [ShieldCheck, 'Maintien sûr', 'et stable'], [BatteryCharging, 'Autonomie', 'longue durée']] as const;
  return (
    <div className="page ss-home">
      {open && <HomeNotification onClose={close} />}
      <header className="ss-top">
        <Link href="/home" onClick={() => setOpen(true)} className="ss-brand" data-testid="link-brand">
          <svg width="46" height="40" viewBox="0 0 46 40" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2 21h8l4-14 6 28 5-34 5 26 3-9 3 3h8" /></svg>
          <span><b>SportSound</b><small>Bougez. Écoutez. Vivez.</small></span>
        </Link>
        <Search_ />
      </header>
      <section className="ss-hero">
        <img src={photo('ss-hero-clean.jpg')} alt="Sportive portant un écouteur clip-on" />
        <div className="ss-hero-txt">
          <span className="ss-pill">CLIP-ON OPEN-EAR EARBUDS</span>
          <h1>Restez connecté à votre environnement</h1>
          <p>Un son exceptionnel, un maintien parfait. Des écouteurs conçus pour le sport et la vie active.</p>
          <Link href="/products" className="ss-btn" data-testid="link-buy">Découvrir la collection <ArrowRight size={16} /></Link>
        </div>
        <ul className="ss-feats">{feats.map(([I, a, b]) => <li key={a}><I size={22} strokeWidth={1.5} /><span>{a}<br />{b}</span></li>)}</ul>
        <div className="ss-dots" aria-hidden><i className="on" /><i /><i /><i /></div>
      </section>
      <div className="ss-svc">
        {([['/recharge', 'Recharge', Wallet, 'recharge'], ['/withdraw', 'Retrait', Banknote, 'withdraw'], ['/support', 'Service client', Headset, 'support'], ['/attendance', 'Présence', CalendarCheck, 'attendance']] as const).map(([h, l, I, k]) => <Link key={l} href={h} data-testid={`link-${k}`}><I size={34} strokeWidth={1.4} /><span>{l}</span></Link>)}
      </div>
      <section className="ss-tasks"><img src={photo('ss-tasks.jpg')} alt="" /><div><h2>Centre des tâches</h2><Link href="/tasks" className="ss-btn" data-testid="link-tasks">Voir</Link></div></section>
      <div className="ss-grid">
        <article className="a"><img src={photo('ss-woman.jpg')} alt="" /><div><h2>Performance et liberté</h2><p>Des écouteurs clip-on conçus pour vous accompagner partout.</p><Link href="/products" className="ss-btn" data-testid="link-collection">Voir la collection <ArrowRight size={14} /></Link></div></article>
        <article className="b"><img src={photo('ss-man.jpg')} alt="" /><div><h3>Clip-On Open-Ear</h3><p>Confort | Sécurité | Performance</p><Link href="/products" className="ss-btn s" data-testid="link-discover">Découvrir</Link></div></article>
        <article className="c"><img src={photo('ss-product.jpg')} alt="" /><div><h3>Design moderne et élégant</h3><p>Une technologie avancée pour une expérience unique.</p><Link href="/about" className="ss-btn s" data-testid="link-about">En savoir plus</Link></div></article>
      </div>
      <HomeNav onHome={() => setOpen(true)} />
    </div>
  );
}
