import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'wouter';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCreateWallet, useDeleteWallet, useGetProducts, useGetWallets, getGetWalletsQueryKey, type Activity } from '@workspace/api-client-react';
import { ErrorBox, Loading, Notice, Page, photo } from '../lib/ui';
import { apiGet, dt, errMsg, fcfa, str } from '../lib/api';
import { useAccount, useConfig, useSession } from '../lib/session';

const Unav = ({ text }: { text: string }) => <p role="status" className="demo" data-testid="status-unavailable">{text}</p>;
export function Tasks() {
  return (<Page title="Centre des tâches" theme="dark" back="/my">
    <div style={{ position: 'relative', height: 'clamp(150px,45vw,210px)', overflow: 'hidden' }}>
      <img src={photo('login.png')} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '75% 30%' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(#0000 40%,#000a)', display: 'grid', alignContent: 'end', justifyItems: 'center', paddingBottom: 14 }}><b style={{ fontSize: 30 }} data-testid="text-total">Indisponible</b><span style={{ fontSize: 12, opacity: .85 }}>Récompenses de tâches</span></div></div>
    <Unav text="Les tâches ne sont pas actives pour le moment : aucune récompense ni progression n'est enregistrée." />
  </Page>);
}
function ActivityList({ kind }: { kind?: string }) {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ['/api/activity', kind || 'all', page], queryFn: () => apiGet<Activity>(`/activity?page=${page}${kind ? `&kind=${kind}` : ''}`), placeholderData: (p) => p });
  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorBox text={`Historique indisponible : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />;
  const d = q.data as Activity; const pages = Math.max(1, Math.ceil(d.total / 30));
  return (<>
    {d.items.length === 0 && <p style={{ textAlign: 'center', color: '#666', padding: 40 }} data-testid="text-empty">Aucune opération</p>}
    {d.items.map((e) => <div key={e.id} data-testid={`entry-${e.id}`} style={{ margin: '0 16px 10px', background: '#fff', borderRadius: 12, padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><div><div style={{ fontSize: 17 }}>{e.label}</div><div style={{ color: '#777', marginTop: 8 }}>{dt(e.created_at)}</div></div><b style={{ color: e.amount < 0 ? '#c0392b' : '#1f6fd0', fontWeight: 500 }}>{e.amount < 0 ? '-' : '+'}{fcfa(Math.abs(e.amount))}</b></div>)}
    {pages > 1 && <div style={{ display: 'flex', justifyContent: 'center', gap: 12, alignItems: 'center', margin: '14px 0' }}><button className="btn wh" disabled={page <= 1} onClick={() => setPage(page - 1)} data-testid="button-prev">Précédent</button><span>{page} / {pages}</span><button className="btn wh" disabled={page >= pages} onClick={() => setPage(page + 1)} data-testid="button-next">Suivant</button></div>}
  </>);
}
export function HistoryPage() {
  const [tab, setTab] = useState(0);
  return (<Page title="Détail du solde" theme="grey" back="/my">
    <div role="tablist" style={{ display: 'flex', margin: '0 16px 16px', border: '1px solid #111' }}>{['Historique du solde', 'Historique des retraits'].map((l, i) => <button key={l} role="tab" aria-selected={tab === i} onClick={() => setTab(i)} data-testid={`tab-${i}`} style={{ flex: 1, padding: '10px 4px', border: 0, background: tab === i ? '#000' : '#fff', color: tab === i ? '#fff' : '#222', fontWeight: tab === i ? 700 : 400, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}>{l}</button>)}</div>
    <ActivityList key={tab} kind={tab === 1 ? 'withdrawal' : undefined} />
  </Page>);
}
export function Support() {
  const [o, setO] = useState(false);
  return (<Page title="Service client">
    <div className="sec"><h2 style={{ textAlign: 'center', fontWeight: 400 }}>Service client</h2>
      <img src={photo('woman.png')} alt="" style={{ width: '100%', aspectRatio: '1/0.95', objectFit: 'cover', objectPosition: '50% 30%', borderRadius: 14 }} />
      <Unav text="Aucun contact en direct n'est configuré pour le moment." />
      <button className="btn full" onClick={() => setO(true)} data-testid="button-telegram">Telegram</button>
      <h3 style={{ margin: '14px 0 10px' }}>CONSEILS :</h3>
      <p style={{ fontSize: 16, lineHeight: 1.6, color: '#444' }}>1. Conservez votre mot de passe en lieu sûr et ne le divulguez à personne. Le personnel officiel ne vous le demandera jamais.</p>
      <p style={{ fontSize: 16, lineHeight: 1.6, color: '#444' }}>2. Ne communiquez jamais votre code PIN de paiement mobile.</p></div>
    {o && <Notice title="Telegram" text="Aucun canal Telegram officiel n'est configuré." onClose={() => setO(false)} />}</Page>);
}
export function Rules() {
  const cfg = useConfig().data;
  const r = cfg?.rates;
  return (<Page title="Règlement"><div style={{ position: 'relative', background: 'linear-gradient(#0b1b3d,#13306b)' }}>
    <img src={photo('product.jpg')} alt="" style={{ width: '100%', height: 120, objectFit: 'cover' }} /></div>
    <div className="sec" style={{ fontSize: 15.5, lineHeight: 1.55, color: '#222' }} data-testid="text-rules">
      <p>1. Aucun revenu automatique n'est attaché aux produits VIP. Un VIP gratuit attribué par l'administration n'a aucun effet financier.</p>
      <p>2. Les commissions d'équipe{r ? ` (${r[0]} %, ${r[1]} % et ${r[2]} % sur les niveaux 1, 2 et 3)` : ''} ne sont versées que sur le premier dépôt approuvé d'un membre invité.</p>
      <p>3. Aucune rétroactivité : les dépôts antérieurs à l'invitation ou déjà approuvés ne génèrent pas de commission.</p>
      <p>4. Les recharges{cfg ? ` (minimum ${cfg.min_deposit.toLocaleString('en-US')} FCFA)` : ''} ne sont créditées qu'après confirmation réelle du paiement.</p>
      <p>5. Les retraits ne sont pas actifs pour le moment.</p></div></Page>);
}
function Underlined({ label, children }: { label: string; children: ReactNode }) { return <div style={{ margin: '28px 0' }}><div style={{ fontSize: 19, marginBottom: 6 }}>* {label}</div>{children}</div>; }
function Disabled({ title, banner, fields, text, back = '/my' }: { title: string; banner?: boolean; fields: { l: string; ph: string; type?: string }[]; text: string; back?: string }) {
  return (<Page title={title} theme="slatebg" back={back}>
    {banner && <img src={photo('trail.jpg')} alt="" style={{ width: '100%', height: 'clamp(130px,42vw,190px)', objectFit: 'cover', objectPosition: '55% 50%' }} />}
    <form onSubmit={(e) => e.preventDefault()} style={{ padding: '10px 32px' }}>
      {fields.map((x, i) => <Underlined key={x.l} label={x.l}><label htmlFor={`f${i}`} className="sr-only">{x.l}</label><input id={`f${i}`} className="under" type={x.type || 'text'} placeholder={x.ph} disabled /></Underlined>)}
      <button type="submit" disabled className="btn full" style={{ background: '#fff', color: '#2c4a73', fontSize: 22, minHeight: 48, marginTop: 24 }} data-testid="button-confirm">Indisponible</button>
    </form>
    <Unav text={text} />
  </Page>);
}
export const Password = () => <Disabled title="Modifier le mot de passe" text="La modification du mot de passe n'est pas active, et aucune récupération de mot de passe n'est disponible." fields={[{ l: 'Ancien mot de passe', ph: 'Indisponible', type: 'password' }, { l: 'Nouveau mot de passe', ph: 'Indisponible', type: 'password' }]} />;
export function Withdraw() {
  const a = useAccount();
  return <Disabled title="Retrait" back="/home" text={`Les retraits ne sont pas disponibles : aucun paiement sortant n'est effectué. Solde actuel : ${fcfa(a.balance)}.`} fields={[{ l: 'Montant', ph: 'Indisponible' }]} />;
}
export function Bank() {
  const qc = useQueryClient();
  const q = useGetWallets();
  const add = useCreateWallet(); const del = useDeleteWallet();
  const [holder, setHolder] = useState(''); const [num, setNum] = useState(''); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const digits = num.replace(/\D/g, '');
  const submit = (e: FormEvent) => {
    e.preventDefault(); setErr(''); setOk('');
    if (!/^\d{8}$/.test(digits)) return setErr('Saisissez 8 chiffres après +228.');
    if (!holder.trim()) return setErr('Le nom du titulaire est requis.');
    add.mutate({ data: { phone: `+228${digits}`, holder: holder.trim() } }, { onSuccess: () => { setHolder(''); setNum(''); setOk('Portefeuille enregistré.'); qc.invalidateQueries({ queryKey: getGetWalletsQueryKey() }); }, onError: (e2) => setErr(errMsg(e2)) });
  };
  const remove = (id: string) => { setErr(''); setOk(''); del.mutate({ id }, { onSuccess: () => { setOk('Portefeuille supprimé.'); qc.invalidateQueries({ queryKey: getGetWalletsQueryKey() }); }, onError: (e2) => setErr(errMsg(e2)) }); };
  return (<Page title="Portefeuille Togocel" theme="slatebg">
    <img src={photo('trail.jpg')} alt="" style={{ width: '100%', height: 'clamp(130px,42vw,190px)', objectFit: 'cover', objectPosition: '55% 50%' }} />
    <form onSubmit={submit} style={{ padding: '10px 32px' }}>
      <Underlined label="Opérateur"><input className="under" value="TOGOCEL" readOnly aria-label="Opérateur" data-testid="input-operator" /></Underlined>
      <Underlined label="Nom du titulaire"><label htmlFor="holder" className="sr-only">Nom du titulaire</label><input id="holder" className="under" placeholder="Veuillez saisir le nom du titulaire" value={holder} onChange={(e) => setHolder(e.target.value)} autoComplete="off" data-testid="input-holder" /></Underlined>
      <Underlined label="Numéro Togocel (+228)"><label htmlFor="wphone" className="sr-only">Numéro Togocel</label><input id="wphone" className="under" inputMode="numeric" placeholder="8 chiffres" value={num} onChange={(e) => setNum(e.target.value)} autoComplete="off" data-testid="input-wallet-phone" /></Underlined>
      <button type="submit" disabled={add.isPending} className="btn full" style={{ background: '#fff', color: '#2c4a73', fontSize: 22, minHeight: 48, marginTop: 24 }} data-testid="button-confirm">{add.isPending ? 'Envoi…' : 'Enregistrer'}</button>
    </form>
    {err && <p className="err" role="alert" style={{ color: '#ffd0c8' }} data-testid="status-wallet-error">{err}</p>}
    {ok && <p role="status" className="demo" data-testid="status-wallet-ok">{ok}</p>}
    <div style={{ padding: '10px 32px' }}>
      {q.isLoading && <Loading />}
      {q.isError && <ErrorBox text={`Portefeuilles indisponibles : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />}
      {q.isSuccess && q.data.length === 0 && <p style={{ opacity: .8 }} data-testid="text-no-wallet">Aucun portefeuille enregistré.</p>}
      {q.data?.map((w) => <div key={w.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderTop: '1px solid #fff4' }} data-testid={`wallet-${w.id}`}><div>{w.operator}<br /><b>{w.phone}</b><br /><span style={{ fontSize: 13 }}>{w.holder}</span></div><button className="btn wh" disabled={del.isPending} onClick={() => remove(w.id)} data-testid={`button-delete-${w.id}`}>Supprimer</button></div>)}
    </div>
    <Unav text="Les retraits ne sont pas actifs : l'enregistrement d'un portefeuille ne déclenche aucun paiement." />
  </Page>);
}
export function Gift() {
  return (<Page title="Échanger un cadeau" theme="grey2">
    <div style={{ height: 'clamp(140px,42vw,190px)', background: 'radial-gradient(ellipse at 20% 0%,#a9c4f5 0,#1f3f8a 28%,#0a1330 70%),#0a1330', position: 'relative', overflow: 'hidden' }}><div style={{ position: 'absolute', left: '-10%', right: '-10%', bottom: -30, height: 90, borderRadius: '50%', borderTop: '2px solid #6f8fd8', boxShadow: '0 -12px 30px #4a6fc455' }} /></div>
    <form onSubmit={(e) => e.preventDefault()} style={{ margin: 16 }}>
      <div style={{ background: '#fff', borderRadius: 14, padding: 18 }}>
        <label htmlFor="gc" style={{ fontSize: 19 }}>* Code cadeau</label>
        <input id="gc" disabled placeholder="Indisponible" style={{ display: 'block', width: '100%', border: 0, borderBottom: '1px solid #666', padding: '10px 0', margin: '10px 0 24px', fontSize: 14, outline: 'none', background: 'transparent' }} />
      </div>
      <div style={{ padding: '16px 40px 0' }}><button className="btn full" disabled style={{ fontSize: 20, minHeight: 46 }} data-testid="button-confirm">Confirmer</button></div>
    </form>
    <Unav text="L'échange de codes cadeaux n'est pas actif pour le moment." /></Page>);
}
export function About() {
  return (<Page title="À propos de nous"><div className="sec"><img src={photo('woman.png')} alt="" style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', objectPosition: '50% 30%', borderRadius: 14 }} /><p style={{ marginTop: 12 }}>Openi est un portail de compte pour l'Afrique de l'Ouest : inscription, recharge, équipe et historique du solde.</p></div></Page>);
}
export function Download() {
  return (<Page title="Télécharger l'app"><div className="sec card"><p data-testid="text-no-apk">Aucune application à télécharger : aucun fichier APK n'est disponible.</p><Link href="/home" className="btn full">Retour à l'accueil</Link></div></Page>);
}
export function Products() {
  const q = useGetProducts();
  const acct = useSession().account;
  const [s, setS] = useState<string | null>(null);
  const vip = acct?.vip || [];
  return (<Page title="Produit" nav back="/home">
    <div className="sec" style={{ display: 'grid', gap: 10 }}>
      <h3 style={{ margin: 0 }}>Mon VIP gratuit</h3>
      {vip.length === 0 ? <p style={{ margin: 0, color: '#666', fontSize: 14 }} data-testid="text-no-vip">Aucun VIP gratuit attribué. Un VIP gratuit n'a aucun effet financier.</p>
        : vip.map((v, i) => { const sn = (v.snapshot || v.product || v) as Record<string, unknown>; return <div key={i} className="card" data-testid={`vip-${i}`}><b>{str(sn.name) || 'VIP'}</b><div style={{ fontSize: 13, color: '#666' }}>{v.expires_at ? `Expire le ${dt(String(v.expires_at))}` : ''} - gratuit, sans effet financier</div></div>; })}
      <h3 style={{ margin: '8px 0 0' }}>Produits</h3>
      {q.isLoading && <Loading />}
      {q.isError && <ErrorBox text={`Produits indisponibles : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />}
      {q.isSuccess && q.data.filter((p) => p.active).length === 0 && <p className="demo" data-testid="text-no-products">Aucun produit n'est configuré pour le moment.</p>}
      {q.data?.filter((p) => p.active).map((p) => <div key={p.id} className="card" style={{ display: 'flex', gap: 12, alignItems: 'center' }} data-testid={`product-${p.id}`}>
        <img src={photo('product.jpg')} alt="" style={{ width: 76, height: 76, objectFit: 'cover', borderRadius: 10 }} />
        <div style={{ flex: 1, fontSize: 13 }}><b style={{ fontSize: 15 }}>{str(p.data.name)}</b><div>{fcfa(Number(p.data.price))}</div><div style={{ color: '#6b7280' }}>{str(p.data.duration_days)} jours</div></div>
        <button className="btn" style={{ minHeight: 36, padding: '0 14px', fontSize: 14 }} onClick={() => setS(p.id)} data-testid={`button-detail-${p.id}`}>Détails</button></div>)}
    </div>
    {s && <Notice title="Achat indisponible" text="L'achat de produits n'est pas actif. Aucun rendement n'est promis ni crédité automatiquement." onClose={() => setS(null)} />}</Page>);
}
