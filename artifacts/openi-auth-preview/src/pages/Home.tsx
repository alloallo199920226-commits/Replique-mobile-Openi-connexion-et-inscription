import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useGetAnnouncements } from '@workspace/api-client-react';
import { Link, useLocation } from 'wouter';
import { Wallet, Banknote, Headset, CalendarCheck } from 'lucide-react';
import { BellBtn, BottomNav, Modal, Page, Loading, ErrorBox, photo, useTitle } from '../lib/ui';
import { errMsg, fcfa, str } from '../lib/api';
import { useAccount } from '../lib/session';

let seen = false;
function NotifyModal({ onClose }: { onClose: () => void }) {
  const q = useGetAnnouncements();
  const list = (q.data || []).filter((x) => x.data.title || x.data.body);
  return (
    <Modal onClose={onClose} label="Notifications">
      <div className="top" aria-hidden>Annonces</div>
      <button className="ib" onClick={onClose} aria-label="Fermer" style={{ position: 'absolute', top: 6, right: 6, color: '#fff' }} data-testid="button-x"><X size={20} /></button>
      <div className="body" tabIndex={0} aria-label="Annonces" style={{ paddingTop: 20 }}>
        {q.isLoading && <div className="skel" style={{ height: 60 }} />}
        {q.isError && <p className="err" role="alert" style={{ margin: 0 }}>Annonces indisponibles : {errMsg(q.error)}</p>}
        {q.isSuccess && list.length === 0 && <p style={{ color: '#666', textAlign: 'center' }} data-testid="text-no-announcement">Aucune annonce pour le moment.</p>}
        {list.map((x) => <div key={x.id} style={{ marginBottom: 14 }} data-testid={`announcement-${x.id}`}><b>{str(x.data.title)}</b>{str(x.data.body).split(/\n+/).map((l, i) => <p key={i} style={{ margin: '4px 0 0' }}>{l}</p>)}</div>)}
      </div>
      <div style={{ padding: '8px 16px 16px' }}><button className="btn full" onClick={onClose} autoFocus data-testid="button-ok">OK</button></div>
    </Modal>
  );
}
export default function Home({ notif = false }: { notif?: boolean }) {
  useTitle(notif ? 'Notifications' : 'Accueil');
  const [, navigate] = useLocation();
  const acct = useAccount();
  const [open, setOpen] = useState(false);
  const ann = useGetAnnouncements();
  const has = (ann.data || []).length > 0;
  useEffect(() => { if (notif && has) setOpen(true); else if (!notif && !seen && has) { setOpen(true); seen = true; } }, [notif, has]);
  if (notif && !has) return <Page title="Notifications" back="/home">
    {ann.isLoading ? <Loading /> : ann.isError
      ? <ErrorBox text={errMsg(ann.error)} onRetry={() => ann.refetch()} />
      : <p style={{ textAlign: 'center', color: '#777', padding: '60px 16px' }} data-testid="text-no-announcement">Aucune annonce pour le moment.</p>}
  </Page>;
  return (
    <div className="page" style={{ background: '#f2f2f4' }}>
      {open && <NotifyModal onClose={() => setOpen(false)} />}
      <div style={{ position: 'relative', height: 'clamp(190px,50vw,240px)', background: '#223' }}>
        <img src={photo('sport.png')} alt="Coureur avec un casque à conduction osseuse" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 18%' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(#0000 40%,#0009)' }} />
        <div style={{ position: 'absolute', top: 6, right: 6, color: '#fff' }}><BellBtn onClick={() => has ? setOpen(true) : navigate('/notifications')} /></div>
        <div style={{ position: 'absolute', left: 14, right: 14, bottom: 14, color: '#fff', display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ flex: 1 }}><h1 style={{ margin: 0, fontSize: 'clamp(17px,4.8vw,20px)', fontWeight: 500 }}>Casques conçus pour le sport</h1>
            <p style={{ margin: 0, fontSize: 11 }}>Découvrez nos produits</p></div>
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
