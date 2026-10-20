import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'wouter';
import { Info } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetOwnedProductsQueryKey, getGetProductsQueryKey, getGetTasksQueryKey, getGetWalletsQueryKey,
  useCreateWallet, useDeleteWallet, useGetCountries, useGetOwnedProducts, useGetProducts, useGetTasks, useGetWallets,
  usePurchaseProduct, useRequestWithdrawal,
} from '@workspace/api-client-react';
import type { Resource } from '@workspace/api-client-react';
import { ErrorBox, Loading, Modal, Page, photo } from '../lib/ui';
import { errMsg, fcfa, str } from '../lib/api';
import { useAccount } from '../lib/session';
import { clearIdem, idemId, refreshAll } from '../lib/idem';
import { dialCode, useChannels } from '../lib/channels';

const https = (u?: unknown) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : '');
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

/* ---------- Tasks ---------- */
export function Tasks() {
  const q = useGetTasks({ query: { queryKey: getGetTasksQueryKey(), staleTime: 0, refetchOnMount: 'always' } });
  const money = (u: string, v: number) => (u.toLowerCase() === 'fcfa' ? fcfa(v) : v.toLocaleString('en-US'));
  return (<Page title="Centre des tâches" theme="dark" back="/my">
    <div style={{ position: 'relative', height: 'clamp(150px,45vw,210px)', overflow: 'hidden' }}>
      <img src={photo('oe-dark.jpg')} alt="Écouteurs open-ear à clip noirs" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 60%' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(#0000 30%,#000b)', display: 'grid', alignContent: 'end', justifyItems: 'center', paddingBottom: 14 }}><b style={{ fontSize: 30, fontWeight: 500 }} data-testid="text-total">{q.data ? fcfa(q.data.total) : '-'}</b><span style={{ fontSize: 12, opacity: .85 }}>Récompenses totales accumulées</span></div></div>
    <div style={{ height: 18 }} />
    {q.isLoading && <Loading />}
    {q.isError && <ErrorBox text={`Tâches indisponibles : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />}
    {q.data?.items.map((t) => {
      const pct = t.target > 0 ? Math.min(100, Math.floor((t.current / t.target) * 100)) : 0;
      const label = t.label.replace(/un salaire quotidien/gi, 'une récompense unique').replace(/salaire quotidien/gi, 'récompense unique');
      const cash = t.unit.toLowerCase() === 'fcfa';
      return <div className="tk" key={t.id} data-testid={`task-${t.id}`}>
        <div>{label}</div>
        <div className="m"><div><b data-testid={`current-${t.id}`}>{cash ? money(t.unit, t.current) : t.current}</b><span>Actuel</span></div><div><b>{cash ? money(t.unit, t.target) : t.target}</b><span>Objectif</span></div><div><b>{cash ? `${pct}%` : `${t.current}/${t.target}`}</b><span>Progression</span></div></div>
        <div className="en" style={{ display: 'grid', placeItems: 'center', background: t.completed ? '#2f7d4f' : '#b3b3b6', color: t.completed ? '#fff' : '#555' }} data-testid={`state-${t.id}`}>{t.completed ? `Récompense reçue : ${fcfa(t.reward)}` : 'En cours'}</div>
      </div>;
    })}
    {q.isSuccess && <p style={{ margin: '0 16px', fontSize: 12.5, color: '#9a9aa4' }}>Chaque récompense est créditée automatiquement une seule fois, dès que l'objectif est atteint.</p>}
  </Page>);
}

/* ---------- Products ---------- */
export function Products() {
  const a = useAccount(); const qc = useQueryClient(); const [, nav] = useLocation();
  const q = useGetProducts({ query: { staleTime: 30_000, refetchOnMount: 'always', queryKey: getGetProductsQueryKey() } });
  const [sel, setSel] = useState<Resource | null>(null); const [err, setErr] = useState('');
  const mut = usePurchaseProduct();
  const list = (q.data || []).filter((p) => p.active).sort((x, y) => num(x.data.price) - num(y.data.price));
  const buy = () => {
    if (!sel || mut.isPending) return; setErr('');
    const price = num(sel.data.price);
    const sig = `${sel.id}|${price}`;
    let client_request_id: string;
    try { client_request_id = idemId(a.id, 'purchase', sig); } catch (e) { return setErr((e as Error).message); }
    mut.mutate({ data: { product_id: sel.id, client_request_id, expected_price: price } }, {
      onSuccess: () => { clearIdem(a.id, 'purchase', sig); setSel(null); refreshAll(qc).finally(() => nav('/products/active')); },
      onError: (e) => setErr(`${errMsg(e)} Vous pouvez réessayer : la même demande ne sera jamais débitée deux fois.`),
    });
  };
  const short = sel ? a.balance < num(sel.data.price) : false;
  return (<Page title="Produit" nav back="/home">
    <div className="sec" style={{ display: 'grid', gap: 10 }}>
      <Link href="/products/active" className="btn full" data-testid="link-active-products">Mes produits achetés</Link>
      <h3 style={{ margin: '8px 0 0' }}>Produits</h3>
      {q.isLoading && <Loading />}
      {q.isError && <ErrorBox text={`Produits indisponibles : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />}
      {q.isSuccess && list.length === 0 && <p style={{ color: '#666', fontSize: 14 }} data-testid="text-no-products">Aucun produit n'est configuré pour le moment.</p>}
      {list.map((p) => { const price = num(p.data.price); const can = a.balance >= price; const img = https(p.data.image_url) || photo('oe-studio.jpg');
        return <div key={p.id} className="card" style={{ display: 'flex', gap: 12, alignItems: 'center' }} data-testid={`product-${p.id}`}>
          <img src={img} alt="" style={{ width: 76, height: 76, objectFit: 'contain', background: '#f3f4f6', borderRadius: 10 }} />
          <div style={{ flex: 1, minWidth: 0, fontSize: 13, overflowWrap: 'anywhere' }}><b style={{ fontSize: 15 }}>{str(p.data.name)}</b><div>{fcfa(price)}</div>
            {p.data.daily_income != null && <div style={{ color: '#1f6fd0' }}>Revenu : {fcfa(num(p.data.daily_income))} / jour</div>}
            <div style={{ color: '#6b7280' }}>{str(p.data.duration_days)} jours</div></div>
          <button className="btn" style={{ minHeight: 36, padding: '0 14px', fontSize: 14 }} onClick={() => { setErr(''); setSel(p); }} data-testid={`button-detail-${p.id}`} title={can ? '' : 'Solde insuffisant'}>Acheter</button></div>; })}
    </div>
    {sel && <Modal onClose={() => { if (!mut.isPending) setSel(null); }} label="Confirmer l'achat">
      <div className="body" style={{ paddingTop: 20 }}>
        <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>Confirmer l'achat</h2>
        <p style={{ margin: '4px 0' }}><b>{str(sel.data.name)}</b></p>
        <p style={{ margin: '4px 0' }}>Prix : <b data-testid="text-confirm-price">{fcfa(num(sel.data.price))}</b></p>
        {sel.data.daily_income != null && <p style={{ margin: '4px 0' }}>Revenu : {fcfa(num(sel.data.daily_income))} par jour, premier versement 24 h après l'achat, pendant {str(sel.data.duration_days)} jours.</p>}
        <p style={{ margin: '4px 0' }}>Votre solde : {fcfa(a.balance)}</p>
        {short && <p className="err" role="alert" style={{ margin: '6px 0' }} data-testid="status-insufficient">Solde insuffisant : rechargez votre compte pour acheter ce produit.</p>}
        {err && <p className="err" role="alert" style={{ margin: '6px 0' }} data-testid="status-purchase-error">{err}</p>}
      </div>
      <div style={{ padding: '8px 16px 16px', display: 'grid', gap: 8 }}>
        <button className="btn full" onClick={buy} disabled={mut.isPending || short} data-testid="button-confirm-purchase">{mut.isPending ? 'Achat en cours…' : 'Confirmer l\'achat'}</button>
        {short && <Link href="/recharge" className="btn full wh" data-testid="link-recharge">Recharger</Link>}
        <button className="btn full wh" onClick={() => setSel(null)} disabled={mut.isPending} data-testid="button-cancel-purchase">Annuler</button>
      </div></Modal>}
  </Page>);
}

/* ---------- Bank / wallets ---------- */
const field = (label: string, children: React.ReactNode) => <div style={{ margin: '28px 0' }}><div style={{ fontSize: 19, marginBottom: 6 }}>* {label}</div>{children}</div>;
const confirmBtn = { background: '#fff', color: '#2c4a73', fontSize: 22, minHeight: 48, marginTop: 24 } as const;
export function Bank() {
  const qc = useQueryClient(); const a = useAccount();
  const q = useGetWallets(); const add = useCreateWallet(); const del = useDeleteWallet();
  const { q: cq, list } = useChannels(); const countries = useGetCountries();
  const c = countries.data?.find((x) => x.code === a.country); const prefix = dialCode(c?.code || a.country);
  const [ch, setCh] = useState(''); const [holder, setHolder] = useState(''); const [num, setNum] = useState(''); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault(); setErr(''); setOk('');
    const digits = num.replace(/\D/g, '');
    if (!ch) return setErr('Sélectionnez la banque ou l\'opérateur.');
    if (!holder.trim()) return setErr('Le nom du titulaire est requis.');
    if (!digits || (c?.length && digits.length !== c.length)) return setErr(`Saisissez un numéro de compte valide${c?.length ? ` de ${c.length} chiffres` : ''}.`);
    add.mutate({ data: { channel_id: ch, phone: `${prefix}${digits}`, holder: holder.trim() } }, { onSuccess: () => { setHolder(''); setNum(''); setOk('Compte enregistré.'); qc.invalidateQueries({ queryKey: getGetWalletsQueryKey() }); }, onError: (e2) => setErr(errMsg(e2)) });
  };
  const remove = (id: string) => { setErr(''); setOk(''); del.mutate({ id }, { onSuccess: () => { setOk('Compte supprimé.'); qc.invalidateQueries({ queryKey: getGetWalletsQueryKey() }); }, onError: (e2) => setErr(errMsg(e2)) }); };
  return (<Page title="Lier une carte bancaire" theme="slatebg" back="/my">
    <img src={photo('oe-dark.jpg')} alt="Écouteurs open-ear à clip noirs" style={{ width: '100%', height: 'clamp(150px,45vw,200px)', objectFit: 'cover', objectPosition: '50% 55%' }} />
    <form onSubmit={submit} style={{ padding: '10px 32px' }}>
      {field('Sélectionner la banque', <><label htmlFor="bank" className="sr-only">Banque</label>
        <select id="bank" className="under" value={ch} onChange={(e) => setCh(e.target.value)} data-testid="select-bank"><option value="">Veuillez sélectionner</option>{list.map((r) => <option key={r.id} value={r.id}>{str(r.data.operator)}</option>)}</select>
        {cq.isError && <p className="err" role="alert" style={{ margin: '6px 0' }}>Canaux indisponibles. <button type="button" onClick={() => cq.refetch()} style={{ color: 'inherit', textDecoration: 'underline', background: 'none', border: 0 }}>Réessayer</button></p>}
        {cq.isSuccess && list.length === 0 && <p style={{ fontSize: 13, opacity: .85 }} data-testid="status-no-channel">Aucun opérateur n'est actif pour votre pays.</p>}</>)}
      {field('Nom du titulaire', <><label htmlFor="holder" className="sr-only">Nom du titulaire</label><input id="holder" className="under" placeholder="Veuillez saisir le nom du titulaire" value={holder} onChange={(e) => setHolder(e.target.value)} autoComplete="off" data-testid="input-holder" /></>)}
      {field('Compte bancaire', <><label htmlFor="wphone" className="sr-only">Compte</label><input id="wphone" className="under" inputMode="numeric" placeholder="Veuillez saisir le numéro de compte" value={num} onChange={(e) => setNum(e.target.value)} autoComplete="off" data-testid="input-wallet-phone" /></>)}
      <button type="submit" disabled={add.isPending} className="btn full" style={confirmBtn} data-testid="button-confirm">{add.isPending ? 'Envoi…' : 'Confirmer'}</button>
    </form>
    {err && <p className="err" role="alert" style={{ color: '#ffd0c8', padding: '0 32px' }} data-testid="status-wallet-error">{err}</p>}
    {ok && <p role="status" style={{ padding: '0 32px' }} data-testid="status-wallet-ok">{ok}</p>}
    <div style={{ padding: '10px 32px' }}>
      {q.isLoading && <Loading />}
      {q.isError && <ErrorBox text={`Comptes indisponibles : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />}
      {q.isSuccess && q.data.length === 0 && <p style={{ opacity: .8 }} data-testid="text-no-wallet">Aucun compte enregistré.</p>}
      {q.data?.map((w) => <div key={w.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderTop: '1px solid #fff4' }} data-testid={`wallet-${w.id}`}><div>{w.operator}<br /><b>{w.phone}</b><br /><span style={{ fontSize: 13 }}>{w.holder}</span></div><button className="btn wh" disabled={del.isPending} onClick={() => remove(w.id)} data-testid={`button-delete-${w.id}`}>Supprimer</button></div>)}
    </div>
  </Page>);
}

/* ---------- Withdraw ---------- */
const MIN = 2300; const netOf = (g: number) => g - Math.floor((g * 20) / 100);
export function Withdraw() {
  const a = useAccount(); const qc = useQueryClient();
  const wq = useGetWallets(); const owned = useGetOwnedProducts({ query: { queryKey: getGetOwnedProductsQueryKey(), staleTime: 0, refetchOnMount: 'always' } });
  const mut = useRequestWithdrawal();
  const [wid, setWid] = useState(''); const [amt, setAmt] = useState(''); const [err, setErr] = useState(''); const [done, setDone] = useState<{ amount: number; net: number } | null>(null);
  useEffect(() => { if (!wid && wq.data?.length === 1) setWid(wq.data[0].id); }, [wq.data, wid]);
  const g = Number(amt) || 0; const net = netOf(g);
  const hasProduct = owned.data?.items.some((p) => new Date(p.created_at).getTime() + Number(p.snapshot.duration_days) * 86400000 > Date.now())
    || a.vip?.some((v) => !v.revoked_at && new Date(String(v.expires_at)).getTime() > Date.now());
  const blocked = a.blocked || a.banned || a.withdrawals_blocked;
  const msgs: string[] = [];
  if (!wid) msgs.push('Sélectionnez un compte de retrait.');
  if (g < MIN) msgs.push(`Le montant minimum est de ${fcfa(MIN)}.`);
  else if (g > a.balance) msgs.push('Solde insuffisant.');
  if (owned.isSuccess && !hasProduct) msgs.push('Un produit acheté encore valide ou un VIP administratif actif est nécessaire.');
  const can = msgs.length === 0 && !blocked && !mut.isPending && owned.isSuccess;
  const submit = (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (!can) return;
    const sig = `${wid}|${g}`;
    let client_request_id: string;
    try { client_request_id = idemId(a.id, 'withdraw', sig); } catch (e2) { return setErr((e2 as Error).message); }
    mut.mutate({ data: { client_request_id, wallet_id: wid, amount: g } }, {
      onSuccess: (r) => { clearIdem(a.id, 'withdraw', sig); setDone({ amount: r.amount, net: r.received_amount }); setAmt(''); refreshAll(qc); },
      onError: (e2) => setErr(`${errMsg(e2)} Vous pouvez réessayer : une même demande ne sera jamais débitée deux fois.`),
    });
  };
  return (<Page title="Retrait" back="/home" theme="grey">
    <div style={{ position: 'relative', margin: '0 12px', borderRadius: 10, overflow: 'hidden', height: 'clamp(170px,50vw,220px)' }}>
      <img src={photo('oe-studio.jpg')} alt="Écouteurs open-ear à clip et étui" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 60%' }} />
      <div style={{ position: 'absolute', top: 10, right: 12, textAlign: 'right', color: '#fff', background: '#16211fe6', padding: '8px 12px', borderRadius: 12 }}><div style={{ fontWeight: 700, fontSize: 13 }}>Solde du compte</div><div><span style={{ fontSize: 13 }}>FCFA </span><b style={{ fontSize: 28 }} data-testid="text-balance">{a.balance.toLocaleString('en-US')}</b></div></div>
    </div>
    {done && <div role="status" className="card" style={{ margin: '12px', borderLeft: '4px solid #e08a00' }} data-testid="status-withdraw-ok"><b>Demande de retrait enregistrée.</b><div style={{ fontSize: 13.5, marginTop: 4 }}>{fcfa(done.amount)} sont retenus sur votre solde. Après vérification, un administrateur enverra {fcfa(done.net)} sur votre compte. En cas de rejet, les fonds vous sont restitués.</div><Link href="/withdraw/history" style={{ textDecoration: 'underline', fontSize: 13 }}>Voir l'historique</Link></div>}
    <form onSubmit={submit} style={{ padding: '14px 16px' }}>
      <h3 style={{ margin: '4px 0 8px', fontSize: 17 }}>Compte de retrait</h3>
      <label htmlFor="wsel" className="sr-only">Compte de retrait</label>
      <select id="wsel" value={wid} onChange={(e) => setWid(e.target.value)} data-testid="select-wallet" style={{ width: '100%', padding: '14px 12px', borderRadius: 8, border: '1px solid #cfd2d8', background: '#fff', fontSize: 14, fontFamily: 'inherit' }}>
        <option value="">Sélectionnez le compte portefeuille de retrait</option>
        {wq.data?.map((w) => <option key={w.id} value={w.id}>{w.operator} - {w.phone} - {w.holder}</option>)}</select>
      {wq.isError && <ErrorBox text={`Comptes indisponibles : ${errMsg(wq.error)}`} onRetry={() => wq.refetch()} />}
      {wq.isSuccess && wq.data.length === 0 && <p style={{ fontSize: 13, color: '#555' }} data-testid="text-no-wallet">Aucun compte lié. <Link href="/bank" style={{ textDecoration: 'underline' }} data-testid="link-bank">Lier un compte</Link></p>}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 22 }}><h3 style={{ margin: 0, fontSize: 17 }}>Montant du retrait</h3><b style={{ fontSize: 13 }}>Frais : 20 %</b></div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 4px', borderBottom: '1px solid #cfd2d8' }}><span>FCFA</span>
        <label htmlFor="wamt" className="sr-only">Montant</label>
        <input id="wamt" inputMode="numeric" autoComplete="off" value={amt} onChange={(e) => setAmt(e.target.value.replace(/\D/g, '').slice(0, 9))} placeholder="Veuillez choisir le montant du retrait" style={{ flex: 1, minWidth: 0, border: 0, background: 'transparent', fontSize: 15, outline: 'none' }} data-testid="input-amount" /></div>
      <div style={{ fontSize: 13, marginTop: 14 }} data-testid="text-net">Montant reçu : FCFA {net.toLocaleString('en-US')}.00</div>
      {g > 0 && <div style={{ fontSize: 12.5, color: '#666' }}>Frais retenus : {fcfa(g - net)}</div>}
      <div style={{ textAlign: 'right', color: '#c77d3a', fontSize: 13 }}>( Minimum FCFA 2,300 )</div>
      {blocked && <p className="err" role="alert" style={{ margin: '8px 0' }} data-testid="status-blocked">Les retraits sont indisponibles pour ce compte.</p>}
      {(amt || wid) && msgs.length > 0 && <ul style={{ margin: '8px 0', paddingLeft: 18, fontSize: 13, color: '#a12a1c' }} data-testid="list-hints">{msgs.map((m) => <li key={m}>{m}</li>)}</ul>}
      {err && <p className="err" role="alert" style={{ margin: '8px 0' }} data-testid="status-withdraw-error">{err}</p>}
      <button type="submit" disabled={!can} className="btn full" style={{ background: '#e4001b', borderRadius: 4, minHeight: 46, fontSize: 15, marginTop: 16 }} data-testid="button-withdraw">{mut.isPending ? 'Envoi…' : "Retirer de l'argent maintenant"}</button>
      <Link href="/withdraw/history" className="btn full wh" style={{ marginTop: 10 }} data-testid="link-withdraw-history">Historique des retraits</Link>
      <h3 style={{ margin: '26px 0 8px', fontSize: 17, display: 'flex', alignItems: 'center', gap: 6 }}><Info size={16} />Instructions de retrait</h3>
      <ol style={{ paddingLeft: 18, fontSize: 13.5, lineHeight: 1.6, color: '#333', margin: 0 }}>
        <li>Le montant minimum de retrait est de 2 300 FCFA.</li>
        <li>Des frais de 20 % sont retenus, arrondis à l'entier inférieur. Le montant reçu correspond au montant demandé moins ces frais.</li>
        <li>Le montant demandé est retenu immédiatement sur votre solde ; le versement est effectué manuellement après vérification par un administrateur.</li>
        <li>Si la demande est rejetée, la totalité des fonds est restituée à votre solde.</li>
        <li>Un produit acheté encore valide ou un VIP administratif actif est nécessaire avant tout retrait.</li>
        <li>Horaires normaux : de 10 h à 18 h, heure de Casablanca (Africa/Casablanca), sauf ouverture ou fermeture exceptionnelle par l’administration.</li></ol>
    </form>
  </Page>);
}
