import { useState, type FormEvent, type ReactNode } from 'react';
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
  const inner = <><span style={{ width: 36, height: 36, borderRadius: '50%', background: '#229ed9', display: 'grid', placeItems: 'center', flex: 'none' }}><Send size={18} color="#fff" /></span><span style={{ flex: 1, color: '#555', fontSize: 16 }}>{label}</span>{h && <ChevronRight size={20} color="#666" />}</>;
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
  return (<Page title="Service client">
    <div className="sec">
      <h2 style={{ textAlign: 'center', fontWeight: 400, fontSize: 22, margin: '4px 0 16px' }}>Votre conseiller client dédié</h2>
      <div style={{ display: 'grid', gap: 12, padding: '0 8px' }}>
        <ContactRow url={st.support_url} label="@Service Telegram" id="link-support-url" />
        <ContactRow url={st.telegram_group_url} label="@Groupe Telegram officiel" id="link-telegram-group" />
        <ContactRow url={st.telegram_channel_url} label="@Chaîne Telegram officielle" id="link-telegram-channel" /></div>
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
  `1. Bonus de ${bonus.toLocaleString('en-US')} FCFA et commissions d'équipe de ${rates[0] ?? 40} % (niveau 1), ${rates[1] ?? 2} % (niveau 2) et ${rates[2] ?? 1} % (niveau 3) : uniquement sur le premier dépôt approuvé de chaque membre. Les achats de produits ne génèrent aucune commission.`,
  "2. Bonus de présence quotidienne : 50 FCFA, une fois par jour (jour UTC).",
  "3. Vous pouvez acheter plusieurs produits. Le premier revenu est versé 24 heures après l'achat, puis toutes les 24 heures pendant la durée du produit (150 jours pour les produits de référence). Seuls les produits réellement achetés génèrent un revenu.",
  "4. Retrait : minimum 2 300 FCFA, frais de 20 % (arrondis à l'entier inférieur). Un produit acheté encore valide ou un VIP administratif actif est nécessaire. Horaires normaux : 10 h–18 h, heure de Casablanca, sauf dérogation administrative. Le montant demandé est retenu, puis le versement est effectué manuellement après vérification. En cas de rejet, les fonds sont restitués.",
  "5. Tâches : parrainage de 3, 10 et 30 investisseurs directs (800, 2 000 et 4 000 FCFA), achat des produits VIP4 à VIP7 (300, 650, 1 500 et 3 500 FCFA) et volume d'achats cumulé de l'équipe sur 3 niveaux (300 000, 700 000, 1 500 000 et 4 000 000 FCFA pour 400, 800, 2 000 et 5 000 FCFA). Chaque récompense est unique et créditée automatiquement.",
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
    {custom.length === 0 && act.length > 0 && <>
      <div style={{ overflowX: 'auto', background: '#eef3fb' }} data-testid="table-vip"><table className="rules-tbl"><tbody>
        {act.map((p) => <tr key={p.id}><td><span className="vp">{str(p.data.name).split(' ')[0]}</span></td><td><b>{str(p.data.name)}</b></td><td>FCFA {f(p.data.price)}</td><td>{p.data.daily_income != null ? `FCFA ${f(p.data.daily_income)}` : '-'}</td><td>{p.data.total_income != null ? `FCFA ${f(p.data.total_income)}` : '-'}</td><td>{str(p.data.duration_days)} jours</td></tr>)}</tbody></table></div></>}
    <div className="sec" style={{ fontSize: 16, lineHeight: 1.5, color: '#222', marginTop: 24 }} data-testid="text-rules">
      {custom.length > 0 ? custom.map((l, i) => <p key={i}>{l}</p>) : <>
        {RULES_TXT.map((l, i) => <p key={i}>{l}</p>)}
        <p>{RULES_LIST(cfg?.bonus ?? 2300, cfg?.rates ?? [40, 2, 1]).map((l, i) => <span key={i}>{l}<br /></span>)}</p></>}</div></Page>);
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
type Sec = { n: string; label: string; a: string; b: string; img: string; pos: string; cap: [string, string]; before: string[]; after: string[] };
const SECTIONS: Sec[] = [
  { n: '01', label: "L'esprit du grand départ", a: 'Un son fait pour écouter', b: 'plus loin.', img: 'oe-lifestyle.jpg', pos: '50% 25%', cap: ['Horizon', "L'oreille reste ouverte, l'élan continue."],
    before: ["Il y a des casques qu'on oublie et d'autres qui donnent envie de sortir. Open-Ear s'inscrit dans cette énergie : une technologie audio à oreilles libres (open-ear), pensée pour accompagner chaque séance sans couper du monde."],
    after: ["Écouter sa musique tout en gardant l'oreille sur ce qui se passe autour de soi : c'est l'idée simple qui guide l'univers Open-Ear, entre sport, mouvement et envie de progresser, un jour après l'autre."] },
  { n: '02', label: 'Un confort qui se fait oublier', a: 'Un clip léger,', b: 'sans détour.', img: 'oe-studio.jpg', pos: '50% 50%', cap: ['Présence', 'Une ligne reconnaissable, un port discret.'],
    before: [],
    after: ["L'audio à oreilles libres ne se loge pas dans le conduit auditif. Le son est diffusé près de l'oreille, ce qui laisse passer les bruits de l'environnement et rend le port plus naturel pendant l'effort.", "Cette discrétion change la façon d'écouter : on enchaîne les kilomètres, les morceaux et les séances sans y penser, avec la sensation d'un équipement qui suit le rythme au lieu de le ralentir."] },
  { n: '03', label: 'Le sentier en grand', a: "L'élan des longues sorties,", b: 'pas à pas.', img: 'oe-dark.jpg', pos: '50% 50%', cap: ['Distance', 'Chaque horizon appelle le suivant.'],
    before: ["Les longues sorties ont leur propre langage : les kilomètres qui défilent, les paysages qui changent et le cap que l'on garde en tête. Sur un sentier, entendre le vent, les pas et les autres usagers fait partie de l'expérience."],
    after: ["On aime cette image de mouvement franche et généreuse : une musique qui accompagne sans isoler, et un souffle qui reste en lien avec le terrain. Tout commence par un départ ; la régularité, elle, se construit au fil du trajet."] },
  { n: '04', label: 'Au cœur du quotidien', a: "La force de l'", b: 'habitude.', img: 'oe-lifestyle.jpg', pos: '50% 50%', cap: ['Engagement', "Concret, de l'énergie, du mouvement."],
    before: [],
    after: ["À vélo, en ville ou en salle, les journées ne se ressemblent pas. Rester attentif à la circulation tout en profitant de ses morceaux fait partie de ce que l'audio open-ear met en avant.", "Open-Ear réunit votre compte, vos produits et votre équipe au même endroit, avec un règlement et un service client à portée de main. Consultez-les à tout moment pour avancer en confiance."] },
];
export function About() {
  const t = lines(useSite().about_text);
  return (<Page title="À propos de nous"><div className="ab" data-testid="text-about">
    {t.length > 0 ? <div style={{ paddingTop: 12 }}>{t.map((l, i) => <p key={i}>{l}</p>)}</div>
      : SECTIONS.map((s) => <section key={s.n}>
        <div className="about-overline">{s.n === '01' ? <b>OPENI</b> : <span>{s.n}</span>}<i /><span>{s.label}</span></div>
        <h2>{s.a} <em>{s.b}</em></h2>
        {s.before.map((x, i) => <p key={i}>{x}</p>)}
        <figure><img src={photo(s.img)} alt={s.cap[0]+' : écouteurs open-ear à clip'} style={{ objectPosition: s.pos }} /><figcaption><b>{s.n} / {s.cap[0]}</b><span>{s.cap[1]}</span></figcaption></figure>
        {s.after.map((x, i) => <p key={i}>{x}</p>)}</section>)}
  </div></Page>);
}
export function Download() {
  const u = https(useSite().app_url);
  return (<Page title="Télécharger l'app"><div className="sec card">{u ? <a href={u} target="_blank" rel="noopener noreferrer" className="btn full" data-testid="link-app">Télécharger</a> : <p data-testid="text-no-apk">Le téléchargement n'est pas disponible pour le moment.</p>}<Link href="/home" className="btn full wh" style={{ marginTop: 10 }}>Retour à l'accueil</Link></div></Page>);
}
