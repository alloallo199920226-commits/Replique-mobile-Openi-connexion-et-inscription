import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'wouter';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getGetAccountQueryKey, getGetProductsQueryKey, useRedeemGift, useGetTeam, useChangePassword, useCreateWallet, useDeleteWallet, useGetProducts, useGetWallets, getGetWalletsQueryKey, type Activity } from '@workspace/api-client-react';
import { Send, ChevronRight } from 'lucide-react';
import { ErrorBox, Loading, Page, photo } from '../lib/ui';
import { apiGet, dt, errMsg, fcfa, str } from '../lib/api';
import { useAccount, useConfig } from '../lib/session';

const useSite = () => useConfig().data?.site ?? {};
const lines = (t?: string) => (t || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);
const https = (u?: string) => (u && /^https:\/\//.test(u) ? u : '');
function ContactRow({ url, label, id, bg = '#f6f6f7' }: { url?: string; label: string; id: string; bg?: string }) {
  const h = https(url);
  const inner = <><span style={{ width: 36, height: 36, borderRadius: '50%', background: '#229ed9', display: 'grid', placeItems: 'center', flex: 'none' }}><Send size={18} color="#fff" /></span><span style={{ flex: 1, color: '#555', fontSize: 16 }}>{label}</span>{h && <ChevronRight size={20} color="#666" />}</>;
  const st = { display: 'flex', alignItems: 'center', gap: 14, padding: '12px 14px', borderRadius: 10, background: bg, textDecoration: 'none', opacity: h ? 1 : .55 } as const;
  return h ? <a href={h} target="_blank" rel="noopener noreferrer" style={st} data-testid={id}>{inner}</a> : <div style={st} aria-disabled="true" data-testid={id}>{inner}</div>;
}
function Ext({ url, label, id, cls = 'btn full' }: { url?: string; label: string; id: string; cls?: string }) {
  const h = https(url);
  return h ? <a href={h} target="_blank" rel="noopener noreferrer" className={cls} data-testid={id}>{label}</a> : <button type="button" className={cls} disabled data-testid={id}>{label}</button>;
}
export function Tasks() {
  const t = useGetTeam();
  const n1 = t.data?.levels.find((l) => l.level === 1)?.count;
  return (<Page title="Centre des tâches" theme="dark" back="/my">
    <div style={{ position: 'relative', height: 'clamp(150px,45vw,210px)', overflow: 'hidden' }}>
      <img src={photo('login.png')} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '75% 30%' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(#0000 40%,#000a)', display: 'grid', alignContent: 'end', justifyItems: 'center', paddingBottom: 14 }}><b style={{ fontSize: 30, fontWeight: 500 }} data-testid="text-total">-</b><span style={{ fontSize: 12, opacity: .85 }}>Récompenses totales accumulées</span></div></div>
    <div className="tk" style={{ marginTop: 18 }}><div>Invitez des investisseurs de niveau 1</div>
      <div className="m"><div><b data-testid="text-task-current">{n1 ?? '-'}</b><span>Actuel</span></div><div><b>-</b><span>Objectif</span></div><div><b>-</b><span>Progression</span></div></div>
      <button type="button" className="en" disabled data-testid="button-task">En attente</button></div>
    <div className="tk"><div>Investissement de l'équipe</div>
      <div className="m"><div><b>-</b><span>Actuel</span></div><div><b>-</b><span>Objectif</span></div><div><b>-</b><span>Progression</span></div></div>
      <button type="button" className="en" disabled>En attente</button></div>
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
    <div style={{ display: 'flex', gap: 10, margin: '0 16px 12px' }}><Link href="/recharge/history" className="btn wh" style={{ flex: 1, fontSize: 13 }} data-testid="link-recharge-history">Recharges</Link><Link href="/withdraw/history" className="btn wh" style={{ flex: 1, fontSize: 13 }} data-testid="link-withdraw-history">Retraits</Link></div>
    <ActivityList key={tab} kind={tab === 1 ? 'withdrawal' : undefined} />
  </Page>);
}
export function Support() {
  const st = useSite();
  const hrs = st.support_hours;
  return (<Page title="Service client">
    <div className="sec">
      <h2 style={{ textAlign: 'center', fontWeight: 400, fontSize: 22, margin: '4px 0 16px' }}>Votre conseiller client dédié</h2>
      <div style={{ display: 'grid', gap: 12, padding: '0 8px' }}>
        <ContactRow url={st.support_url} label="@Service Telegram" id="link-support-url" />
        <ContactRow url={st.telegram_group_url} label="@Groupe Telegram officiel" id="link-telegram-group" />
        <ContactRow url={st.telegram_channel_url} label="@Chaîne Telegram officielle" id="link-telegram-channel" /></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', textAlign: 'center', margin: '28px 0 14px' }}>
        {[['Privé', '1 à 1'], ['Rapide', '<1 min'], ['Prioritaire', '24/7']].map(([x, y]) => <div key={x}><div style={{ fontSize: 12 }}>{x}</div><div style={{ fontSize: 18, marginTop: 8 }}>{y}</div></div>)}</div>
      <img src={https(st.service_image_url) || photo('woman.png')} alt="" style={{ width: '100%', aspectRatio: '1/0.95', objectFit: 'cover', objectPosition: '50% 25%', borderRadius: 14 }} />
      {hrs && <p style={{ fontSize: 11.5, color: '#777', marginTop: 8 }} data-testid="text-hours">*{hrs}</p>}
      <h3 style={{ margin: '16px 0 10px', fontSize: 19 }}>CONSEILS :</h3>
      <p style={{ fontSize: 16, lineHeight: 1.6, color: '#444' }}>1. Si vous avez des questions, n'hésitez pas à contacter notre service client en ligne ; nous sommes à votre entière disposition.</p>
      <p style={{ fontSize: 16, lineHeight: 1.6, color: '#444' }}>2. Veuillez conserver votre mot de passe en toute sécurité et ne jamais le divulguer. Le personnel officiel ne vous le demandera jamais.</p></div>
  </Page>);
}
const VIP: [string, string, string, string, string][] = [['VIP3', '15,000', '3,150', '472,500', '150 jours'], ['VIP4', '30,000', '6,450', '967,500', '150 jours'], ['VIP5', '65,000', '14,300', '2,145,000', '150 jours'], ['VIP6', '150,000', '33,750', '5,062,500', '150 jours'], ['VIP7', '350,000', '80,500', '12,075,000', '150 jours'], ['VIP8', '750,000', '180,000', '27,000,000', '150 jours'], ['VIP9', '1,500,000', '375,000', '56,250,000', '150 jours']];
const RULES_TXT = ["Shokz est une marque mondiale d'électronique grand public spécialisée dans la technologie audio à oreilles libres (open-ear).",
  "Lorsqu'un ami que vous avez invité s'inscrit et investit, vous recevez immédiatement une récompense en espèces équivalant à 30 % du montant de son investissement. Vous recevez une récompense de 2 % lorsqu'un membre de votre équipe de niveau 2 investit, et de 1 % lorsqu'un membre de votre équipe de niveau 3 investit. Dès qu'un membre de l'équipe investit, la récompense est immédiatement créditée sur le solde de votre compte et peut être retirée instantanément."];
const RULES_LIST = ["Investissez 2 000 FCFA et retirez immédiatement 1 000 FCFA.", "1. Bonus d'inscription : 1000 FCFA", "2. Bonus de connexion quotidienne : 50 FCFA", "3. Taux de rendement quotidien : 20 % – 25 %", "4. Invitez d'autres personnes à investir et recevez immédiatement une récompense en espèces équivalant à 33 % du montant de leur investissement.", "5. Les gains générés par les produits sont automatiquement crédités sur votre compte toutes les 24 heures et peuvent être retirés à tout moment.", "6. Vous pouvez acheter plusieurs appareils pour augmenter vos revenus.", "7. Shokz sera lancé en Côte d'Ivoire, au Sénégal, au Burkina Faso et au Togo le 17 septembre 2026."];
export function Rules() {
  const cfg = useConfig().data;
  const custom = lines(cfg?.site?.rules_text);
  return (<Page title="Règlement" theme="grey2">
    {custom.length === 0 && <>
      <div style={{ overflowX: 'auto', background: '#eef3fb' }} data-testid="table-vip"><table className="rules-tbl"><tbody>
        {VIP.map((r) => <tr key={r[0]}><td><span className="vp">{r[0]}</span></td><td><b>Shokz OpenRun {r[0].slice(3)}</b></td><td>FCFA {r[1]}</td><td>FCFA {r[2]}</td><td>FCFA {r[3]}</td><td>{r[4]}</td></tr>)}</tbody></table></div>
      <div style={{ background: 'linear-gradient(90deg,#0b2a6b,#12408f)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '12px 14px', fontSize: 11, flexWrap: 'wrap' }} data-testid="band-footer">
        <i style={{ fontFamily: 'Georgia,serif', fontSize: 12.5 }}>Plus qu'un casque, un mode de vie !</i>
        <span style={{ display: 'flex', gap: 10, opacity: .9, flexWrap: 'wrap' }}><span>Qualité fiable</span><span>Revenus stables</span><span>Un meilleur avenir</span></span></div></>}
    <div className="sec" style={{ fontSize: 16, lineHeight: 1.5, color: '#222', marginTop: 24 }} data-testid="text-rules">
      {custom.length > 0 ? custom.map((l, i) => <p key={i}>{l}</p>) : <>
        {RULES_TXT.map((l, i) => <p key={i}>{l}</p>)}
        <p>{RULES_LIST.map((l, i) => <span key={i}>{l}<br /></span>)}</p></>}</div></Page>);
}
function Underlined({ label, children }: { label: string; children: ReactNode }) { return <div style={{ margin: '28px 0' }}><div style={{ fontSize: 19, marginBottom: 6 }}>* {label}</div>{children}</div>; }
function Disabled({ title, banner, fields, back = '/my', extra }: { extra?: ReactNode; title: string; banner?: boolean; fields: { l: string; ph: string; type?: string }[]; back?: string }) {
  return (<Page title={title} theme="slatebg" back={back}>
    {banner && <img src={photo('trail.jpg')} alt="" style={{ width: '100%', height: 'clamp(130px,42vw,190px)', objectFit: 'cover', objectPosition: '55% 50%' }} />}
    <form onSubmit={(e) => e.preventDefault()} style={{ padding: '10px 32px' }}>
      {fields.map((x, i) => <Underlined key={x.l} label={x.l}><label htmlFor={`f${i}`} className="sr-only">{x.l}</label><input id={`f${i}`} className="under" type={x.type || 'text'} placeholder={x.ph} autoComplete="off" /></Underlined>)}
      <button type="submit" disabled className="btn full" style={{ background: '#fff', color: '#2c4a73', fontSize: 22, minHeight: 48, marginTop: 24 }} data-testid="button-confirm">Confirmer</button>
      {extra}
    </form>
  </Page>);
}
export function Password() {
  const mut = useChangePassword();
  const [o, setO] = useState(''); const [n, setN] = useState(''); const [c, setC] = useState(''); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault(); setErr(''); setOk('');
    if (o.length < 8 || n.length < 8) return setErr('Les mots de passe font au moins 8 caractères.');
    if (n !== c) return setErr('La confirmation ne correspond pas au nouveau mot de passe.');
    mut.mutate({ data: { old_password: o, new_password: n } }, { onSuccess: () => { setO(''); setN(''); setC(''); setOk('Mot de passe modifié.'); }, onError: (e2) => setErr(errMsg(e2)) });
  };
  const f = [['Ancien mot de passe', o, setO, 'current-password'], ['Nouveau mot de passe', n, setN, 'new-password'], ['Confirmer le nouveau mot de passe', c, setC, 'new-password']] as const;
  return (<Page title="Modifier le mot de passe" theme="slatebg">
    <form onSubmit={submit} style={{ padding: '10px 32px' }}>
      {f.map(([l, v, set, ac], i) => <Underlined key={l} label={l}><label htmlFor={`pw${i}`} className="sr-only">{l}</label><input id={`pw${i}`} className="under" type="password" value={v} onChange={(e) => set(e.target.value)} autoComplete={ac} data-testid={`input-pw-${i}`} /></Underlined>)}
      <button type="submit" disabled={mut.isPending} className="btn full" style={{ background: '#fff', color: '#2c4a73', fontSize: 22, minHeight: 48, marginTop: 24 }} data-testid="button-confirm">{mut.isPending ? 'Envoi…' : 'Confirmer'}</button>
    </form>
    {err && <p className="err" role="alert" style={{ color: '#ffd0c8', padding: '0 16px' }} data-testid="status-pw-error">{err}</p>}
    {ok && <p role="status" style={{ padding: '0 32px' }} data-testid="status-pw-ok">{ok}</p>}
  </Page>);
}
export const Withdraw = () => <Disabled title="Retrait" back="/home" fields={[{ l: 'Montant', ph: 'Saisir le montant' }]} extra={<Link href="/withdraw/history" className="btn full wh" style={{ marginTop: 14 }} data-testid="link-withdraw-history">Historique des retraits</Link>} />;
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
      <button type="submit" disabled={add.isPending} className="btn full" style={{ background: '#fff', color: '#2c4a73', fontSize: 22, minHeight: 48, marginTop: 24 }} data-testid="button-confirm">{add.isPending ? 'Envoi…' : 'Confirmer'}</button>
    </form>
    {err && <p className="err" role="alert" style={{ color: '#ffd0c8' }} data-testid="status-wallet-error">{err}</p>}
    {ok && <p role="status" style={{ padding: '0 32px' }} data-testid="status-wallet-ok">{ok}</p>}
    <div style={{ padding: '10px 32px' }}>
      {q.isLoading && <Loading />}
      {q.isError && <ErrorBox text={`Portefeuilles indisponibles : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />}
      {q.isSuccess && q.data.length === 0 && <p style={{ opacity: .8 }} data-testid="text-no-wallet">Aucun portefeuille enregistré.</p>}
      {q.data?.map((w) => <div key={w.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderTop: '1px solid #fff4' }} data-testid={`wallet-${w.id}`}><div>{w.operator}<br /><b>{w.phone}</b><br /><span style={{ fontSize: 13 }}>{w.holder}</span></div><button className="btn wh" disabled={del.isPending} onClick={() => remove(w.id)} data-testid={`button-delete-${w.id}`}>Supprimer</button></div>)}
    </div>
  </Page>);
}
export function Gift() {
  const qc = useQueryClient(); const mut = useRedeemGift();
  const tg = useSite().telegram_group_url;
  const [code, setCode] = useState(''); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault(); setErr(''); setOk('');
    const c = code.trim();
    if (!c) return setErr('Saisissez un code cadeau.');
    mut.mutate({ data: { code: c } }, { onSuccess: (r) => { setCode(''); setOk(`Code validé : ${fcfa(Number(r.amount))} crédités.`); qc.invalidateQueries({ queryKey: getGetAccountQueryKey() }); qc.invalidateQueries({ queryKey: ['/api/activity'] }); }, onError: (e2) => setErr(errMsg(e2)) });
  };
  return (<Page title="Échanger un cadeau" theme="grey2">
    <div style={{ height: 'clamp(140px,42vw,190px)', background: 'radial-gradient(ellipse at 20% 0%,#a9c4f5 0,#1f3f8a 28%,#0a1330 70%),#0a1330', position: 'relative', overflow: 'hidden' }}><div style={{ position: 'absolute', left: '-10%', right: '-10%', bottom: -30, height: 90, borderRadius: '50%', borderTop: '2px solid #6f8fd8', boxShadow: '0 -12px 30px #4a6fc455' }} /></div>
    <form onSubmit={submit} style={{ margin: 16 }}>
      <div style={{ background: '#fff', borderRadius: 14, padding: 18 }}>
        <p style={{ color: '#555', fontSize: 15, lineHeight: 1.4 }}>Vous pouvez obtenir le code cadeau dans le groupe Telegram</p>
        <ContactRow url={tg} label="Groupe Telegram officiel" id="link-gift-telegram" bg="transparent" />
        <hr style={{ border: 0, borderTop: '1px solid #ddd', margin: '4px 0 18px' }} />
        <label htmlFor="gc" style={{ fontSize: 19 }}>* Code cadeau</label>
        <input id="gc" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" placeholder="Saisir le code cadeau" data-testid="input-gift-code" style={{ display: 'block', width: '100%', border: 0, borderBottom: '1px solid #666', padding: '10px 0', margin: '10px 0 24px', fontSize: 14, outline: 'none', background: 'transparent' }} />
      </div>
      {err && <p className="err" role="alert" data-testid="status-gift-error">{err}</p>}
      {ok && <p role="status" style={{ margin: '10px 4px 0', color: '#1a7f4b' }} data-testid="status-gift-ok">{ok}</p>}
      <div style={{ padding: '16px 40px 0' }}><button className="btn full" disabled={mut.isPending} style={{ fontSize: 20, minHeight: 46 }} data-testid="button-confirm">{mut.isPending ? 'Envoi…' : 'Confirmer'}</button></div>
    </form></Page>);
}
type Sec = { n: string; label: string; a: string; b: string; img: string; pos: string; cap: [string, string]; before: string[]; after: string[] };
const SECTIONS: Sec[] = [
  { n: '01', label: "L'esprit du grand départ", a: 'Un son fait pour écouter', b: 'plus loin.', img: 'sport.png', pos: '50% 25%', cap: ['Horizon', "L'oreille reste ouverte, l'élan continue."],
    before: ["Il y a des casques qu'on oublie et d'autres qui donnent envie de sortir. Shokz s'inscrit dans cette énergie : une technologie audio à oreilles libres (open-ear), pensée pour accompagner chaque séance sans couper du monde."],
    after: ["Écouter sa musique tout en gardant l'oreille sur ce qui se passe autour de soi : c'est l'idée simple qui guide l'univers Openi, entre sport, mouvement et envie de progresser, un jour après l'autre."] },
  { n: '02', label: 'Un confort qui se fait oublier', a: 'Un casque léger,', b: 'sans détour.', img: 'product.jpg', pos: '50% 50%', cap: ['Présence', 'Une ligne reconnaissable, un port discret.'],
    before: [],
    after: ["L'audio à oreilles libres ne se loge pas dans le conduit auditif. Le son est diffusé près de l'oreille, ce qui laisse passer les bruits de l'environnement et rend le port plus naturel pendant l'effort.", "Cette discrétion change la façon d'écouter : on enchaîne les kilomètres, les morceaux et les séances sans y penser, avec la sensation d'un équipement qui suit le rythme au lieu de le ralentir."] },
  { n: '03', label: 'Le sentier en grand', a: "L'élan des longues sorties,", b: 'pas à pas.', img: 'trail.jpg', pos: '50% 50%', cap: ['Distance', 'Chaque horizon appelle le suivant.'],
    before: ["Les longues sorties ont leur propre langage : les kilomètres qui défilent, les paysages qui changent et le cap que l'on garde en tête. Sur un sentier, entendre le vent, les pas et les autres usagers fait partie de l'expérience."],
    after: ["On aime cette image de mouvement franche et généreuse : une musique qui accompagne sans isoler, et un souffle qui reste en lien avec le terrain. Tout commence par un départ ; la régularité, elle, se construit au fil du trajet."] },
  { n: '04', label: 'Au cœur du quotidien', a: "La force de l'", b: 'habitude.', img: 'cycling.jpg', pos: '50% 50%', cap: ['Engagement', "Concret, de l'énergie, du mouvement."],
    before: [],
    after: ["À vélo, en ville ou en salle, les journées ne se ressemblent pas. Rester attentif à la circulation tout en profitant de ses morceaux fait partie de ce que l'audio open-ear met en avant.", "Openi réunit votre compte, vos produits et votre équipe au même endroit, avec un règlement et un service client à portée de main. Consultez-les à tout moment pour avancer en confiance."] },
];
export function About() {
  const t = lines(useSite().about_text);
  return (<Page title="À propos de nous"><div className="ab" data-testid="text-about">
    {t.length > 0 ? <div style={{ paddingTop: 12 }}>{t.map((l, i) => <p key={i}>{l}</p>)}</div>
      : SECTIONS.map((s) => <section key={s.n}>
        <div className="about-overline">{s.n === '01' ? <b>OPENI</b> : <span>{s.n}</span>}<i /><span>{s.label}</span></div>
        <h2>{s.a} <em>{s.b}</em></h2>
        {s.before.map((x, i) => <p key={i}>{x}</p>)}
        <figure><img src={photo(s.img)} alt="" style={{ objectPosition: s.pos }} /><figcaption><b>{s.n} / {s.cap[0]}</b><span>{s.cap[1]}</span></figcaption></figure>
        {s.after.map((x, i) => <p key={i}>{x}</p>)}</section>)}
  </div></Page>);
}
export function Download() {
  const u = https(useSite().app_url);
  return (<Page title="Télécharger l'app"><div className="sec card">{u ? <a href={u} target="_blank" rel="noopener noreferrer" className="btn full" data-testid="link-app">Télécharger</a> : <p data-testid="text-no-apk">Le téléchargement n'est pas disponible pour le moment.</p>}<Link href="/home" className="btn full wh" style={{ marginTop: 10 }}>Retour à l'accueil</Link></div></Page>);
}
export function Products() {
  const q = useGetProducts({ query: { staleTime: 30_000, refetchOnMount: 'always', queryKey: getGetProductsQueryKey() } });
  return (<Page title="Produit" nav back="/home">
    <div className="sec" style={{ display: 'grid', gap: 10 }}>
      <Link href="/products/active" className="btn full" data-testid="link-active-products">Mes produits achetés</Link>
      <h3 style={{ margin: '8px 0 0' }}>Produits</h3>
      {q.isLoading && <Loading />}
      {q.isError && <ErrorBox text={`Produits indisponibles : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />}
      {q.isSuccess && q.data.filter((p) => p.active).length === 0 && <p style={{ color: '#666', fontSize: 14 }} data-testid="text-no-products">Aucun produit n'est configuré pour le moment.</p>}
      {q.data?.filter((p) => p.active).sort((x, y) => Number(x.data.price) - Number(y.data.price)).map((p) => <div key={p.id} className="card" style={{ display: 'flex', gap: 12, alignItems: 'center' }} data-testid={`product-${p.id}`}>
        <img src={photo('product.jpg')} alt="" style={{ width: 76, height: 76, objectFit: 'cover', borderRadius: 10 }} />
        <div style={{ flex: 1, minWidth: 0, fontSize: 13, overflowWrap: 'anywhere' }}><b style={{ fontSize: 15 }}>{str(p.data.name)}</b><div>{fcfa(Number(p.data.price))}</div><div style={{ color: '#6b7280' }}>{str(p.data.duration_days)} jours</div></div>
        <button className="btn" style={{ minHeight: 36, padding: '0 14px', fontSize: 14 }} disabled data-testid={`button-detail-${p.id}`}>Acheter</button></div>)}
    </div></Page>);
}
