import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getGetCountriesQueryKey, getGetAdminResourcesQueryKey, useCreateAdminResource, useDeleteAdminResource, useGetAdminResources, useGetCountries, useUpdateAdminResource, type Resource } from '@workspace/api-client-react';
import { FlashMsg, flashErr, Panel, QErr, Skel, type Flash } from './shared';
import { str } from '../lib/api';

type Kind = 'products' | 'channels' | 'announcements' | 'gifts' | 'settings';
type Field = { k: string; l: string; t?: 'text' | 'int' | 'num' | 'url' | 'area' | 'state' | 'country' | 'date'; req?: boolean };
const FIELDS: Record<Kind, Field[]> = {
  products: [{ k: 'name', l: 'Nom', req: true }, { k: 'price', l: 'Prix (FCFA)', t: 'int', req: true }, { k: 'duration_days', l: 'Durée (jours)', t: 'int', req: true }, { k: 'daily_income', l: 'Revenu quotidien (FCFA, facultatif, >= 0)', t: 'num' }, { k: 'image_url', l: 'Image (https, facultatif)', t: 'url' }],
  channels: [{ k: 'country', l: 'Pays', t: 'country', req: true }, { k: 'operator', l: 'Opérateur', req: true }, { k: 'beneficiary', l: 'Bénéficiaire', req: true }, { k: 'merchant_account', l: 'Compte marchand', req: true }, { k: 'logo', l: 'Logo (https, facultatif)', t: 'url' }, { k: 'ussd_template', l: 'Modèle USSD ({amount}, {account})', req: true }, { k: 'order', l: 'Ordre', t: 'int', req: true }],
  announcements: [{ k: 'title', l: 'Titre', req: true }, { k: 'body', l: 'Contenu', t: 'area', req: true }, { k: 'state', l: 'État', t: 'state', req: true }],
  settings: [{ k: 'support_url', l: 'Lien service client (https)', t: 'url' }, { k: 'whatsapp_url', l: 'Lien WhatsApp (https)', t: 'url' }, { k: 'telegram_group_url', l: 'Groupe Telegram (https)', t: 'url' }, { k: 'telegram_channel_url', l: 'Canal Telegram (https)', t: 'url' }, { k: 'app_url', l: "Lien de l'app (https)", t: 'url' }, { k: 'service_image_url', l: 'Image service client (https)', t: 'url' }, { k: 'support_hours', l: 'Horaires du service client' }, { k: 'about_text', l: 'Texte À propos', t: 'area' }, { k: 'rules_text', l: 'Texte Règlement', t: 'area' }],
  gifts: [{ k: 'code', l: 'Code', req: true }, { k: 'amount', l: 'Montant (FCFA)', t: 'int', req: true }, { k: 'expires_at', l: "Date d'expiration", t: 'date', req: true }, { k: 'limit', l: "Limite d'utilisations", t: 'int', req: true }],
};
const STATES = [['draft', 'Brouillon'], ['published', 'Publiée'], ['withdrawn', 'Retirée']] as const;
const initial = (kind: Kind, r?: Resource): Record<string, string> => Object.fromEntries(FIELDS[kind].map((f) => {
  const v = r?.data[f.k];
  return [f.k, f.t === 'date' && v ? new Date(String(v)).toISOString().slice(0, 10) : v == null ? (f.t === 'state' ? 'draft' : '') : String(v)];
}));
const build = (kind: Kind, v: Record<string, string>) => {
  const d: Record<string, unknown> = {};
  for (const f of FIELDS[kind]) {
    const s = (v[f.k] || '').trim();
    if (!s && !f.req) continue;
    d[f.k] = f.t === 'int' || f.t === 'num' ? Number(s) : f.t === 'date' ? new Date(`${s}T23:59:59Z`).toISOString() : s;
  }
  return d;
};
const valid = (kind: Kind, v: Record<string, string>) => FIELDS[kind].every((f) => (!f.req || (v[f.k] || '').trim()) && (f.t !== 'int' || !(v[f.k] || '').trim() || Number.isInteger(Number(v[f.k]))) && (f.t !== 'num' || !(v[f.k] || '').trim() || (Number.isFinite(Number(v[f.k])) && Number(v[f.k]) >= 0)) && (f.t !== 'url' || !(v[f.k] || '').trim() || /^https:\/\//.test(v[f.k])));
const summary = (kind: Kind, r: Resource) => FIELDS[kind].slice(0, kind === 'channels' ? 4 : 4).map((f) => `${f.l.split(' (')[0]} : ${str(r.data[f.k])}`).join(' | ');

export function ResourceManager({ kind, title }: { kind: Kind; title: string }) {
  const fkind = kind;
  const qc = useQueryClient();
  const q = useGetAdminResources(kind, { query: { queryKey: getGetAdminResourcesQueryKey(kind) } });
  const countries = useGetCountries({ query: { staleTime: 300_000, queryKey: getGetCountriesQueryKey() } });
  const create = useCreateAdminResource(); const update = useUpdateAdminResource(); const del = useDeleteAdminResource();
  const [editing, setEditing] = useState<Resource | 'new' | null>(null);
  const [vals, setVals] = useState<Record<string, string>>({}); const [active, setActive] = useState(true); const [f, setF] = useState<Flash>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: getGetAdminResourcesQueryKey(kind) });
  const open = (r: Resource | 'new') => { setEditing(r); setVals(initial(fkind, r === 'new' ? undefined : r)); setActive(r === 'new' ? true : r.active); setF(null); };
  const submit = (e: FormEvent) => {
    e.preventDefault(); setF(null);
    const data = build(fkind, vals);
    const cb = { onSuccess: () => { setF({ ok: true, t: editing === 'new' ? 'Élément créé.' : 'Élément mis à jour.' }); setEditing(null); refresh(); }, onError: (er: unknown) => setF(flashErr(er)) };
    if (editing === 'new') create.mutate({ kind, data: { data, active } }, cb);
    else if (editing) update.mutate({ kind, id: editing.id, data: { data, active } }, cb);
  };
  const patch = (r: Resource, data: Record<string, unknown>, active2: boolean, ok: string) => update.mutate({ kind, id: r.id, data: { data, active: active2 } }, { onSuccess: () => { setF({ ok: true, t: ok }); refresh(); }, onError: (er) => setF(flashErr(er)) });
  const remove = (r: Resource) => { if (!window.confirm('Supprimer cet élément ?')) return; del.mutate({ kind, id: r.id }, { onSuccess: () => { setF({ ok: true, t: 'Produit supprimé.' }); refresh(); }, onError: (er) => setF(flashErr(er)) }); };
  const busy = create.isPending || update.isPending || del.isPending;
  return (
    <Panel title={title}>
      <div className="row" style={{ marginBottom: 10 }}><button className="b" onClick={() => open('new')} data-testid={`res-new-${kind}`}>Ajouter</button></div>
      <FlashMsg f={f} />
      {editing && <form onSubmit={submit} className="pn" style={{ background: '#f8f9fb', marginBottom: 12, display: 'grid', gap: 10 }} data-testid={`res-form-${kind}`}>
        <h3>{editing === 'new' ? 'Nouvel élément' : 'Modifier'}</h3>
        <div className="fg">{FIELDS[fkind].map((fl) => <label key={fl.k}>{fl.l}
          {fl.t === 'area' ? <textarea rows={3} value={vals[fl.k] || ''} onChange={(e) => setVals({ ...vals, [fl.k]: e.target.value })} />
            : fl.t === 'state' ? <select value={vals[fl.k]} onChange={(e) => setVals({ ...vals, [fl.k]: e.target.value })}>{STATES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              : fl.t === 'country' ? <select value={vals[fl.k] || ''} onChange={(e) => setVals({ ...vals, [fl.k]: e.target.value })}><option value="">Choisir</option>{(countries.data || []).map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}</select>
                : <input type={fl.t === 'date' ? 'date' : 'text'} inputMode={fl.t === 'int' ? 'numeric' : undefined} value={vals[fl.k] || ''} onChange={(e) => setVals({ ...vals, [fl.k]: e.target.value })} data-testid={`res-field-${fl.k}`} />}</label>)}
          <label style={{ display: 'flex', flexDirection: 'row', gap: 8, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto' }} checked={active} onChange={(e) => setActive(e.target.checked)} />Actif</label></div>
        <div className="row"><button className="b" disabled={!valid(fkind, vals) || busy} data-testid={`res-save-${kind}`}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button><button type="button" className="b l" onClick={() => setEditing(null)}>Annuler</button></div>
      </form>}
      {q.isLoading && <Skel />}
      {q.isError && <QErr e={q.error} retry={() => q.refetch()} />}
      {q.isSuccess && q.data.length === 0 && <p data-testid={`res-empty-${kind}`}>Aucun élément pour le moment.</p>}
      {q.data && q.data.length > 0 && <table><thead><tr><th>Détail</th><th>État</th><th>Actions</th></tr></thead><tbody>
        {q.data.map((r) => <tr key={r.id} data-testid={`res-row-${r.id}`}><td>{summary(fkind, r)}</td>
          <td>{r.active ? 'Actif' : 'Inactif'}{kind === 'announcements' ? ` / ${str(r.data.state)}` : ''}</td>
          <td><div className="row">
            <button className="b l" onClick={() => open(r)}>Modifier</button>
            <button className="b l" disabled={busy} onClick={() => patch(r, r.data, !r.active, r.active ? 'Élément désactivé.' : 'Élément réactivé.')}>{r.active ? 'Désactiver' : 'Réactiver'}</button>
            {kind === 'announcements' && STATES.filter(([v]) => v !== r.data.state).map(([v, l]) => <button key={v} className="b l" disabled={busy} onClick={() => patch(r, { ...r.data, state: v }, r.active, `Annonce : ${l.toLowerCase()}.`)}>{v === 'published' ? 'Publier' : v === 'withdrawn' ? 'Retirer' : 'Brouillon'}</button>)}
            {kind === 'products' && <button className="b d" disabled={busy} onClick={() => remove(r)}>Supprimer</button>}</div></td></tr>)}</tbody></table>}
    </Panel>
  );
}
