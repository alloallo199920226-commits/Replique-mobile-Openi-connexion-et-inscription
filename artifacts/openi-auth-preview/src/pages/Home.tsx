import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { Wallet, Banknote, Headset, CalendarCheck, Volume2 } from 'lucide-react';
import { BellBtn, BottomNav, Demo, Modal, photo, useTitle } from '../lib/ui';

let seen = false;
function NotifyModal({ onClose }: { onClose: () => void }) {
  const [tg, setTg] = useState(false);
  return (
    <Modal onClose={onClose} label="Notification">
      <div className="top" aria-hidden>NOTIFY</div><div className="logo" aria-hidden>SHOKZ</div>
      <button className="ib" onClick={onClose} aria-label="Fermer" style={{ position: 'absolute', top: 6, right: 6, color: '#fff' }} data-testid="button-x">✕</button>
      <div className="body" tabIndex={0} aria-label="Contenu de la notification">
        <p style={{ background: '#fff4e5', padding: 8, borderRadius: 8, fontSize: 12.5 }}>Contenu de référence illustratif : montants repris de la maquette, sans offre réelle ni rendement garanti.</p>
        <p>Investissez 2 000 FCFA et retirez immédiatement 1 000 FCFA.</p>
        <p>1. Bonus d'inscription : 1000 FCFA</p><p>2. Bonus de connexion quotidienne : 50 FCFA</p><p>3. Taux de rendement quotidien : 20 % – 25 %</p>
        <p>4. Invitez d'autres personnes à investir et recevez immédiatement une récompense en espèces équivalant à 33 % du montant de leur investissement.</p>
        <p>5. Les gains générés par les produits sont présentés à titre d'exemple uniquement.</p>
      </div>
      <div style={{ padding: '8px 16px 16px', display: 'grid', gap: 10 }}>
        {tg && <p role="status" style={{ fontSize: 12.5, margin: 0, textAlign: 'center' }}>Démo : le canal Telegram officiel n'est pas disponible dans cette démonstration visuelle.</p>}
        <button className="btn cy" onClick={() => setTg(true)} data-testid="button-telegram">Cliquez pour rejoindre le canal Telegram officiel &gt;</button>
        <button className="btn" onClick={onClose} autoFocus data-testid="button-ok">OK</button>
      </div>
    </Modal>
  );
}
export default function Home({ notif = false }: { notif?: boolean }) {
  useTitle('Accueil');
  const [open, setOpen] = useState(false);
  useEffect(() => { if (notif || !seen) { setOpen(true); seen = true; } }, [notif]);
  const sc = [['/withdraw', 'Recharge', Wallet, 'recharge'], ['/withdraw', 'Retrait', Banknote, 'retrait'], ['/support', 'Service client', Headset, 'support'], ['/attendance', 'Présence', CalendarCheck, 'attendance']] as const;
  return (
    <div className="page" style={{ background: '#f2f2f4' }}>
      {open && <NotifyModal onClose={() => setOpen(false)} />}
      <div style={{ position: 'relative', height: 'clamp(190px,50vw,240px)', background: '#223' }}>
        <img src={photo('sport.png')} alt="Coureur avec un casque à conduction osseuse" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 18%' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(#0000 40%,#0009)' }} />
        <div style={{ position: 'absolute', top: 6, right: 6, color: '#fff' }}><BellBtn onClick={() => setOpen(true)} /></div>
        <div style={{ position: 'absolute', left: 14, right: 14, bottom: 14, color: '#fff', display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ flex: 1 }}><h1 style={{ margin: 0, fontSize: 'clamp(17px,4.8vw,20px)', fontWeight: 500 }}>Casques conçus pour le sport</h1>
            <p style={{ margin: 0, fontSize: 11 }}>Achetez pour obtenir des rendements élevés <i>(texte illustratif, sans garantie)</i></p></div>
          <Link href="/products" className="btn" style={{ background: '#fffd', color: '#555', minHeight: 32, padding: '0 22px', fontSize: 13, fontWeight: 500 }} data-testid="link-buy">Acheter</Link>
        </div>
      </div>
      <div style={{ margin: '12px', background: '#fff', borderRadius: 12, padding: '14px 4px 10px' }} className="grid4">
        {([['/recharge', 'Recharge', Wallet, 'recharge'], ['/withdraw', 'Retrait', Banknote, 'withdraw'], ['/support', 'Service client', Headset, 'support'], ['/attendance', 'Présence', CalendarCheck, 'attendance']] as const).map(([h, l, I, k]) => <Link key={l} href={h} className="tile" style={{ fontSize: 13 }} data-testid={`link-${k}`}><I size={38} color="#6b7280" strokeWidth={1.5} />{l}</Link>)}
      </div>
      <Demo />
      <div style={{ margin: '12px', background: '#fff', borderRadius: 12, overflow: 'hidden' }}>
        <Link href="/tasks" className="photo" style={{ display: 'block', textDecoration: 'none', borderRadius: 0, height: 118 }} data-testid="link-tasks"><img src={photo('login.png')} alt="" style={{ objectPosition: '70% 30%' }} /><div style={{ padding: 12 }}><div style={{ fontSize: 18 }}>Centre des tâches</div><span className="btn wh" style={{ minHeight: 32, marginTop: 10, borderRadius: 18, padding: '0 34px', fontWeight: 500, fontSize: 15 }}>Aller</span></div></Link>
        <div aria-label="Activité récente illustrative" style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '12px 14px', fontSize: 15, color: '#444', whiteSpace: 'nowrap', overflow: 'hidden' }} data-testid="text-ticker"><Volume2 size={22} style={{ flex: 'none' }} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>******6696 a rechargé 7,000 ******0072 a recha… (exemple fictif)</span></div>
      </div>
      <div className="mos">
        <div className="tall"><img src={photo('sport.png')} alt="" style={{ objectPosition: '50% 20%' }} /><span><b data-testid="text-solde">FCFA 200</b>Solde</span></div>
        <div><img src={photo('woman.png')} alt="" style={{ objectPosition: '50% 30%' }} /><span><b style={{ fontSize: 14 }}>FCFA 200</b>Cumulé</span></div>
        <div><img src={photo('product.jpg')} alt="" /><span><b style={{ fontSize: 14 }}>FCFA 0</b>Retrait</span></div>
      </div>
      <BottomNav />
    </div>
  );
}
