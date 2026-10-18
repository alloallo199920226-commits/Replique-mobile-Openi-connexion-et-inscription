import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiGet, dt } from '../lib/api';
import { Panel, QErr, Skel } from './shared';

type Item = { id: string; action: string; target: string; detail: unknown; created_at: string };
export function Audit() {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ['/api/admin/audit', page], queryFn: () => apiGet<{ items: Item[]; total: number; page: number }>(`/admin/audit?page=${page}`), placeholderData: (p) => p });
  const pages = Math.max(1, Math.ceil((q.data?.total || 0) / 30));
  return (
    <Panel title="Journal d'audit">
      {q.isLoading && <Skel />}
      {q.isError && <QErr e={q.error} retry={() => q.refetch()} />}
      {q.data && <><table data-testid="admin-audit"><thead><tr><th>Date</th><th>Action</th><th>Cible</th><th>Détail</th></tr></thead><tbody>
        {q.data.items.length === 0 && <tr><td colSpan={4}>Aucune entrée.</td></tr>}
        {q.data.items.map((a) => <tr key={a.id}><td>{dt(a.created_at)}</td><td>{a.action}</td><td>{a.target}</td><td>{typeof a.detail === 'string' ? a.detail : JSON.stringify(a.detail)}</td></tr>)}</tbody></table>
        <div className="row" style={{ marginTop: 10 }}><button className="b l" disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédent</button><span>{page} / {pages}</span><button className="b l" disabled={page >= pages} onClick={() => setPage(page + 1)}>Suivant</button></div></>}
    </Panel>
  );
}
