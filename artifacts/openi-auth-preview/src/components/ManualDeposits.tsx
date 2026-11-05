import { manualDepositReference } from '../lib/manualDepositReference';
import { getGetManualDepositsQueryKey, useGetManualDeposits } from '@workspace/api-client-react';
import { dt, errMsg, fcfa, str } from '../lib/api';
import { ErrorBox, Loading } from '../lib/ui';
import { DICT, type PayLang } from '../lib/payI18n';

export const depStatus = (s: string): [string, string] => s === 'successful' ? ['Crédité', '#1f9d55'] : s === 'rejected' ? ['Rejeté', '#d64545'] : ['En attente de vérification', '#e08a00'];
export const depStatusL = (s: string, lang: PayLang = 'fr'): [string, string] => { const t = DICT[lang]; return s === 'successful' ? [t.stOk, '#1f9d55'] : s === 'rejected' ? [t.stNo, '#d64545'] : [t.stWait, '#e08a00']; };
export function ManualDepositList({ limit, lang = 'fr', hideWhenEmpty = false, heading }: { limit?: number; lang?: PayLang; hideWhenEmpty?: boolean; heading?: string }) {
  const t = DICT[lang];
  const q = useGetManualDeposits({ query: { queryKey: getGetManualDepositsQueryKey(), staleTime: 0, refetchOnMount: 'always', refetchInterval: (qq) => ((qq.state.data as { status: string }[] | undefined) || []).some((d) => d.status === 'pending') ? 10_000 : false } });
  if (q.isLoading) return hideWhenEmpty ? null : <Loading label={t.loading} />;
  if (q.isError) return <ErrorBox text={`${t.reqDown} : ${errMsg(q.error)}`} retryLabel={t.retry} onRetry={() => q.refetch()} />;
  const rows = [...(q.data || [])].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
  if (!rows.length) return hideWhenEmpty ? null : <p style={{ textAlign: 'center', color: '#777', fontSize: 13 }} data-testid="text-no-deposit-request">{t.noReq}</p>;
  return <div style={{ display: 'grid', gap: 8 }} data-testid="list-manual-deposits">
    {heading && <h3 style={{ fontSize: 14, margin: '4px 0 8px' }}>{heading}</h3>}
    {rows.map((d) => { const [l, c] = depStatusL(d.status, lang); const op = str((d.snapshot as Record<string, unknown>)?.operator);
    return <div key={d.id} className="card" style={{ fontSize: 13.5 }} data-testid={`manual-deposit-${d.id}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}><b>{fcfa(d.amount)}</b><b style={{ color: c }} data-testid={`status-deposit-${d.id}`}>{l}</b></div>
      <div style={{ color: '#666', marginTop: 4 }}>{op && `${op} - `}{t.ref} {manualDepositReference(d)}</div>
      <div style={{ color: '#888' }}>{dt(d.created_at)}</div>
      {d.status === 'rejected' && d.note && <div style={{ color: '#a12a1c', marginTop: 4 }}>{t.reason} : {d.note}</div>}
    </div>; })}</div>;
}
