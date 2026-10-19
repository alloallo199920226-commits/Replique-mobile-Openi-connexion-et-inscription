import { useEffect, useMemo, useState } from 'react';
import './home.css';
import { Send } from 'lucide-react';
import { useGetAnnouncements, useGetProducts, getGetProductsQueryKey } from '@workspace/api-client-react';
import { Link, useLocation } from 'wouter';
import { Wallet, Banknote, Headset, CalendarCheck, Search, ArrowRight, Leaf, Ear, ShieldCheck, BatteryCharging, House, LayoutGrid, Users, User, X } from 'lucide-react';
import { Modal, photo, useTitle } from '../lib/ui';
import { errMsg, str } from '../lib/api';
import { useConfig } from '../lib/session';
import { defaultRules } from './More';

const https = (u?: string) => (u && /^https:\/\//.test(u) ? u : '');
function NotifyModal({ onClose }: { onClose: () => void }) {
  const q = useGetAnnouncements();
  const cfg = useConfig().data;
  const tg = https(cfg?.site?.telegram_channel_url);
  const list = (q.data || []).filter((x) => x.data.title || x.data.body);
  const rules = defaultRules(cfg?.bonus ?? 2300, cfg?.rates ?? [40, 2, 1]);
  return (
    <Modal onClose={onClose} label="Notifications">
      <div className="notify-top" aria-hidden><span>NOTIFY</span></div>
      <div className="notify-medal" aria-hidden><b>SHOKZ</b></div>
      <div className="body" tabIndex={0} aria-label="Annonces" style={{ paddingTop: 34 }} data-testid="notify-body">
        {q.isError && <p className="err" role="alert" style={{ margin: 0 }}>Annonces indisponibles : {errMsg(q.error)}</p>}
        {list.map((x) => <div key={x.id} style={{ marginBottom: 14 }} data-testid={`announcement-${x.id}`}><b>{str(x.data.title)}</b>{str(x.data.body).split(/\n+/).map((l, i) => <p key={i} style={{ margin: '4px 0 0' }}>{l}</p>)}</div>)}
        <p style={{ margin: '0 0 10px' }} data-testid="text-rules-intro">Rechargez, achetez un produit puis retirez vos gains (minimum 2 200 FCFA, frais de 22 %).</p>
        {rules.map((l, i) => <p key={i} style={{ margin: '0 0 10px' }}>{l}</p>)}
      </div>
      {tg && <a href={tg} target="_blank" rel="noopener noreferrer" className="notify-tg" data-testid="link-notify-telegram"><Send size={22} /><span>Cliquez pour rejoindre le canal Telegram officiel &gt;</span></a>}
      <div style={{ padding: '8px 16px 16px', display: 'grid', placeItems: 'center' }}><button className="btn" style={{ minWidth: 160 }} onClick={onClose} autoFocus data-testid="button-ok">OK</button></div>
    </Modal>
  );
}
function HomeNav() {
  const [loc] = useLocation();
  const items = [['/home', 'Accueil', House], ['/products', 'Produit', LayoutGrid], ['/team', 'Équipe', Users], ['/my', 'Moi', User]] as const;
  return (
    <nav className="ss-nav" aria-label="Navigation principale">
      {items.map(([h, l, I]) => { const on = h === '/home' ? (loc === '/' || loc === '/home') : loc.startsWith(h);
        return <Link key={h} href={h} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} data-testid={`nav-${l}`}><I size={24} strokeWidth={1.6} /><span>{l}</span></Link>; })}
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
  const [, navigate] = useLocation();
  const [open, setOpen] = useState(notif);
  useEffect(() => { if (notif) setOpen(true); }, [notif]);
  const close = () => { setOpen(false); if (notif) navigate('/home'); };
  const feats = [[Leaf, 'Légers', 'et confortables'], [Ear, 'Ouverture', "sur l'environnement"], [ShieldCheck, 'Maintien sûr', 'et stable'], [BatteryCharging, 'Autonomie', 'longue durée']] as const;
  return (
    <div className="page ss-home">
      {open && <NotifyModal onClose={close} />}
      <header className="ss-top">
        <Link href="/home" className="ss-brand" data-testid="link-brand">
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
      <HomeNav />
    </div>
  );
}
