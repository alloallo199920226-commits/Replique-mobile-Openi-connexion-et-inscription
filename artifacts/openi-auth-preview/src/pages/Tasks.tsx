import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowRight, Bell, ChevronLeft, ChevronRight, Crown, Eye, EyeOff, Gift, TrendingUp, User, Users, Wallet } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { getGetTasksQueryKey, useClaimTask, useGetTasks } from '@workspace/api-client-react';
import { BottomNav, photo, useTitle } from '../lib/ui';
import { errMsg, fcfa } from '../lib/api';
import { useAccount } from '../lib/session';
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
  const acct = useAccount();
  const q = useGetTasks({ query: { queryKey: getGetTasksQueryKey(), staleTime: 0, refetchOnMount: 'always' } });
  const claimMutation = useClaimTask();
  const [tab, setTab] = useState<Tab>('invite');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [hideMoney, setHideMoney] = useState(false);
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
  const pick = (k: Tab) => { setTab(k); setErr(''); };
  return (
    <div className="page tkp">
      <header className="tkp-h">
        <span className="tkp-brand" data-testid="mission-brand">
          <img src={photo('oe-mission-logo.png')} alt="" width={46} height={48} />
          <span><b>Openi <em>Ear</em></b><small>Écoute · Partage · Gagne</small></span>
        </span>
        <div className="tkp-ic">
          <Link href="/notifications" aria-label="Notifications" data-testid="link-notifications"><Bell size={20} /></Link>
          <Link href="/my" aria-label="Mon profil" data-testid="link-profile"><User size={20} /></Link>
        </div>
      </header>
      <main className="tkp-w">
        <section className="tkp-hero">
          <div>
            <div className="tkp-eye">Openi Ear · Récompenses</div>
            <h1>{word[0]}<br /><em>{word[1]}</em></h1>
            <p className="tkp-sub">{COPY[tab].s}</p>
          </div>
          <img src={photo('oe-mission-headphones.png')} alt="Casque audio premium Openi Ear" />
        </section>
        <section className="tkp-bal" aria-label="Solde et revenus">
          <div><span><Wallet size={16} />Solde du compte <button className="tkp-privacy" onClick={() => setHideMoney(!hideMoney)} aria-label={hideMoney ? 'Afficher les montants' : 'Masquer les montants'} aria-pressed={hideMoney}>{hideMoney ? <EyeOff size={13} /> : <Eye size={13} />}</button></span><b data-testid="text-balance">{hideMoney ? '••••••' : fcfa(acct?.balance)}</b><em className="g">Disponible</em></div>
          <div><span><TrendingUp size={16} />Revenus cumulés</span><b data-testid="text-income">{hideMoney ? '••••••' : fcfa(acct?.income)}</b><em className="o">Depuis l’inscription</em></div>
        </section>
        <div className="tkp-tabs" role="tablist">
          {(['invite', 'vip'] as Tab[]).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => pick(k)} data-testid={`tab-${k}`}>
              {k === 'invite' ? <Users size={18} /> : <Crown size={18} />}{k === 'invite' ? 'Invitations' : 'Achats VIP'}
            </button>
          ))}
        </div>
        <section className="tkp-tot">
          <span className="gi"><Gift size={26} /></span>
          <div><span>Récompenses réclamées</span><p><b data-testid="text-total">{q.data ? q.data.total.toLocaleString('en-US') : '-'}</b><small>FCFA</small></p></div>
          <Link href="/history" aria-label="Voir l’historique" data-testid="link-history"><ArrowRight size={18} /></Link>
        </section>
        {err && <p className="tkp-err" role="alert" data-testid="status-claim-error">{err}</p>}
        <div className="tkp-sec"><div><span>Votre parcours</span><h2>Les paliers</h2></div>
          <div className="tkp-pg"><i>{tab === 'invite' ? '01' : '02'}</i>
            <button onClick={() => pick('invite')} disabled={tab === 'invite'} aria-label="Missions d’invitation"><ChevronLeft size={16} /></button>
            <button onClick={() => pick('vip')} disabled={tab === 'vip'} aria-label="Missions achats VIP"><ChevronRight size={16} /></button>
          </div></div>
        {q.isLoading && <div role="status" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="skel" style={{ height: 84, borderRadius: 14, marginBottom: 10 }} />)}</div>}
        {q.isError && <div role="alert" className="tkp-err">Missions indisponibles : {errMsg(q.error)} <button onClick={() => q.refetch()} data-testid="button-retry">Réessayer</button></div>}
        {q.isSuccess && items.length === 0 && <p className="tkp-empty">Aucun palier disponible pour le moment.</p>}
        {items.map((t, i) => {
          const ready = !t.completed && t.current >= t.target;
          const pct = t.target > 0 ? Math.min(100, (t.current / t.target) * 100) : 0;
          return (
            <article className={`tkp-c${t.completed ? ' done' : ready ? ' ready' : ''}`} key={t.id} data-testid={`task-${t.id}`} style={{ animationDelay: `${i * 60}ms` }}>
              <span className="tkp-n">{i + 1}</span>
              <div className="tkp-m">
                <b>{t.label}</b>
                <div className="tkp-pr"><span className="tkp-chip">Objectif {t.target}</span><div className="tkp-bar"><i style={{ transform: `scaleX(${pct / 100})` }} /></div></div>
                <div className="tkp-l2"><small>Actuel <b data-testid={`current-${t.id}`}>{t.current}</b></small>
                  {t.completed
                    ? <button className="tkp-b claimed" disabled data-testid={`state-${t.id}`}>Réclamée</button>
                    : ready
                      ? <button className="tkp-b go" onClick={() => claim(t.id)} disabled={busy !== null} data-testid={`button-claim-${t.id}`}>{busy === t.id ? 'Réclamation…' : 'Réclamer'}</button>
                      : <button className="tkp-b" disabled data-testid={`state-${t.id}`}>En cours</button>}
                </div>
              </div>
              <div className="tkp-rw"><strong>{t.reward.toLocaleString('en-US')}</strong><small>FCFA</small></div>
            </article>
          );
        })}
        <footer className="tkp-f"><p>Les récompenses sont attribuées une seule fois par palier.</p></footer>
      </main>
      <BottomNav />
    </div>
  );
}
