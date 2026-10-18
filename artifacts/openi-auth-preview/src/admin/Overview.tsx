import { getGetAdminSummaryQueryKey, useGetAdminSummary } from '@workspace/api-client-react';
import { fcfa } from '../lib/api';
import { Panel, QErr, Skel, n } from './shared';

export function Overview() {
  const q = useGetAdminSummary({ query: { queryKey: getGetAdminSummaryQueryKey() } });
  if (q.isLoading) return <Panel title="Résumé"><Skel /></Panel>;
  if (q.isError) return <Panel title="Résumé"><QErr e={q.error} retry={() => q.refetch()} /></Panel>;
  const d = q.data as Record<string, unknown>;
  const countries = (d.countries as { country: string; count: number }[]) || [];
  const disabled = (d.disabled as string[]) || [];
  return (
    <Panel title="Résumé">
      <div className="kp" data-testid="admin-summary">
        <div><b>{n(d.users)}</b>Utilisateurs</div><div><b>{fcfa(n(d.balances))}</b>Soldes</div><div><b>{fcfa(n(d.deposits))}</b>Dépôts</div><div><b>{n(d.pending_payments)}</b>Paiements en attente</div>
        <div><b>{d.sonar_configured ? 'Oui' : 'Non'}</b>Paiement mobile configuré</div></div>
      <h3 style={{ marginTop: 14 }}>Utilisateurs par pays</h3>
      {countries.length === 0 ? <p>Aucun utilisateur.</p> : <table><tbody>{countries.map((c) => <tr key={c.country}><td>{c.country}</td><td>{c.count}</td></tr>)}</tbody></table>}
      <h3 style={{ marginTop: 14 }}>Fonctions désactivées</h3>
      <p>{disabled.length ? disabled.join(', ') : 'Aucune information.'}</p>
    </Panel>
  );
}
