import { useState, type ReactNode } from 'react';
import { Link, useSearch } from 'wouter';
import { getGetOwnedProductsQueryKey, getGetTeamQueryKey, getGetTransactionHistoryQueryKey, useGetOwnedProducts, useGetTeam, useGetTransactionHistory } from '@workspace/api-client-react';
import { ErrorBox, Loading, Page, photo } from '../lib/ui';
import { ManualDepositList } from '../components/ManualDeposits';
import { dt, errMsg, fcfa, str } from '../lib/api';
import { historyPaymentReference } from '../lib/paymentReference';
import { productImage } from '../lib/productImage';

const FRESH = { staleTime: 15_000, refetchOnMount: 'always' as const };
const statusOf = (s: string, wd = false): [string, string] => {
  if (s === 'successful') return ['Succès', '#1f9d55'];
  if (['pending', 'processing', 'settling', 'otp_required'].includes(s)) return [wd ? 'Retrait en cours' : 'Recharge en cours', '#f5a623'];
  if (s === 'failed') return ['Échec', '#d64545'];
  return ['À vérifier', '#7a7f8a'];
};
const PAGE = 30;
const rowSt = { display: 'flex', justifyContent: 'space-between', gap: 12, padding: '9px 12px', borderTop: '1px solid #555', fontSize: 14, color: '#222' } as const;

function Tabs({ items }: { items: [string, string, boolean][] }) {
  return <div role="tablist" style={{ display: 'flex', margin: '0 12px 10px', border: '1px solid #111' }}>{items.map(([h, l, on]) => <Link key={h} href={h} role="tab" aria-selected={on} data-testid={`tab-${h.slice(1).replace('/', '-')}`} style={{ flex: 1, textAlign: 'center', padding: '9px 4px', fontSize: 13, textDecoration: 'none', background: on ? '#111' : '#fff', color: on ? '#fff' : '#222', fontWeight: on ? 700 : 400 }}>{l}</Link>)}</div>;
}
function Pager({ page, set, total, busy }: { page: number; set: (n: number) => void; total: number; busy?: boolean }) {
  const next = page * PAGE < total;
  return <div style={{ textAlign: 'center', margin: '12px 0', color: '#999', fontSize: 13 }}>
    {(page > 1 || next) && <div style={{ display: 'flex', justifyContent: 'center', gap: 12, alignItems: 'center', marginBottom: 8 }}>
      <button className="btn wh" disabled={busy || page <= 1} onClick={() => set(page - 1)} data-testid="button-prev">Précédent</button><span style={{ color: '#444' }}>{page}</span>
      <button className="btn wh" disabled={busy || !next} onClick={() => set(page + 1)} data-testid="button-next">Suivant</button></div>}
    {!next && !busy && 'Plus aucune donnée'}</div>;
}

