import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getGetAdminResourcesQueryKey, getGetAdminUserQueryKey, useAssignAdminVip, useCreateAdminAdjustment, useGetAdminResources, useGetAdminUser, useRevokeAdminVip, useUpdateAdminUser, type Account, type LedgerEntry, type PaymentRequest } from '@workspace/api-client-react';
import { apiGet, dt, fcfa, str, uuid, useDebounced } from '../lib/api';
import { FlashMsg, flashErr, Panel, QErr, Skel, type Flash } from './shared';

export function Users() {
  const [q, setQ] = useState(''); const [page, setPage] = useState(1); const [sel, setSel] = useState<string | null>(null);
  const dq = useDebounced(q);
  const res = useQuery({ queryKey: ['/api/admin/users', dq, page], queryFn: () => apiGet<{ items: Account[]; total: number; page: number }>(`/admin/users?q=${encodeURIComponent(dq)}&page=${page}`), placeholderData: (p) => p });
  const pages = Math.max(1, Math.ceil((res.data?.total || 0) / 30));
  if (sel) return <UserDetail id={sel} onBack={() => setSel(null)} />;
  return (
    <Panel title="Utilisateurs">
      <label style={{ maxWidth: 360, marginBottom: 10 }}>Recherche (téléphone)<input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} data-testid="admin-user-search" /></label>
      {res.isLoading && <Skel />}
      {res.isError && <QErr e={res.error} retry={() => res.refetch()} />}
      {res.data && <><table data-testid="admin-users"><thead><tr><th>Téléphone</th><th>Pays</th><th>Solde</th><th>État</th><th /></tr></thead><tbody>
        {res.data.items.length === 0 && <tr><td colSpan={5}>Aucun utilisateur.</td></tr>}
        {res.data.items.map((u) => <tr key={u.id}><td>{u.phone}</td><td>{u.country}</td><td>{fcfa(u.balance)}</td><td>{[u.banned && 'banni', u.blocked && 'bloqué', u.withdrawals_blocked && 'retraits bloqués'].filter(Boolean).join(', ') || 'normal'}</td><td><button className="b l" onClick={() => setSel(u.id)} data-testid={`admin-user-${u.id}`}>Ouvrir</button></td></tr>)}</tbody></table>
        <div className="row" style={{ marginTop: 10 }}><button className="b l" disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédent</button><span>{page} / {pages} ({res.data.total})</span><button className="b l" disabled={page >= pages} onClick={() => setPage(page + 1)}>Suivant</button></div></>}
    </Panel>
  );
}
type Detail = { user: Account; activity: LedgerEntry[]; payments: PaymentRequest[]; vip: Record<string, unknown>[] };
function UserDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const qc = useQueryClient();
  const q = useGetAdminUser(id, { query: { queryKey: getGetAdminUserQueryKey(id) } });
  const products = useGetAdminResources('products', { query: { queryKey: getGetAdminResourcesQueryKey('products') } });
  const flags = useUpdateAdminUser(); const adj = useCreateAdminAdjustment(); const assign = useAssignAdminVip(); const revoke = useRevokeAdminVip();
  const [f, setF] = useState<Flash>(null); const [amount, setAmount] = useState(''); const [dir, setDir] = useState<'credit' | 'debit'>('credit'); const [pid, setPid] = useState('');
  const [opAdj, setOpAdj] = useState(uuid); const [opVip, setOpVip] = useState(uuid);
  const refresh = () => { qc.invalidateQueries({ queryKey: getGetAdminUserQueryKey(id) }); qc.invalidateQueries({ queryKey: ['/api/admin/users'] }); };
  if (q.isLoading) return <Panel><Skel /></Panel>;
  if (q.isError || !q.data) return <Panel><QErr e={q.error} retry={() => q.refetch()} /><button className="b l" onClick={onBack}>Retour</button></Panel>;
  const d = q.data as unknown as Detail; const u = d.user;
  const setFlag = (k: 'blocked' | 'banned' | 'withdrawals_blocked') => flags.mutate({ id, data: { [k]: !u[k] } }, { onSuccess: () => { setF({ ok: true, t: 'Indicateur mis à jour.' }); refresh(); }, onError: (e) => setF(flashErr(e)) });
  const doAdj = (e: FormEvent) => { e.preventDefault(); setF(null);
    if (!window.confirm(`${dir === 'credit' ? 'Créditer' : 'Débiter'} ${amount} FCFA ?`)) return;
    adj.mutate({ data: { user_id: id, amount: Number(amount), direction: dir, operation_id: opAdj } }, { onSuccess: () => { setF({ ok: true, t: 'Ajustement enregistré.' }); setAmount(''); setOpAdj(uuid()); refresh(); }, onError: (er) => setF(flashErr(er)) }); };
  const doVip = (e: FormEvent) => { e.preventDefault(); setF(null);
    assign.mutate({ data: { user_id: id, product_id: pid, operation_id: opVip } }, { onSuccess: () => { setF({ ok: true, t: 'VIP gratuit attribué (aucun effet financier).' }); setPid(''); setOpVip(uuid()); refresh(); }, onError: (er) => setF(flashErr(er)) }); };
  const doRevoke = (vid: string) => { if (!window.confirm('Révoquer ce VIP ?')) return; revoke.mutate({ id: vid }, { onSuccess: () => { setF({ ok: true, t: 'VIP révoqué.' }); refresh(); }, onError: (er) => setF(flashErr(er)) }); };
  const flagBtn = (k: 'blocked' | 'banned' | 'withdrawals_blocked', l: string) => <button className={`b ${u[k] ? 'd' : 'l'}`} disabled={flags.isPending} onClick={() => setFlag(k)} data-testid={`flag-${k}`}>{u[k] ? `Lever : ${l}` : l}</button>;
  return (
    <>
      <Panel title={`Utilisateur ${u.phone}`}>
        <div className="row" style={{ marginBottom: 8 }}><button className="b l" onClick={onBack} data-testid="admin-user-back">Retour</button></div>
        <FlashMsg f={f} />
        <div className="kp"><div><b>{fcfa(u.balance)}</b>Solde</div><div><b>{fcfa(u.income)}</b>Revenus</div><div><b>{fcfa(u.withdrawn)}</b>Retiré</div><div><b>{u.country}</b>Pays - code {u.referral_code}</div></div>
        <div className="row" style={{ marginTop: 12 }}>{flagBtn('blocked', 'Bloquer')}{flagBtn('banned', 'Bannir')}{flagBtn('withdrawals_blocked', 'Bloquer les retraits')}</div>
      </Panel>
      <Panel title="Ajustement de solde">
        <form onSubmit={doAdj} className="fg"><label>Montant<input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} data-testid="adj-amount" /></label>
          <label>Sens<select value={dir} onChange={(e) => setDir(e.target.value as 'credit' | 'debit')}><option value="credit">Crédit</option><option value="debit">Débit</option></select></label>
          <div><button className="b" disabled={!Number(amount) || adj.isPending} data-testid="adj-submit">Appliquer</button></div></form>
      </Panel>
      <Panel title="VIP gratuit">
        <form onSubmit={doVip} className="fg"><label>Produit<select value={pid} onChange={(e) => setPid(e.target.value)} data-testid="vip-product"><option value="">Choisir</option>{(products.data || []).filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{str(p.data.name)}</option>)}</select></label>
          <div><button className="b" disabled={!pid || assign.isPending} data-testid="vip-assign">Attribuer</button></div></form>
        {d.vip.length === 0 ? <p>Aucun VIP.</p> : <table><tbody>{d.vip.map((v, i) => <tr key={String(v.id ?? i)}><td>{str((v.snapshot as Record<string, unknown> | undefined)?.name ?? v.name ?? v.product_id)}</td><td>{v.expires_at ? `Expire le ${dt(String(v.expires_at))}` : ''}</td><td><button className="b d" disabled={revoke.isPending || !v.id} onClick={() => doRevoke(String(v.id))}>Révoquer</button></td></tr>)}</tbody></table>}
      </Panel>
      <Panel title="Activité">
        <table><tbody>{d.activity.length === 0 && <tr><td>Aucune activité.</td></tr>}{d.activity.map((a) => <tr key={a.id}><td>{dt(a.created_at)}</td><td>{a.label}</td><td>{fcfa(a.amount)}</td></tr>)}</tbody></table>
      </Panel>
      <Panel title="Demandes de paiement">
        <table><tbody>{d.payments.length === 0 && <tr><td>Aucune demande.</td></tr>}{d.payments.map((p) => <tr key={p.id}><td>{dt(p.created_at)}</td><td>{fcfa(p.amount)}</td><td>{p.operator}</td><td>{p.status}</td><td>{p.credited_at ? `Crédité ${dt(p.credited_at)}` : 'Non crédité'}</td></tr>)}</tbody></table>
      </Panel>
    </>
  );
}
