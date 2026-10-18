import { useState } from 'react';
import { Link } from 'wouter';
import { Wallet, Banknote, ClipboardList, Info, Headset, History, ScrollText, Download, CreditCard, Lock, Gift, ChevronRight } from 'lucide-react';
import { BottomNav, Demo, Page, photo, useTitle, BASE } from '../lib/ui';

export function Team() {
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const link = `${window.location.origin}${BASE}register?code=j3glxw`;
  const copy = async (t: string, l: string) => {
    try {
      if (!navigator.clipboard) throw new Error('indisponible');
      await navigator.clipboard.writeText(t);
      setMsg({ ok: true, t: `${l} copié (démo, lien interne uniquement).` });
    } catch { setMsg({ ok: false, t: `Échec de la copie : votre navigateur a refusé l'accès au presse-papiers. Sélectionnez le texte et copiez-le manuellement.` }); }
  };
  const lv = [['Lv1', '30%', 'linear-gradient(90deg,#fbf0df,#f7e9d8)', '#c9a000'], ['Lv2', '2%', 'linear-gradient(90deg,#efeafb,#e6daf6)', '#5a6a9a'], ['Lv3', '1%', 'linear-gradient(90deg,#f2eafb,#e4d0f4)', '#9a3fc0']];
  return (
    <Page title="Équipe" nav back="/home">
      <div style={{ height: 8 }} />
      <div className="team">
        <img src={photo('trail.jpg')} alt="" style={{ objectPosition: '55% 50%' }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
          <div><b style={{ fontSize: 20 }}>FCFA 0</b><br />Récompenses totales &gt;</div><div style={{ textAlign: 'right' }}><b style={{ fontSize: 20 }}>0</b><br />Utilisateurs totaux &gt;</div></div>
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 10 }}>
            <div><b>Code d'invitation</b><div style={{ fontSize: 26, fontWeight: 800 }} data-testid="text-code">j3glxw</div></div>
            <div><b>Lien d'invitation</b><div style={{ fontSize: 10.5, wordBreak: 'break-all' }}>{link}</div></div></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <button className="btn" style={{ background: 'transparent', border: '1px solid #fff', color: '#fff' }} onClick={() => copy('j3glxw', 'Code')} data-testid="button-copy-code">COPIER</button>
            <button className="btn wh" onClick={() => copy(link, 'Lien')} data-testid="button-copy-link">COPIER</button></div>
          {msg && <p role="status" data-testid="status-copy" style={{ fontSize: 12.5, margin: '8px 0 0', color: msg.ok ? '#d6ffe4' : '#ffd0c8' }}>{msg.t}</p>}
        </div>
      </div>
      {lv.map(([n, c, bg, col]) => <div key={n} className="lv" style={{ background: bg, color: col }}><span className="b">{n}</span><div><b>{c}</b>Commission</div><div><b>0</b>Utilisateurs</div><div><b>0</b>Récompenses</div></div>)}
      <p style={{ margin: '16px', fontSize: 14, lineHeight: 1.5 }}>Lorsqu'un ami que vous avez invité s'inscrit et investit, vous recevez immédiatement une récompense en espèces équivalant à 30 % du montant de son investissement. Vous recevez une récompense de 2 % lorsqu'un membre de votre équipe de niveau 2 investit, et de 1 % lorsqu'un membre de votre équipe de niveau 3 investit. Dès qu'un membre de l'équipe investit, la récompense est immédiatement créditée sur le solde de votre compte et peut être retirée instantanément.</p>
      <Demo text="Démo visuelle : texte de référence illustratif, sans offre réelle ni gain garanti." />
    </Page>
  );
}
const grid = [['/about', 'À propos de nous', Info], ['/support', 'Service client', Headset], ['/history', 'Historique', History], ['/rules', 'Règlement', ScrollText], ['/download', "Télécharger l'app", Download], ['/bank', 'Lier une carte', CreditCard], ['/password', 'Modifier MDP', Lock], ['/gift', 'Échanger un cadeau', Gift]] as const;
export function My() {
  useTitle('Moi');
  return (
    <div className="page">
      <div style={{ padding: '24px 16px 0', background: 'linear-gradient(#e9eefb,#fff)' }}><div className="demo" style={{ margin: 0 }}>Démo visuelle : aucun compte réel, montants illustratifs.</div></div>
      <div className="sec" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
        <div><b style={{ fontSize: 24, fontWeight: 500 }}>FCFA 200</b><div style={{ color: '#555', fontSize: 15 }}>Solde du compte</div></div>
        <div><b style={{ fontSize: 24, fontWeight: 500 }}>FCFA 200</b><div style={{ color: '#555', fontSize: 15 }}>Revenus cumulés</div></div>
      </div>
      <div className="sec grid3" style={{ background: '#f6f6f8', borderRadius: 12, padding: 6, margin: '14px 16px' }}>
        {[['/recharge', 'Recharge', Wallet], ['/withdraw', 'Retrait', Banknote], ['/history', 'Historique', ClipboardList]].map(([h, l, I]: any) => <Link key={l} href={h} className="tile"><I size={36} color="#7b8494" strokeWidth={1.6} />{l}</Link>)}
      </div>
      <div className="sec"><Link href="/tasks" className="photo" style={{ display: 'block', textDecoration: 'none', height: 140 }}><img src={photo('trail.jpg')} alt="" /><div><div style={{ fontSize: 20 }}>Centre des tâches</div><p style={{ maxWidth: 230, margin: '4px 0 10px' }}>Accomplissez les tâches et gagnez des récompenses élevées</p><span className="btn wh" style={{ minHeight: 34, background: '#fff', padding: '0 34px' }}>Aller</span></div></Link></div>
      <div className="sec grid4" style={{ rowGap: 18, marginTop: 24 }}>{grid.map(([h, l, I]) => <Link key={h} href={h} className="tile" data-testid={`link-${h.slice(1)}`}><I size={28} color="#111" strokeWidth={1.5} />{l}</Link>)}</div>
      <div className="sec" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><Link href="/login" className="btn wh" style={{ flex: 1 }}>Connexion (démo)</Link><Link href="/register" className="btn wh" style={{ flex: 1 }}>Inscription (démo)</Link><Link href="/login" className="btn" style={{ flex: 1 }} data-testid="link-logout">Déconnexion (démo)</Link></div>
      <BottomNav />
    </div>
  );
}
const AMOUNTS = [2000, 7000, 15000, 30000, 65000, 150000, 350000, 750000];
const COUNTRIES = ['Togo', "Côte d'Ivoire", 'Burkina Faso', 'Senegal'];
export function Recharge() {
  const [amt, setAmt] = useState(''); const [c, setC] = useState(''); const [sim, setSim] = useState(false);
  const n = Number(amt); const ok = n >= 2000 && !!c;
  return (
    <Page title="Recharge" theme="lav" back="/home" right={<Link href="/history" className="ib" aria-label="Historique"><History size={22} /></Link>}>
      <div style={{ position: 'relative', margin: '0 12px', borderRadius: 14, padding: '16px 20px', background: 'linear-gradient(135deg,#071538,#16397c 70%,#0a1a45)', color: '#fff', overflow: 'hidden' }}>
        <img src={photo('product.jpg')} alt="" style={{ position: 'absolute', right: 0, bottom: 0, width: '45%', height: '100%', objectFit: 'cover', opacity: .55, maskImage: 'linear-gradient(90deg,transparent,#000)', WebkitMaskImage: 'linear-gradient(90deg,transparent,#000)' }} />
        <div style={{ position: 'relative' }}><div style={{ fontSize: 26, color: '#b9c9ea', lineHeight: 1.3, maxWidth: 160 }}>Montant de recharge</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 28, borderBottom: '1px solid #fff9' }}><span style={{ fontSize: 22 }}>FCFA</span>
            <label htmlFor="amt" className="sr-only">Montant</label><input id="amt" inputMode="numeric" autoComplete="off" value={amt} onChange={(e) => { setAmt(e.target.value.replace(/\D/g, '')); setSim(false); }} placeholder="Saisir le montant" style={{ flex: 1, minWidth: 0, background: 'transparent', border: 0, color: '#fff', fontSize: 16, outline: 'none', padding: '8px 0' }} data-testid="input-amount" /></div></div>
      </div>
      {amt && n < 2000 && <p className="err" role="alert">Le montant minimum est de 2 000.</p>}
      <p style={{ textAlign: 'center', fontSize: 12, color: '#888', margin: '16px 0 10px' }}>Sélection rapide du montant</p>
      <div className="grid4" style={{ background: '#fff', borderRadius: 14, padding: 12, margin: '0 12px', gap: 8 }}>{AMOUNTS.map((a) => <button key={a} className="chip" style={{ background: n === a ? '#9dbbe0' : '#eaeef6', color: n === a ? '#fff' : '#8a93a3', border: 0, fontWeight: 500, fontSize: 13 }} onClick={() => { setAmt(String(a)); setSim(false); }} data-testid={`chip-${a}`}>{a.toLocaleString('en-US')}</button>)}</div>
      <p style={{ textAlign: 'center', fontSize: 12, color: '#888', margin: '16px 0 10px' }}>Choisir le canal de recharge</p>
      <div role="radiogroup" aria-label="Pays" style={{ display: 'grid', gap: 8, background: '#fff', borderRadius: 14, padding: 12, margin: '0 12px' }}>{COUNTRIES.map((x) => { const sel = c === x; return <button key={x} role="radio" aria-checked={sel} onClick={() => { setC(x); setSim(false); }} data-testid={`country-${x}`} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 12px', borderRadius: 8, border: sel ? '1px solid #9dbbe0' : '1px solid #e3e5ea', background: sel ? '#9dbbe0' : '#fff', color: sel ? '#fff' : '#222', fontSize: 16, cursor: 'pointer', fontFamily: 'inherit' }}><CreditCard size={18} color={sel ? '#fff' : '#3aa57a'} /><span style={{ flex: 1, textAlign: 'left' }}>{x}</span>{sel && <span>✓</span>}</button>; })}</div>
      <div style={{ padding: '18px 40px 0' }}><button className="btn full" disabled={!ok} style={{ background: ok ? '#0b1b3d' : '#e5e5ea', color: '#fff', opacity: 1, fontSize: 20, minHeight: 50 }} onClick={() => setSim(true)} data-testid="button-confirm">Confirmer</button></div>
      {sim && <p role="status" className="demo" style={{ margin: '10px 16px 0' }}>Simulation uniquement : aucune recharge ni aucun paiement n'a été effectué.</p>}
      <p style={{ textAlign: 'center', margin: '16px 20px 8px', fontSize: 16, lineHeight: 1.4 }}>Si la recharge n'est pas créditée depuis longtemps, veuillez <Link href="/support" style={{ textDecoration: 'underline' }} data-testid="link-support">cliquer ici</Link></p>
      <div style={{ padding: '0 20px', fontSize: 13.5, lineHeight: 1.5, color: '#333' }}>
        <p>1. Le montant minimum de rechargement est de 2 000 FCFA ; les montants inférieurs à ce seuil ne seront pas crédités sur votre compte.</p>
        <p>2. Le montant de la commande doit correspondre au montant réel du paiement.</p>
        <p>3. Pour chaque rechargement, veuillez vous assurer d'utiliser les coordonnées bancaires les plus récentes ; n'utilisez pas d'informations obsolètes.</p>
        <p>4. Veuillez patienter 10 à 20 minutes après l'exécution du transfert. Si les fonds n'ont pas été crédités au bout de 20 minutes, veuillez soumettre les détails de votre paiement sur la page de rechargement ou contacter le service client officiel pour obtenir de l'aide.</p>
      </div>
      <Demo text="Démo visuelle : texte de référence, aucune recharge réelle." />
    </Page>
  );
}
export function Attendance() {
  const [done, setDone] = useState(false);
  return (
    <Page title="Présence" theme="black" back="/home">
      <div style={{ height: 'clamp(170px,56vw,250px)', position: 'relative' }}><img src={photo('cycling.jpg')} alt="Cycliste au crépuscule" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>
      <div style={{ textAlign: 'center', padding: '42px 16px 0' }}><b style={{ fontSize: 26, fontWeight: 600 }}>FCFA 50</b><div style={{ fontSize: 12, marginTop: 6 }}>Bonus quotidien</div></div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1px 1fr', alignItems: 'center', textAlign: 'center', margin: '26px 16px 0' }}>
        <div><b style={{ fontSize: 24, fontWeight: 600 }} data-testid="text-cum">FCFA {done ? 50 : 0}</b><div style={{ fontSize: 12, marginTop: 6 }}>Bonus cumulé</div></div>
        <span style={{ background: '#fff6', height: 40 }} />
        <div><b style={{ fontSize: 24, fontWeight: 600 }} data-testid="text-days">{done ? 1 : 0}</b><div style={{ fontSize: 12, marginTop: 6 }}>Jours de présence</div></div>
      </div>
      <div style={{ padding: '40px 40px 0' }}><button className="btn full" disabled={done} onClick={() => setDone(true)} style={{ background: '#fba84f', color: '#111', fontSize: 22, minHeight: 52, fontWeight: 500 }} data-testid="button-pointer">Pointer</button>
        {done && <p role="status" style={{ fontSize: 12.5, marginTop: 8, color: '#ffd9a8', textAlign: 'center' }}>Simulation locale : 50 / 1 jour, remis à zéro au rechargement.</p>}</div>
      <ol style={{ listStyle: 'none', padding: '0 16px', margin: '32px 0 0', fontSize: 14, lineHeight: 1.6 }}><li>1. Récompense de connexion quotidienne : 50 FCFA.</li><li>2. Connectez-vous une fois par jour.</li><li>3. Connectez-vous à nouveau après minuit (24h00) chaque jour.</li></ol>
      <Demo text="Démo visuelle : bonus illustratif, aucun crédit réel." />
      <span hidden><ChevronRight /></span>
    </Page>
  );
}
