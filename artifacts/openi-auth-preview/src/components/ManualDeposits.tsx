import { getGetManualDepositsQueryKey, useGetManualDeposits } from '@workspace/api-client-react';
import { dt, errMsg, fcfa, str } from '../lib/api';
import { ErrorBox, Loading } from '../lib/ui';

export const depStatus = (s: string): [string, string] => s === 'successful' ? ['Crédité', '#1f9d55'] : s === 'rejected' ? ['Rejeté', '#d64545'] : ['En attente de vérification', '#e08a00'];
export function ManualDepositList({ limit }: { limit?: number }) {
  const q = useGetManualDeposits({ query: { queryKey: getGetManualDepositsQueryKey(), staleTime: 0, refetchOnMount: 'always', refetchInterval: (qq) => ((qq.state.data as { status: string }[] | undefined) || []).some((d) => d.status === 'pending') ? 10_000 : false } });
  if (q.isLoading) return <Loading />;
  if (q.isError) return <ErrorBox text={`Demandes indisponibles : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />;
  const rows = [...(q.data || [])].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
  if (!rows.length) return <p style={{ textAlign: 'center', color: '#777', fontSize: 13 }} data-testid="text-no-deposit-request">Aucune demande de dépôt manuel.</p>;
  return <div style={{ display: 'grid', gap: 8 }} data-testid="list-manual-deposits">{rows.map((d) => { const [l, c] = depStatus(d.status); const op = str((d.snapshot as Record<string, unknown>)?.operator);
    return <div key={d.id} className="card" style={{ fontSize: 13.5 }} data-testid={`manual-deposit-${d.id}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}><b>{fcfa(d.amount)}</b><b style={{ color: c }} data-testid={`status-deposit-${d.id}`}>{l}</b></div>
      <div style={{ color: '#666', marginTop: 4 }}>{op && `${op} - `}Réf. {d.receipt_reference}</div>
      <div style={{ color: '#888' }}>{dt(d.created_at)}</div>
      {d.status === 'rejected' && d.note && <div style={{ color: '#a12a1c', marginTop: 4 }}>Motif : {d.note}</div>}
    </div>; })}</div>;
}
