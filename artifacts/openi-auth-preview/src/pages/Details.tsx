import { useState, type ReactNode } from 'react';
import { Link, useSearch } from 'wouter';
import { getGetOwnedProductsQueryKey, getGetTeamQueryKey, getGetTransactionHistoryQueryKey, useGetOwnedProducts, useGetTeam, useGetTransactionHistory } from '@workspace/api-client-react';
import { ErrorBox, Loading, Page, photo } from '../lib/ui';
import { ManualDepositList } from '../components/ManualDeposits';
import { dt, errMsg, fcfa, str } from '../lib/api';
import { historyPaymentReference } from '../lib/paymentReference';
import { athlonProductImage } from '../lib/athlonProductImage';
import { AthlonHistory, HistoryEmpty, HistoryError, HistoryPager, HistorySkeleton, StatusBadge, TransactionCard } from './AthlonHistory';

const FRESH = { staleTime: 15_000, refetchOnMount: 'always' as const };
const statusOf = (s: string, wd = false): [string, string] => {
  if (s === 'successful') return ['Succès', '#1f9d55'];
  if (['pending', 'processing', 'settling', 'otp_required'].includes(s)) return [wd ? 'Retrait en cours' : 'Recharge en cours', '#f5a623'];
  if (s === 'failed') return ['Échec', '#d64545'];
  return ['À vérifier', '#7a7f8a'];
};
const PAGE = 30;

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
  return <AthlonHistory title={title} back={dep ? '/recharge' : '/withdraw'} active={dep ? 'deposit' : 'withdrawal'}>
    {top && <div className="athh-manual">{top}</div>}
    {q.isLoading && <HistorySkeleton />}
    {q.isError && <HistoryError message={`Historique indisponible : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />}
    {q.data && <>
      {q.data.items.length === 0 && <HistoryEmpty>{dep ? 'Aucune recharge pour le moment.' : 'Aucun retrait pour le moment.'}</HistoryEmpty>}
      <div className="athh-tx-list">{q.data.items.map((e) => {
        const [label, color] = statusOf(e.status, !dep);
        const rows = [
          { label: 'Réf. commande', value: dep ? historyPaymentReference(e.reference, e.channel) : e.reference, icon: 'reference' as const },
          ...(dep ? [{ label: 'Canal', value: e.channel || '-', icon: 'channel' as const }] : []),
          ...(!dep ? [{ label: 'Montant reçu', value: e.received_amount == null ? '-' : fcfa(e.received_amount), icon: 'received' as const }] : []),
          { label: 'État', value: <StatusBadge label={label} color={color} />, icon: 'status' as const },
          { label: 'Temps', value: dt(e.created_at), icon: 'date' as const },
        ];
        return <TransactionCard key={e.id} id={String(e.id)} withdrawal={!dep} amount={fcfa(e.amount)} rows={rows} />;
      })}</div>
      <HistoryPager page={page} pages={Math.max(1, Math.ceil(q.data.total / PAGE))} busy={q.isPlaceholderData || q.isFetching} onPage={setPage} />
    </>}
  </AthlonHistory>;
}
export const RechargeHistory = () => <TxHistory kind="deposit" top={<ManualDepositList hideWhenEmpty heading="Mes demandes de dépôt manuel" />} />;
export const WithdrawHistory = () => <TxHistory kind="withdrawal" />;

export function ActiveProducts() {
  const q = useGetOwnedProducts({ query: { queryKey: getGetOwnedProductsQueryKey(), ...FRESH, refetchInterval: 15_000 } });
  const box = { flex: 1, minWidth: 0, borderRadius: 8, padding: '12px 14px', color: '#e2edf7', background: 'linear-gradient(120deg,#0b1f3a,#10305e 70%,#0d2a52)', border: '1px solid #22d3ee33', boxShadow: '0 4px 14px #0b1f3a14' } as const;
  return (<Page title="Mes produits" theme="" nav back="/products">
    <img src={photo('athlon-products-hero.webp')} alt="Coureuse participant à un marathon international" style={{ width: 'calc(100% - 12px)', margin: '0 6px', height: 'clamp(130px,42vw,200px)', objectFit: 'cover', objectPosition: '50% 22%', borderRadius: 4 }} />
    {q.isLoading && <Loading />}
    {q.isError && <ErrorBox text={`Produits indisponibles : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />}
    {q.data && <>
      <div style={{ display: 'flex', gap: 14, padding: '12px 8px' }}>
        <div style={box}><div style={{ fontSize: 14 }}>Produits détenus</div><b style={{ display: 'block', marginTop: 10, paddingLeft: 10, fontWeight: 600, color: '#67e8f9', overflowWrap: 'anywhere' }} data-testid="text-quantity">{q.data.quantity}</b></div>
        <div style={box}><div style={{ fontSize: 16 }}>Mes revenus</div><b style={{ display: 'block', marginTop: 10, paddingLeft: 10, fontWeight: 600, color: '#67e8f9', overflowWrap: 'anywhere' }} data-testid="text-income">{fcfa(q.data.income)}</b></div></div>
      {q.data.items.length === 0 && <p style={{ textAlign: 'center', color: '#777', padding: 24 }} data-testid="text-empty">Aucun produit pour le moment.</p>}
      {q.data.items.map((p) => { const s = p.snapshot as Record<string, unknown>; const daily = s.daily_income ?? s.daily_revenue; const dur = s.duration_days; const total = s.total_income ?? s.total_revenue; const m = (v: unknown) => (v == null || v === '' ? '-' : fcfa(Number(v)));
        return <div key={p.id} data-testid={`owned-${p.id}`} style={{ display: 'flex', gap: 12, padding: '14px 8px', borderBottom: '1px solid #eee' }}>
          <img src={athlonProductImage(s, photo(''))} alt={`Course à pied — ${str(s.name)}`} loading="lazy" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = photo('athlon-products-hero.webp'); }} style={{ width: 84, height: 84, objectFit: 'cover', background: '#f4f5f8', borderRadius: 12, flex: 'none' }} />
          <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', fontSize: 14, color: '#555', lineHeight: 2 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 8px', justifyContent: 'space-between', color: '#111' }}><b style={{ fontWeight: 600 }}>{str(s.name) || 'Produit'}</b>{p.source !== 'admin_grant' && <b style={{ color: '#2b3a5c' }}>{fcfa(p.amount)}</b>}</div>
            <div>Revenu quotidien : {m(daily)}</div>
            <div>Revenus perçus : {fcfa(p.income)}</div>
            <div>Revenu total prévu : {m(total ?? (daily != null && dur != null ? Number(daily) * Number(dur) : null))}</div>
            {p.expires_at && <div>Valable jusqu’au : {dt(p.expires_at)}</div>}
            <div>Période de validité : {dur == null ? '-' : `${str(dur)} jours`}</div>
            <div>Date d’activation : {dt(p.created_at)}</div></div></div>; })}</>}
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
