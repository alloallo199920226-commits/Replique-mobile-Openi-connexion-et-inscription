import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { Wallet, Banknote, Headset, CalendarCheck } from 'lucide-react';
import { BellBtn, BottomNav, Modal, photo, useTitle } from '../lib/ui';
import { fcfa } from '../lib/api';
import { useAccount, useConfig } from '../lib/session';

let seen = false;
function NotifyModal({ onClose }: { onClose: () => void }) {
  const cfg = useConfig().data;
  return (
    <Modal onClose={onClose} label="Notification">
      <div className="top" aria-hidden>NOTIFY</div><div className="logo" aria-hidden>SHOKZ</div>
      <button className="ib" onClick={onClose} aria-label="Fermer" style={{ position: 'absolute', top: 6, right: 6, color: '#fff' }} data-testid="button-x">X</button>
      <div className="body" tabIndex={0} aria-label="Contenu de la notification">
        <p style={{ background: '#eef3ff', padding: 8, borderRadius: 8, fontSize: 12.5 }}>Information générale, non personnelle et non enregistrée. Aucune notification individuelle n'est active.</p>
        <p>Les recharges sont créditées uniquement après confirmation réelle du paiement{cfg ? ` (minimum ${cfg.min_deposit.toLocaleString('en-US')} FCFA)` : ''}.</p>
        <p>Les retraits, l'achat de produits, la présence quotidienne, les tâches et les cadeaux ne sont pas actifs pour le moment.</p>
        <p>Les commissions d'équipe ne sont versées que sur le premier dépôt approuvé d'un membre invité, sans effet rétroactif.</p>
      </div>
      <div style={{ padding: '8px 16px 16px', display: 'grid', gap: 10 }}>
        <p role="status" style={{ fontSize: 12.5, margin: 0, textAlign: 'center' }}>Aucun canal Telegram officiel n'est configuré.</p>
        <button className="btn" onClick={onClose} autoFocus data-testid="button-ok">OK</button>
      </div>
    </Modal>
  );
}
export default function Home({ notif = false }: { notif?: boolean }) {
  useTitle('Accueil');
  const acct = useAccount();
  const [open, setOpen] = useState(false);
  useEffect(() => { if (notif || !seen) { setOpen(true); seen = true; } }, [notif]);
  return (
    <div className="page" style={{ background: '#f2f2f4' }}>
      {open && <NotifyModal onClose={() => setOpen(false)} />}
      <div style={{ position: 'relative', height: 'clamp(190px,50vw,240px)', background: '#223' }}>
        <img src={photo('sport.png')} alt="Coureur avec un casque à conduction osseuse" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 18%' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(#0000 40%,#0009)' }} />
        <div style={{ position: 'absolute', top: 6, right: 6, color: '#fff' }}><BellBtn onClick={() => setOpen(true)} /></div>
        <div style={{ position: 'absolute', left: 14, right: 14, bottom: 14, color: '#fff', display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ flex: 1 }}><h1 style={{ margin: 0, fontSize: 'clamp(17px,4.8vw,20px)', fontWeight: 500 }}>Casques conçus pour le sport</h1>
            <p style={{ margin: 0, fontSize: 11 }}>Découvrez les produits configurés</p></div>
          <Link href="/products" className="btn" style={{ background: '#fffd', color: '#555', minHeight: 32, padding: '0 22px', fontSize: 13, fontWeight: 500 }} data-testid="link-buy">Produits</Link>
        </div>
      </div>
      <div style={{ margin: '12px', background: '#fff', borderRadius: 12, padding: '14px 4px 10px' }} className="grid4">
        {([['/recharge', 'Recharge', Wallet, 'recharge'], ['/withdraw', 'Retrait', Banknote, 'withdraw'], ['/support', 'Service client', Headset, 'support'], ['/attendance', 'Présence', CalendarCheck, 'attendance']] as const).map(([h, l, I, k]) => <Link key={l} href={h} className="tile" style={{ fontSize: 13 }} data-testid={`link-${k}`}><I size={38} color="#6b7280" strokeWidth={1.5} />{l}</Link>)}
      </div>
      <div style={{ margin: '12px', background: '#fff', borderRadius: 12, overflow: 'hidden' }}>
        <Link href="/tasks" className="photo" style={{ display: 'block', textDecoration: 'none', borderRadius: 0, height: 118 }} data-testid="link-tasks"><img src={photo('login.png')} alt="" style={{ objectPosition: '70% 30%' }} /><div style={{ padding: 12 }}><div style={{ fontSize: 18 }}>Centre des tâches</div><span className="btn wh" style={{ minHeight: 32, marginTop: 10, borderRadius: 18, padding: '0 34px', fontWeight: 500, fontSize: 15 }}>Voir</span></div></Link>
      </div>
      <div className="mos">
        <div className="tall"><img src={photo('sport.png')} alt="" style={{ objectPosition: '50% 20%' }} /><span><b data-testid="text-solde">{fcfa(acct.balance)}</b>Solde</span></div>
        <div><img src={photo('woman.png')} alt="" style={{ objectPosition: '50% 30%' }} /><span><b style={{ fontSize: 14 }}>{fcfa(acct.income)}</b>Cumulé</span></div>
        <div><img src={photo('product.jpg')} alt="" /><span><b style={{ fontSize: 14 }}>{fcfa(acct.withdrawn)}</b>Retiré</span></div>
      </div>
      <BottomNav />
    </div>
  );
}
