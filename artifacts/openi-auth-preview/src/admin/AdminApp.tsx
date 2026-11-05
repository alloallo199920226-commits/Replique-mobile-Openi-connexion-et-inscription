import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getGetAdminSessionQueryKey, useGetAdminSession, useLoginAdmin, useLogoutAdmin } from '@workspace/api-client-react';
import { errStatus } from '../lib/api';
import { useTitle } from '../lib/ui';
import { FlashMsg, flashErr, type Flash } from './shared';
import { Overview } from './Overview';
import { Users } from './Users';
import { ResourceManager } from './Resources';
import { Deposits } from './Deposits';
import { Audit } from './Audit';
import { Finance } from './Finance';

const TABS = ['Résumé', 'Utilisateurs', 'Produits', 'Canaux', 'Annonces', 'Cadeaux', 'Contenus', 'Finance', 'Dépôt manuel', 'Audit'] as const;
export default function AdminApp() {
  useTitle('Administration');
  const qc = useQueryClient();
  const s = useGetAdminSession({ query: { retry: false, refetchOnWindowFocus: false, queryKey: getGetAdminSessionQueryKey() } });
  const login = useLoginAdmin(); const logout = useLogoutAdmin();
  const [pw, setPw] = useState(''); const [f, setF] = useState<Flash>(null); const [tab, setTab] = useState<(typeof TABS)[number]>('Résumé');
  const st = s.error ? errStatus(s.error) : 0;
  const submit = (e: FormEvent) => {
    e.preventDefault(); setF(null);
    login.mutate({ data: { password: pw } }, { onSuccess: () => { setPw(''); qc.invalidateQueries({ queryKey: getGetAdminSessionQueryKey() }); }, onError: (er) => { setPw(''); setF(flashErr(er)); } });
  };
  const out = () => logout.mutate(undefined, { onSuccess: () => { qc.removeQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('/api/admin') }); qc.setQueryData(getGetAdminSessionQueryKey(), undefined); qc.invalidateQueries({ queryKey: getGetAdminSessionQueryKey() }); }, onError: (er) => setF(flashErr(er)) });
  if (s.isLoading) return <div className="adm"><main><div className="pn"><div className="skel" style={{ height: 80 }} /></div></main></div>;
  if (!s.data) {
    if (s.error && st !== 401 && st !== 503) return <div className="adm"><main><div className="pn msg e" role="alert">Session indisponible. <button className="b l" onClick={() => s.refetch()}>Réessayer</button></div></main></div>;
    return (
      <div className="adm"><main style={{ maxWidth: 420, paddingTop: 80 }}>
        <form className="pn" onSubmit={submit} style={{ display: 'grid', gap: 12 }} aria-label="Connexion administrateur">
          <h2>Console d'administration ATHLON WORLD</h2>
          {st === 503 && <div role="alert" className="msg e" data-testid="admin-setup">Console non configurée : aucun secret d'administration n'est défini côté serveur. Configurez-le puis rechargez. Aucun accès alternatif n'existe.</div>}
          <FlashMsg f={f} />
          <label>Mot de passe administrateur<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" data-testid="admin-password" /></label>
          <button className="b" disabled={login.isPending || !pw} data-testid="admin-login">{login.isPending ? 'Connexion…' : 'Se connecter'}</button>
        </form></main></div>
    );
  }
  return (
    <div className="adm">
      <div className="top"><b>ATHLON WORLD - Administration</b><button className="b l" onClick={out} disabled={logout.isPending} data-testid="admin-logout">Déconnexion</button></div>
      <div className="tabsb" role="tablist">{TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} data-testid={`admin-tab-${t}`}>{t}</button>)}</div>
      <main>
        {tab === 'Résumé' && <Overview />}
        {tab === 'Utilisateurs' && <Users />}
        {tab === 'Produits' && <ResourceManager kind="products" title="Produits" />}
        {tab === 'Canaux' && <ResourceManager kind="channels" title="Canaux de paiement manuels" />}
        {tab === 'Annonces' && <ResourceManager kind="announcements" title="Annonces" />}
        {tab === 'Cadeaux' && <ResourceManager kind="gifts" title="Codes cadeaux" />}
        {tab === 'Contenus' && <ResourceManager kind="settings" title="Contenus et liens publics" />}
        {tab === 'Finance' && <Finance />}
        {tab === 'Dépôt manuel' && <Deposits />}
        {tab === 'Audit' && <Audit />}
      </main>
    </div>
  );
}
