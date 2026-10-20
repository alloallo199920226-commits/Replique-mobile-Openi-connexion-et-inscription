import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowLeft } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { getGetTasksQueryKey, useClaimTask, useGetTasks } from '@workspace/api-client-react';
import { photo, useTitle } from '../lib/ui';
import { errMsg } from '../lib/api';
import { refreshAll } from '../lib/idem';
import './tasks.css';

type Tab = 'invite' | 'vip';
const COPY = {
  invite: { h: "Missions d’invitation", s: 'Un filleul direct compte après son premier achat VIP. Réclamez chaque récompense une seule fois.', unit: 'investisseurs' },
  vip: { h: 'Missions achats VIP', s: 'Achetez le VIP indiqué, puis réclamez son bonus une seule fois.', unit: 'achats' },
};

export function Tasks() {
  useTitle('Centre de missions');
  const qc = useQueryClient();
  const q = useGetTasks({ query: { queryKey: getGetTasksQueryKey(), staleTime: 0, refetchOnMount: 'always' } });
  const claimMutation = useClaimTask();
  const [tab, setTab] = useState<Tab>('invite');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const items = (q.data?.items ?? []).filter((t) => (t.unit.toLowerCase() === 'investors') === (tab === 'invite'));

  const claim = async (id: string) => {
    if (busy) return;
    setBusy(id); setErr('');
    try {
      const result = await claimMutation.mutateAsync({ taskId: id });
      qc.setQueryData(getGetTasksQueryKey(), result);
      await refreshAll(qc);
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(null); }
  };

  const word = tab === 'invite' ? ['Missions', 'd’invitation'] : ['Missions', 'achats VIP'];
  return (
    <div className="page nonav tkp">
      <header className="tkp-h">
        <span className="tkp-brand" data-testid="mission-brand"><img src={photo('ss-product.jpg')} alt="Écouteurs premium Openi Ear" width={56} height={48} /><span>Openi Ear</span></span>
        <Link href="/team" className="tkp-back" data-testid="link-back"><ArrowLeft size={16} />Équipe</Link>
      </header>
      <main className="tkp-w">
        <div className="tkp-eye">Openi Ear · Récompenses</div>
        <h1>{word[0]}<br /><em>{word[1]}</em></h1>
        <p className="tkp-sub">{COPY[tab].s}</p>
        <div className="tkp-tabs" role="tablist">
          {(['invite', 'vip'] as Tab[]).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setErr(''); }} data-testid={`tab-${k}`}>
              {k === 'invite' ? 'Invitations' : 'Achats VIP'}
            </button>
          ))}
        </div>
        <section className="tkp-tot">
          <span>Récompenses réclamées</span>
          <div><b data-testid="text-total">{q.data ? q.data.total.toLocaleString('en-US') : '-'}</b><small>FCFA</small></div>
        </section>
        {err && <p className="tkp-err" role="alert" data-testid="status-claim-error">{err}</p>}
        <div className="tkp-sec"><div><span>Votre parcours</span><h2>Les paliers</h2></div><i>{tab === 'invite' ? '01' : '02'}</i></div>
        {q.isLoading && <div role="status" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="skel" style={{ height: 150, borderRadius: 12, marginBottom: 12 }} />)}</div>}
        {q.isError && <div role="alert" className="tkp-err">Missions indisponibles : {errMsg(q.error)} <button onClick={() => q.refetch()} data-testid="button-retry">Réessayer</button></div>}
        {q.isSuccess && items.length === 0 && <p className="tkp-empty">Aucun palier disponible pour le moment.</p>}
        {items.map((t, i) => {
          const ready = !t.completed && t.current >= t.target;
          const pct = t.target > 0 ? Math.min(100, (t.current / t.target) * 100) : 0;
          return (
            <article className={`tkp-c${t.completed ? ' done' : ready ? ' ready' : ''}`} key={t.id} data-testid={`task-${t.id}`} style={{ animationDelay: `${i * 60}ms` }}>
              <div className="tkp-top"><b>{t.label}</b><div className="tkp-rw"><strong>{t.reward.toLocaleString('en-US')}</strong><small>FCFA</small></div></div>
              <div className="tkp-v">{tab === 'invite' ? 'Invitations validées' : 'Achats VIP validés'}</div>
              <div className="tkp-row"><span>Actuel <b data-testid={`current-${t.id}`}>{t.current}</b></span><span>Objectif <b>{t.target}</b></span></div>
              <div className="tkp-bar"><i style={{ transform: `scaleX(${pct / 100})` }} /></div>
              {t.completed
                ? <button className="tkp-b claimed" disabled data-testid={`state-${t.id}`}>Réclamée</button>
                : ready
                  ? <button className="tkp-b go" onClick={() => claim(t.id)} disabled={busy !== null} data-testid={`button-claim-${t.id}`}>{busy === t.id ? 'Réclamation…' : 'Réclamer'}</button>
                  : <button className="tkp-b" disabled data-testid={`state-${t.id}`}>En cours</button>}
            </article>
          );
        })}
        <footer className="tkp-f"><b>Openi Ear</b><p>Les récompenses sont attribuées une seule fois par palier.</p></footer>
      </main>
    </div>
  );
}
