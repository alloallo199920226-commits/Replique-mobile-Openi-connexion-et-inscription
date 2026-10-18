import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'wouter';
import { Demo, Notice, Page, photo } from '../lib/ui';
import { TgRow } from '../components/Tg';

type T = { kind: 'inv' | 'prod' | 'obj'; text: string; o?: string | number; reward?: string; cur?: string; prog?: string };
const tasks: T[] = [
  ...[[3, '800'], [10, '2,000'], [30, '4,000']].map(([n, r]): T => ({ kind: 'inv', text: `Invitez ${n} investisseurs de niveau 1 pour obtenir : FCFA ${r}`, o: n, prog: `0/${n}` })),
  ...[[4, '300'], [5, '650'], [6, '1,500'], [7, '3,500']].map(([n, r]): T => ({ kind: 'prod', text: `Achetez le produit [VIP${n} Shokz OpenRun ${n}] pour obtenir : FCFA ${r}` })),
  ...[[300000, '400'], [700000, '800'], [1500000, '2,000'], [4000000, '5,000']].map(([o, d]): T => ({ kind: 'obj', text: `Investissement de l'équipe de ${o} pour obtenir un salaire quotidien : FCFA ${d}`, o: `FCFA ${o}`, prog: '0%' })),
];
export function Tasks() {
  return (<Page title="Centre des tâches" theme="dark" back="/my">
    <div style={{ position: 'relative', height: 'clamp(150px,45vw,210px)', overflow: 'hidden' }}>
      <img src={photo('login.png')} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '75% 30%' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(#0000 40%,#000a)', display: 'grid', alignContent: 'end', justifyItems: 'center', paddingBottom: 14 }}><b style={{ fontSize: 36 }} data-testid="text-total">FCFA 0</b><span style={{ fontSize: 12, opacity: .85 }}>Récompenses totales accumulées</span></div></div>
    <Demo text="Démo visuelle : récompenses de référence illustratives, aucun progrès réel." />
    <div style={{ height: 14 }} />
    {tasks.map((t, i) => <div key={i} className="tk" data-testid={`task-${i}`}>
      <p style={{ marginBottom: 0 }}>{t.text}</p>
      {t.kind === 'prod' ? <div style={{ height: 22 }} /> : <div className="m"><div><b>{t.kind === 'inv' ? 0 : 'FCFA 0'}</b><span>Actuel</span></div><div><b>{t.o}</b><span>Objectif</span></div><div><b>{t.prog}</b><span>Progression</span></div></div>}
      <button className="en" disabled>En cours</button></div>)}
  </Page>);
}
export function HistoryPage() {
  const [tab, setTab] = useState(0);
  return (<Page title="Détail du solde" theme="grey" back="/my">
    <div role="tablist" style={{ display: 'flex', margin: '0 16px 16px', border: '1px solid #111' }}>{['Historique des revenus', 'Historique des retraits'].map((l, i) => <button key={l} role="tab" aria-selected={tab === i} onClick={() => setTab(i)} data-testid={`tab-${i}`} style={{ flex: 1, padding: '10px 4px', border: 0, background: tab === i ? '#000' : '#fff', color: tab === i ? '#fff' : '#222', fontWeight: tab === i ? 700 : 400, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}>{l}</button>)}</div>
    {tab === 0 ? <><div style={{ margin: '0 16px', background: '#fff', borderRadius: 12, padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><div><div style={{ fontSize: 17 }}>Bonus d'inscription</div><div style={{ color: '#777', marginTop: 8 }}>09/17/2026 13:33:17</div></div><b style={{ color: '#1f6fd0', fontWeight: 500 }}>+FCFA 200</b></div><p style={{ textAlign: 'center', color: '#666', margin: '22px 0' }}>Plus de données</p></> : <p style={{ textAlign: 'center', color: '#666', padding: 40 }}>Plus de données</p>}
    <Demo text="Démo visuelle : donnée fictive et illustrative." />
  </Page>);
}
export function Support() {
  const [o, setO] = useState(false);
  const M = () => <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', textAlign: 'center', margin: '18px 0' }}>{[['Privé', '1 à 1'], ['Rapide', '<1 min'], ['Prioritaire', '24/7']].map(([a, b]) => <div key={a}><div style={{ fontSize: 12 }}>{a}</div><div style={{ fontSize: 18, marginTop: 6 }}>{b}</div></div>)}</div>;
  return (<Page title="Service client">
    <div className="sec"><h2 style={{ textAlign: 'center', fontWeight: 400, fontSize: 18 }}>Votre conseiller client dédié</h2>
      <div style={{ display: 'grid', gap: 12, padding: '0 8px' }}>{['@Service Telegram', '@Groupe Telegram officiel', '@Chaîne Telegram officielle'].map((t) => <TgRow key={t} label={t} onClick={() => setO(true)} />)}</div>
      <div style={{ marginTop: 24 }}><M /></div>
      <img src={photo('woman.png')} alt="" style={{ width: '100%', aspectRatio: '1/0.95', objectFit: 'cover', objectPosition: '50% 30%', borderRadius: 14 }} />
      <p style={{ fontSize: 11, color: '#777', margin: '6px 0 14px' }}>*Le service client est disponible en ligne de 9:00 AM à 7:00 PM.</p>
      <h3 style={{ margin: '0 0 10px' }}>CONSEILS :</h3>
      <p style={{ fontSize: 16, lineHeight: 1.6, color: '#444' }}>1. Si vous avez des questions, n'hésitez pas à contacter notre service client en ligne ; nous sommes à votre entière disposition.</p>
      <p style={{ fontSize: 16, lineHeight: 1.6, color: '#444' }}>2. Veuillez conserver votre mot de passe en toute sécurité et ne jamais le divulguer à qui que ce soit. Le personnel officiel ne vous demandera jamais de communiquer votre mot de passe.</p></div>
    <Demo text="Démo visuelle : aucun contact réel." />
    {o && <Notice title="Telegram" text="Le contact Telegram n'est pas disponible dans la démonstration visuelle." onClose={() => setO(false)} />}</Page>);
}
const VIP: [string, number, string, string][] = [['VIP1', 2000, '—', '—'], ['VIP2', 7000, '—', '—'], ['VIP3', 15000, '3,150', '472,500'], ['VIP4', 30000, '6,450', '967,500'], ['VIP5', 65000, '14,300', '2,145,000'], ['VIP6', 150000, '33,750', '5,062,500'], ['VIP7', 350000, '80,500', '12,075,000'], ['VIP8', 750000, '180,000', '27,000,000'], ['VIP9', 1500000, '375,000', '56,250,000']];
const f = (n: number) => n.toLocaleString('en-US');
function VipTable() {
  return <div style={{ overflowX: 'auto' }}><table className="vt" data-testid="table-vip"><caption className="sr-only">Tableau de référence des produits</caption><thead><tr><th>Produit</th><th>Prix</th><th>Quotidien</th><th>Total</th><th>Durée</th></tr></thead><tbody>
    {VIP.map(([n, p, d, t]) => <tr key={n}><td><b>{n}</b> Shokz OpenRun {n.slice(3)}</td><td>FCFA {f(p)}</td><td>{d === '—' ? 'Non indiqué' : `FCFA ${d}`}</td><td>{t === '—' ? 'Non indiqué' : `FCFA ${t}`}</td><td>150 jours</td></tr>)}</tbody></table></div>;
}
export function Rules() {
  return (<Page title="Règlement"><div style={{ position: 'relative', background: 'linear-gradient(#0b1b3d,#13306b)', padding: '12px 0 0' }}>
    <img src={photo('product.jpg')} alt="" style={{ width: '100%', height: 120, objectFit: 'cover' }} /><div style={{ background: '#fff', padding: 8 }}><VipTable /></div></div>
    <Demo text="Contenu de référence illustratif : aucune offre réelle, aucun rendement garanti." />
    <div className="sec" style={{ fontSize: 15.5, lineHeight: 1.55, color: '#222' }}>
      <p>Shokz est une marque mondiale d'électronique grand public spécialisée dans la technologie audio à oreilles libres (open-ear).</p>
      <p>Lorsqu'un ami que vous avez invité s'inscrit et investit, vous recevez immédiatement une récompense en espèces équivalant à 30 % du montant de son investissement. Vous recevez une récompense de 2 % lorsqu'un membre de votre équipe de niveau 2 investit, et de 1 % lorsqu'un membre de votre équipe de niveau 3 investit. Dès qu'un membre de l'équipe investit, la récompense est immédiatement créditée sur le solde de votre compte et peut être retirée instantanément.</p>
      <p>Investissez 2 000 FCFA et retirez immédiatement 1 000 FCFA.<br />1. Bonus d'inscription : 1000 FCFA<br />2. Bonus de connexion quotidienne : 50 FCFA<br />3. Taux de rendement quotidien : 20 % – 25 %<br />4. Invitez d'autres personnes à investir et recevez immédiatement une récompense en espèces équivalant à 33 % du montant de leur investissement.<br />5. Les gains générés par les produits sont automatiquement crédités sur votre compte toutes les 24 heures et peuvent être retirés à tout moment.<br />6. Vous pouvez acheter plusieurs appareils pour augmenter vos revenus.<br />7. Shokz sera lancé en Côte d'Ivoire, au Sénégal, au Burkina Faso et au Togo le 17 septembre 2026.</p>
      <p style={{ fontSize: 12.5, color: '#8a4b00' }}>Rappel : tout ce texte est une reprise de référence à titre illustratif. Il ne constitue ni une offre, ni une promesse de rendement.</p></div></Page>);
}
function Underlined({ label, children }: { label: string; children: ReactNode }) { return <div style={{ margin: '28px 0' }}><div style={{ fontSize: 19, marginBottom: 6 }}>* {label}</div>{children}</div>; }
function SlateForm({ title, banner, fields, notice, label = 'Confirmer', back = '/my' }: { title: string; banner?: boolean; fields: { l: string; ph: string; type?: string; opts?: string[] }[]; notice: string; label?: string; back?: string }) {
  const [k, setK] = useState(0); const [m, setM] = useState(false);
  const submit = (e: FormEvent) => { e.preventDefault(); setK((x) => x + 1); setM(true); };
  return (<Page title={title} theme="slatebg" back={back}>
    {banner && <img src={photo('trail.jpg')} alt="" style={{ width: '100%', height: 'clamp(130px,42vw,190px)', objectFit: 'cover', objectPosition: '55% 50%' }} />}
    <form key={k} onSubmit={submit} style={{ padding: '10px 32px' }}>
      {fields.map((x, i) => <Underlined key={x.l} label={x.l}><label htmlFor={`f${i}`} className="sr-only">{x.l}</label>{x.opts ? <select id={`f${i}`} className="under" defaultValue=""><option value="" disabled>{x.ph}</option>{x.opts.map((o) => <option key={o}>{o}</option>)}</select> : <input id={`f${i}`} className="under" type={x.type || 'text'} placeholder={x.ph} autoComplete="off" />}</Underlined>)}
      <button type="submit" className="btn full" style={{ background: '#fff', color: '#2c4a73', fontSize: 22, minHeight: 48, marginTop: 24 }} data-testid="button-confirm">{label}</button>
    </form>
    {m && <p role="status" className="demo" data-testid="status-sim">{notice}</p>}
    <Demo text="Démo visuelle : saisissez uniquement des données fictives, rien n'est collecté ni conservé." />
  </Page>);
}
export const Bank = () => <SlateForm title="Lier une carte bancaire" banner notice="Simulation : aucune carte ni aucun compte n'a été lié ; les champs ont été vidés." fields={[{ l: 'Sélectionner la banque', ph: 'Veuillez sélectionner', opts: ['Banque exemple A (fictive)', 'Banque exemple B (fictive)'] }, { l: 'Nom du titulaire', ph: 'Veuillez saisir le nom du titulaire' }, { l: 'Compte bancaire', ph: 'Veuillez saisir le numéro de compte' }]} />;
export const Password = () => <SlateForm title="Modifier le mot de passe" notice="Simulation : aucun mot de passe modifié ni enregistré ; les champs ont été vidés." fields={[{ l: 'Ancien mot de passe', ph: 'Saisir (fictif)', type: 'password' }, { l: 'Nouveau mot de passe', ph: 'Saisir (fictif)', type: 'password' }]} />;
export const Withdraw = () => <SlateForm title="Retrait" back="/home" notice="Simulation : aucun retrait effectué. Solde illustratif : FCFA 200." fields={[{ l: 'Montant', ph: 'Montant fictif (solde illustratif FCFA 200)' }]} />;
export function Gift() {
  const [o, setO] = useState(false); const [m, setM] = useState(false); const [k, setK] = useState(0);
  return (<Page title="Échanger un cadeau" theme="grey2">
    <div style={{ height: 'clamp(140px,42vw,190px)', background: 'radial-gradient(ellipse at 20% 0%,#a9c4f5 0,#1f3f8a 28%,#0a1330 70%),#0a1330', position: 'relative', overflow: 'hidden' }}><div style={{ position: 'absolute', left: '-10%', right: '-10%', bottom: -30, height: 90, borderRadius: '50%', borderTop: '2px solid #6f8fd8', boxShadow: '0 -12px 30px #4a6fc455' }} /></div>
    <form key={k} onSubmit={(e) => { e.preventDefault(); setK((x) => x + 1); setM(true); }} style={{ margin: 16 }}>
      <div style={{ background: '#fff', borderRadius: 14, padding: 18 }}>
        <p style={{ color: '#555', fontSize: 15.5 }}>Vous pouvez obtenir le code cadeau dans le groupe Telegram</p>
        <TgRow label="Groupe Telegram officiel" onClick={() => setO(true)} bg="#fff" />
        <hr style={{ border: 0, borderTop: '1px solid #ddd', margin: '4px 0 22px' }} />
        <label htmlFor="gc" style={{ fontSize: 19 }}>* Code cadeau</label>
        <input id="gc" autoComplete="off" placeholder="Saisir le code cadeau" style={{ display: 'block', width: '100%', border: 0, borderBottom: '1px solid #666', padding: '10px 0', margin: '10px 0 24px', fontSize: 14, outline: 'none' }} />
      </div>
      <div style={{ padding: '16px 40px 0' }}><button className="btn full" style={{ fontSize: 20, minHeight: 46 }} data-testid="button-confirm">Confirmer</button></div>
    </form>
    {m && <p role="status" className="demo" data-testid="status-sim">Simulation : aucun cadeau n'a été échangé et aucun code n'a été conservé.</p>}
    <Demo />
    {o && <Notice title="Telegram" text="Le groupe Telegram officiel n'est pas disponible dans la démonstration visuelle." onClose={() => setO(false)} />}</Page>);
}
export function About() {
  return (<Page title="À propos de nous"><Demo /><div className="sec"><img src={photo('woman.png')} alt="" style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', objectPosition: '50% 30%', borderRadius: 14 }} /><p style={{ marginTop: 12 }}>Shokz est une marque mondiale d'électronique grand public spécialisée dans la technologie audio à oreilles libres (open-ear). Cette application est une démonstration visuelle ; autres informations officielles : indisponibles dans la démo.</p></div></Page>);
}
export function Download() {
  return (<Page title="Télécharger l'app"><Demo /><div className="sec card"><p>Aucun lien de téléchargement n'est disponible dans la démonstration visuelle.</p><Link href="/home" className="btn full">Retour à l'accueil</Link></div></Page>);
}
export function Products() {
  const [s, setS] = useState<string | null>(null);
  return (<Page title="Produit" nav back="/home"><Demo text="Démo visuelle : tableau de référence illustratif, aucun achat possible, aucune offre réelle." />
    <div className="sec" style={{ display: 'grid', gap: 10 }}>{VIP.map(([n, p, d, t]) => <div key={n} className="card" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
      <img src={photo('product.jpg')} alt="" style={{ width: 76, height: 76, objectFit: 'cover', borderRadius: 10 }} />
      <div style={{ flex: 1, fontSize: 13 }}><b style={{ fontSize: 15 }}>Shokz OpenRun {n.slice(3)}</b><div>FCFA {f(p)} (réf.)</div><div style={{ color: '#6b7280' }}>{d === '—' ? 'Détails non indiqués' : `Quotidien ${d} · Total ${t}`} · 150 jours</div></div>
      <button className="btn" style={{ minHeight: 36, padding: '0 14px', fontSize: 14 }} onClick={() => setS(n)} data-testid={`button-detail-${n}`}>Détails</button></div>)}</div>
    <div className="sec"><VipTable /></div>
    {s && <Notice title={`Aperçu ${s}`} text="Aperçu de démonstration : aucun achat n'est possible et aucun rendement n'est garanti." onClose={() => setS(null)} />}</Page>);
}
