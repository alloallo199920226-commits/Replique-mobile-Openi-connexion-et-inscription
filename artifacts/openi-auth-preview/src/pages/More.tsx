import { useState, type FormEvent, type ReactNode } from 'react';
import { FaWhatsapp } from 'react-icons/fa';
import { Link } from 'wouter';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getGetAccountQueryKey, getGetProductsQueryKey, useRedeemGift, useChangePassword, useGetProducts, type Activity } from '@workspace/api-client-react';
import { Send, ChevronRight } from 'lucide-react';
import { ErrorBox, Loading, Page, photo } from '../lib/ui';
import { apiGet, dt, errMsg, fcfa, str } from '../lib/api';
import { useAccount, useConfig } from '../lib/session';

const useSite = () => useConfig().data?.site ?? {};
const lines = (t?: string) => (t || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);
const https = (u?: string) => (u && /^https:\/\//.test(u) ? u : '');
function ContactRow({ url, label, id, bg = '#f6f6f7' }: { url?: string; label: string; id: string; bg?: string }) {
  const h = https(url);
  const whatsapp = /^https:\/\/(?:www\.)?(?:whatsapp\.com|wa\.me)\//.test(h);
  const inner = <><span style={{ width: 36, height: 36, borderRadius: '50%', background: whatsapp ? '#16a56b' : '#229ed9', display: 'grid', placeItems: 'center', flex: 'none' }}>{whatsapp ? <FaWhatsapp size={21} color="#fff" /> : <Send size={18} color="#fff" />}</span><span style={{ flex: 1, color: '#555', fontSize: 16 }}>{label}</span>{h && <ChevronRight size={20} color="#666" />}</>;
  const st = { display: 'flex', alignItems: 'center', gap: 14, padding: '12px 14px', borderRadius: 10, background: bg, textDecoration: 'none', opacity: h ? 1 : .55 } as const;
  return h ? <a href={h} target="_blank" rel="noopener noreferrer" style={st} data-testid={id}>{inner}</a> : <div style={st} aria-disabled="true" data-testid={id}>{inner}</div>;
}
function Ext({ url, label, id, cls = 'btn full' }: { url?: string; label: string; id: string; cls?: string }) {
  const h = https(url);
  return h ? <a href={h} target="_blank" rel="noopener noreferrer" className={cls} data-testid={id}>{label}</a> : <button type="button" className={cls} disabled data-testid={id}>{label}</button>;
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
  const supportHandle = typeof st.support_url === 'string' ? st.support_url.match(/^https:\/\/t\.me\/([a-zA-Z0-9_]+)\/?$/)?.[1] : null;
  return (<Page title="Service client">
    <div className="sec">
      <h2 style={{ textAlign: 'center', fontWeight: 400, fontSize: 22, margin: '4px 0 16px' }}>Votre conseiller client dédié</h2>
      <div style={{ display: 'grid', gap: 12, padding: '0 8px' }}>
        <ContactRow url={st.support_url} label={supportHandle ? `@${supportHandle}` : 'Service client Telegram'} id="link-support-url" />
        <ContactRow url={st.whatsapp_url} label="Chaîne WhatsApp officielle" id="link-support-whatsapp" />
        <ContactRow url={st.telegram_group_url} label="Communauté Telegram officielle" id="link-telegram-group" />
        {st.telegram_channel_url && <ContactRow url={st.telegram_channel_url} label="Chaîne Telegram officielle" id="link-telegram-channel" />}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', textAlign: 'center', margin: '28px 0 14px' }}>
        {[['Privé', '1 à 1'], ['Rapide', '<1 min'], ['Prioritaire', '24/7']].map(([x, y]) => <div key={x}><div style={{ fontSize: 12 }}>{x}</div><div style={{ fontSize: 18, marginTop: 8 }}>{y}</div></div>)}</div>
      <img src={https(st.service_image_url) || photo('oe-lifestyle.jpg')} alt="Sportive portant des écouteurs open-ear à clip" style={{ width: '100%', aspectRatio: '1/0.95', objectFit: 'cover', objectPosition: '50% 25%', borderRadius: 14 }} />
      {hrs && <p style={{ fontSize: 11.5, color: '#777', marginTop: 8 }} data-testid="text-hours">*{hrs}</p>}
      <h3 style={{ margin: '16px 0 10px', fontSize: 19 }}>CONSEILS :</h3>
      <p style={{ fontSize: 16, lineHeight: 1.6, color: '#444' }}>1. Si vous avez des questions, n'hésitez pas à contacter notre service client en ligne ; nous sommes à votre entière disposition.</p>
      <p style={{ fontSize: 16, lineHeight: 1.6, color: '#444' }}>2. Veuillez conserver votre mot de passe en toute sécurité et ne jamais le divulguer. Le personnel officiel ne vous le demandera jamais.</p></div>
  </Page>);
}
const RULES_LIST = (bonus: number, rates: number[]) => [
  `1. Bonus de bienvenue de ${bonus.toLocaleString('fr-FR')} FCFA, crédité une seule fois à l'inscription. Les commissions d'équipe de ${rates[0] ?? 40} % (niveau 1), ${rates[1] ?? 2} % (niveau 2) et ${rates[2] ?? 1} % (niveau 3) s'appliquent uniquement au premier dépôt approuvé de chaque membre. Les achats de produits ne génèrent aucune commission.`,
  "2. Bonus de présence quotidienne : 200 FCFA, une fois par jour (jour UTC).",
  "3. Vous pouvez acheter plusieurs produits. Le premier revenu est versé après 24 heures complètes d'activation, puis toutes les 24 heures pendant la durée de validité du produit. Les prix, revenus quotidiens et durées applicables sont ceux enregistrés lors de l'achat ou de l'activation ; les conditions des produits déjà activés restent inchangées. Les revenus cessent à l'expiration ou à la fin anticipée de la validité.",
  "4. Retrait : minimum 1 500 FCFA, frais de 20 % (arrondis à l'entier inférieur). Un produit acheté encore valide ou un VIP administratif actif est nécessaire. Horaires normaux : 10 h–18 h, heure de Casablanca, sauf dérogation administrative. Le montant demandé est retenu, puis le versement est effectué manuellement après vérification. En cas de rejet, les fonds sont restitués.",
  "5. Centre de missions : invitez 3, 10 ou 30 investisseurs directs ayant effectué un achat VIP pour réclamer respectivement 1 000, 3 000 ou 10 000 FCFA. Achetez les produits VIP4, VIP5, VIP6, VIP7, VIP8 ou VIP9 pour réclamer respectivement 500, 1 000, 2 500, 5 000, 10 000 ou 20 000 FCFA. Chaque palier se réclame une seule fois depuis le centre de missions ; les récompenses déjà versées restent acquises.",
];
export const defaultRules = (bonus: number, rates: number[]) => RULES_LIST(bonus, rates);
const RULES_TXT = ["Open-Ear est une plateforme dédiée aux écouteurs à clip à oreilles libres (open-ear)."];
export function Rules() {
  const cfg = useConfig().data;
  const custom = lines(cfg?.site?.rules_text);
  const pq = useGetProducts({ query: { staleTime: 30_000, queryKey: getGetProductsQueryKey() } });
  const act = (pq.data || []).filter((p) => p.active).sort((x, y) => Number(x.data.price) - Number(y.data.price));
  const f = (v: unknown) => (v == null || v === '' ? '-' : Number(v).toLocaleString('en-US'));
  return (<Page title="Règlement" theme="grey2">
    <figure style={{ margin: '12px 12px 20px' }} data-testid="rules-investment-poster">
      <img src={photo('open-ear-investment-plan.jpg')} width={1028} height={1080}
        alt="Plan d’investissement Open-Ear : tarifs VIP 1 à VIP 5 et revenus présentés sur 90 jours."
        style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 16 }} />
      <figcaption style={{ marginTop: 10, fontSize: 13, lineHeight: 1.5, color: '#555' }}>
        Consultez la fiche de chaque produit pour vérifier son prix, ses revenus et sa durée avant l’achat.
      </figcaption>
    </figure>
    {custom.length === 0 && act.length > 0 && <>
      <h2 style={{ margin: '0 12px 12px', fontSize: 18 }}>Produits actuellement disponibles</h2>
      <div style={{ overflowX: 'auto', background: '#eef3fb' }} data-testid="table-vip"><table className="rules-tbl"><tbody>
        {act.map((p) => <tr key={p.id}><td><span className="vp">{str(p.data.name).split(' ')[0]}</span></td><td><b>{str(p.data.name)}</b></td><td>FCFA {f(p.data.price)}</td><td>{p.data.daily_income != null ? `FCFA ${f(p.data.daily_income)}` : '-'}</td><td>{p.data.total_income != null ? `FCFA ${f(p.data.total_income)}` : '-'}</td><td>{str(p.data.duration_days)} jours</td></tr>)}</tbody></table></div></>}
    <div className="sec" style={{ fontSize: 16, lineHeight: 1.5, color: '#222', marginTop: 24 }} data-testid="text-rules">
      <p><strong>Dépôt minimum : {(cfg?.min_deposit ?? 3000).toLocaleString('fr-FR')} FCFA.</strong></p>
      {custom.length > 0 ? custom.map((l, i) => <p key={i}>{l}</p>) : <>
        {RULES_TXT.map((l, i) => <p key={i}>{l}</p>)}
        <p>{RULES_LIST(cfg?.bonus ?? 1500, cfg?.rates ?? [40, 2, 1]).map((l, i) => <span key={i}>{l}<br /></span>)}</p></>}</div></Page>);
}
function Underlined({ label, children }: { label: string; children: ReactNode }) { return <div style={{ margin: '28px 0' }}><div style={{ fontSize: 19, marginBottom: 6 }}>* {label}</div>{children}</div>; }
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
export { About } from './About';
export function Download() {
  const u = https(useSite().app_url);
  return (<Page title="Télécharger l'app"><div className="sec card">{u ? <a href={u} target="_blank" rel="noopener noreferrer" className="btn full" data-testid="link-app">Télécharger</a> : <p data-testid="text-no-apk">Le téléchargement n'est pas disponible pour le moment.</p>}<Link href="/home" className="btn full wh" style={{ marginTop: 10 }}>Retour à l'accueil</Link></div></Page>);
}