function TxHistory({ kind, top }: { kind: 'deposit' | 'withdrawal'; top?: ReactNode }) {
  const [page, setPage] = useState(1);
  const params = { kind, page };
  const q = useGetTransactionHistory(params, { query: { queryKey: getGetTransactionHistoryQueryKey(params), ...FRESH, placeholderData: (p) => p } });
  const dep = kind === 'deposit';
  const title = dep ? 'Historique de recharge' : 'Historique des retraits';
  return (<Page title={title} theme="grey cen" back={dep ? '/recharge' : '/withdraw'}>
    <Tabs items={[['/recharge/history', 'Recharges', dep], ['/withdraw/history', 'Retraits', !dep], ['/history', 'Solde', false]]} />
    {top}
    {q.isLoading && <Loading />}
    {q.isError && <ErrorBox text={`Historique indisponible : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />}
    {q.data && <div style={{ padding: '0 12px' }}>
      {q.data.items.length === 0 && <p style={{ textAlign: 'center', color: '#777', padding: '30px 0 8px' }} data-testid="text-empty">{dep ? 'Aucune recharge pour le moment.' : 'Aucun retrait pour le moment.'}</p>}
      {q.data.items.map((e) => { const [sl, sc] = statusOf(e.status, !dep);
        const rows: [string, ReactNode][] = [['Réf. commande', dep ? historyPaymentReference(e.reference, e.channel) : e.reference], ...(dep ? [['Canal', e.channel || '-'] as [string, ReactNode]] : []), ...(dep ? [] : [['Montant reçu', e.received_amount == null ? '-' : fcfa(e.received_amount)] as [string, ReactNode]]), ['État', <span style={{ color: sc }}>{sl}</span>], ['Temps', dt(e.created_at)]];
        return <div key={e.id} data-testid={`tx-${e.id}`} style={{ border: '1px solid #555', borderRadius: 6, background: '#fff', marginBottom: 10, overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 12px', fontWeight: 700, fontSize: 15, borderBottom: '1px dotted #555' }}><span>{dep ? 'Ordre de dépôt' : 'Ordre de retrait'}</span><span>{fcfa(e.amount)}</span></div>
          {rows.map(([l, v]) => <div key={l} style={rowSt}><span>{l}</span><span style={{ textAlign: 'right', wordBreak: 'break-all' }}>{v}</span></div>)}</div>; })}
      <Pager page={page} set={setPage} total={q.data.total} busy={q.isPlaceholderData || q.isFetching} /></div>}
  </Page>);
}
export const RechargeHistory = () => <TxHistory kind="deposit" top={<div style={{ padding: '0 12px 12px' }}><ManualDepositList hideWhenEmpty heading="Mes demandes de dépôt manuel" /></div>} />;
export const WithdrawHistory = () => <TxHistory kind="withdrawal" />;

export function ActiveProducts() {
  const q = useGetOwnedProducts({ query: { queryKey: getGetOwnedProductsQueryKey(), ...FRESH, refetchInterval: 15_000 } });
  const box = { flex: 1, minWidth: 0, borderRadius: 8, padding: '12px 14px', color: '#e2edf7', background: 'linear-gradient(120deg,#0b1f3a,#10305e 70%,#0d2a52)', border: '1px solid #22d3ee33', boxShadow: '0 4px 14px #0b1f3a14' } as const;
  return (<Page title="Mes produits" theme="" nav back="/products">
    <img src={photo('oe-studio.jpg')} alt="Écouteurs open-ear à clip Open-Ear" style={{ width: 'calc(100% - 12px)', margin: '0 6px', height: 'clamp(130px,42vw,200px)', objectFit: 'cover', borderRadius: 4 }} />
    {q.isLoading && <Loading />}
    {q.isError && <ErrorBox text={`Produits indisponibles : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />}
    {q.data && <>
      <div style={{ display: 'flex', gap: 14, padding: '12px 8px' }}>
        <div style={box}><div style={{ fontSize: 14 }}>Produits détenus</div><b style={{ display: 'block', marginTop: 10, paddingLeft: 10, fontWeight: 600, color: '#67e8f9', overflowWrap: 'anywhere' }} data-testid="text-quantity">{q.data.quantity}</b></div>
        <div style={box}><div style={{ fontSize: 16 }}>Mes revenus</div><b style={{ display: 'block', marginTop: 10, paddingLeft: 10, fontWeight: 600, color: '#67e8f9', overflowWrap: 'anywhere' }} data-testid="text-income">{fcfa(q.data.income)}</b></div></div>
      {q.data.items.length === 0 && <p style={{ textAlign: 'center', color: '#777', padding: 24 }} data-testid="text-empty">Aucun produit acheté ou attribué pour le moment.</p>}
      {q.data.items.map((p) => { const s = p.snapshot as Record<string, unknown>; const daily = s.daily_income ?? s.daily_revenue; const dur = s.duration_days; const total = s.total_income ?? s.total_revenue; const m = (v: unknown) => (v == null || v === '' ? '-' : fcfa(Number(v)));
        return <div key={p.id} data-testid={`owned-${p.id}`} style={{ display: 'flex', gap: 12, padding: '14px 8px', borderBottom: '1px solid #eee' }}>
          <img src={productImage(s, photo(''))} alt={`Écouteurs open-ear — ${str(s.name)}`} loading="lazy" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = productImage(s, photo(''), false); }} style={{ width: 84, height: 84, objectFit: 'contain', background: '#f4f5f8', borderRadius: 12, flex: 'none' }} />
          <div style={{ flex: 1, fontSize: 14, color: '#555', lineHeight: 2 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#111' }}><b style={{ fontWeight: 600 }}>{str(s.name) || 'Produit'}</b><b style={{ color: '#2b3a5c' }}>{fcfa(p.amount)}</b></div>
            {p.source === 'admin_grant' ? <>
              <div style={{ color: '#087e91' }}>Attribué par l’administration</div>
              <div>Accès VIP — sans revenu quotidien</div>
              {p.expires_at && <div>Valable jusqu’au : {dt(p.expires_at)}</div>}
            </> : <>
              <div>Revenu quotidien : {m(daily)}</div>
              <div>Revenu total : {m(total)}</div>
            </>}
            <div>Période de validité : {dur == null ? '-' : `${str(dur)} jours`}</div>
            <div>{p.source === 'admin_grant' ? 'Date d’attribution' : "Heure d'achat"} : {dt(p.created_at)}</div></div></div>; })}</>}
    <p style={{ textAlign: 'center', fontSize: 13, margin: 12 }}><Link href="/products" data-testid="link-products" style={{ textDecoration: 'underline' }}>Retour aux produits</Link></p>
  </Page>);
}

export function TeamDetails() {
  const q = useGetTeam({ query: { queryKey: getGetTeamQueryKey(), ...FRESH } });
  const qs = Number(new URLSearchParams(useSearch()).get('level'));
  const [lv, setLv] = useState([1, 2, 3].includes(qs) ? qs : 1);
  const [pg, setPg] = useState(1);
  const SIZE = PAGE;
  const levels = q.data?.levels ?? [];
  const cur = levels.find((l) => l.level === lv) ?? levels[0];
  return (<Page title="Mon équipe" theme="cen" back="/team">
    {q.isLoading && <Loading />}
    {q.isError && <ErrorBox text={`Équipe indisponible : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />}
    {cur && <>
      <div role="tablist" style={{ display: 'flex', borderBottom: '1px solid #e5e5e5' }}>{levels.map((l) => { const on = l.level === cur.level;
        return <button key={l.level} role="tab" aria-selected={on} onClick={() => { setLv(l.level); setPg(1); }} data-testid={`tab-level-${l.level}`} style={{ flex: 1, background: 'none', border: 0, borderBottom: on ? '1px solid #111' : '1px solid transparent', padding: '12px 4px', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, color: '#111' }}>
          <div style={{ fontSize: 15, marginBottom: 6 }} data-testid={`text-deposits-${l.level}`}>{fcfa(l.members.reduce((a, m) => a + (Number(m.deposit_amount) || 0), 0))}</div>Niveau {l.level}({l.count})</button>; })}</div>
      {cur.members.length === 0 && <p style={{ textAlign: 'center', color: '#777', padding: 30 }} data-testid="text-empty">Aucun membre à ce niveau.</p>}
      {cur.members.slice((pg - 1) * SIZE, pg * SIZE).map((m, i) => { const dep = m.deposit_amount;
        return <div key={i} data-testid={`member-${cur.level}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 20px', borderBottom: '1px solid #eee' }}>
          <img src={photo('openi-gold-logo.png')} alt="Openi" width={36} height={36} style={{ borderRadius: '50%', objectFit: 'cover', flex: 'none' }} />
          <div style={{ flex: 1 }}><b style={{ fontWeight: 600 }}>{str(m.phone)}</b><div style={{ fontSize: 12.5, color: '#888', marginTop: 3 }}>{dt(str(m.created_at))}</div></div>
          <b style={{ fontSize: 14 }}>{dep == null ? '-' : Number(dep).toLocaleString('en-US')}</b></div>; })}
      <Pager page={pg} set={setPg} total={cur.members.length} />
    </>}
  </Page>);
}
