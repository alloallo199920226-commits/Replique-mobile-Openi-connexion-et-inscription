import { manualDepositReference } from '../lib/manualDepositReference';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getGetAdminFinanceQueryKey, useGetAdminFinance, useReviewManualDeposit, useReviewWithdrawal, type ManualDeposit, type Withdrawal } from '@workspace/api-client-react';
import { dt, fcfa, str } from '../lib/api';
import { FlashMsg, flashErr, Panel, QErr, Skel, n, type Flash } from './shared';

const stLabel = (s: string) => (s === 'successful' ? 'Approuvé' : s === 'rejected' ? 'Rejeté' : 'En attente');
const rec = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const restriction = (w: Withdrawal) => [
  w.account_flags?.banned && 'Compte banni',
  w.account_flags?.blocked && 'Compte bloqué',
  w.account_flags?.withdrawals_blocked && 'Nouveaux retraits bloqués',
].filter(Boolean).join(' · ');

type Target = { kind: 'deposit'; row: ManualDeposit } | { kind: 'withdrawal'; row: Withdrawal };
function Review({ t, onDone, onCancel }: { t: Target; onDone: (f: Flash) => void; onCancel: () => void }) {
  const qc = useQueryClient();
  const dep = useReviewManualDeposit(); const wd = useReviewWithdrawal();
  const [mode, setMode] = useState<'approve' | 'reject'>('approve');
  const [ok, setOk] = useState(false); const [ref, setRef] = useState(''); const [note, setNote] = useState('');
  const busy = dep.isPending || wd.isPending;
  const approve = mode === 'approve';
  const valid = approve ? ok : note.trim().length > 0;
  const done = (f: Flash) => { qc.invalidateQueries(); onDone(f); };
  const go = () => {
    const opts = { onSuccess: () => done({ ok: true, t: approve ? 'Demande approuvée et journalisée.' : 'Demande rejetée et journalisée.' }), onError: (e: unknown) => onDone(flashErr(e)) };
    if (t.kind === 'deposit') dep.mutate({ id: t.row.id, data: approve ? { decision: 'approve', funds_received: true, note: note.trim() || undefined } : { decision: 'reject', note: note.trim() } }, opts);
    else wd.mutate({ id: t.row.id, data: approve ? { decision: 'approve', payout_sent: true, payout_reference: ref.trim(), note: note.trim() || undefined } : { decision: 'reject', note: note.trim() } }, opts);
  };
  const s = rec(t.row.snapshot); const w = rec(s.wallet); const chn = rec(s.channel);
  const warning = t.kind === 'withdrawal' ? restriction(t.row) : '';
  return <div className="pn" style={{ border: '2px solid #0b1b3d' }} role="dialog" aria-label="Confirmation" data-testid="finance-review">
    <h3>{t.kind === 'deposit' ? 'Dépôt manuel' : 'Retrait'} - {fcfa(t.row.amount)} - {t.row.phone || 'compte'}</h3>
    {t.kind === 'deposit'
      ? <p>Opérateur : {str(chn.operator || s.operator)} | Téléphone payeur : <b>{t.row.payer_phone}</b> | Référence de demande : <b>{manualDepositReference(t.row)}</b> | Référence de transfert : <b>{t.row.receipt_reference || 'Non fournie — vérifier le versement'}</b></p>
      : <p>À envoyer : <b>{fcfa((t.row as Withdrawal).received_amount)}</b> (frais {fcfa((t.row as Withdrawal).fee)}) | Portefeuille : {str(w.operator)} <b>{str(w.phone)}</b> - {str(w.holder)}</p>}
    {warning && <p role="alert" className="msg e" data-testid="withdrawal-account-restriction"><b>{warning}.</b> N’initiez pas de nouveau virement. Si le paiement a déjà été effectué, enregistrez-le avec sa référence réelle pour rapprocher le registre ; ne rejetez pas une somme déjà versée.</p>}
    {t.kind === 'withdrawal' && <p>Cette action enregistre un virement déjà effectué ; elle n’envoie aucun argent. Vérifiez les restrictions actuelles du compte avant tout virement externe.</p>}
    <div style={{ display: 'flex', gap: 8, margin: '8px 0' }}><button className={`b ${approve ? '' : 'l'}`} onClick={() => setMode('approve')} data-testid="mode-approve">Approuver</button><button className={`b ${approve ? 'l' : 'd'}`} onClick={() => setMode('reject')} data-testid="mode-reject">Rejeter</button></div>
    {approve && t.kind === 'deposit' && <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" style={{ width: 'auto' }} checked={ok} onChange={(e) => setOk(e.target.checked)} data-testid="confirm-funds" />Je confirme avoir réellement reçu {fcfa(t.row.amount)}{t.row.receipt_reference ? ` avec la référence « ${t.row.receipt_reference} »` : ' après vérification du versement sur le compte marchand'}.</label>}
    {approve && t.kind === 'withdrawal' && <>
      <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" style={{ width: 'auto' }} checked={ok} onChange={(e) => setOk(e.target.checked)} data-testid="confirm-payout" />Je confirme avoir réellement envoyé {fcfa((t.row as Withdrawal).received_amount)} au portefeuille indiqué.</label>
      <label>Référence réelle du versement (facultative)<input value={ref} maxLength={160} onChange={(e) => setRef(e.target.value)} data-testid="payout-reference" /></label></>}
    <label>{approve ? 'Note (facultative)' : 'Motif du rejet (obligatoire, libère les fonds)'}<input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} data-testid="review-note" /></label>
    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}><button className={`b ${approve ? '' : 'd'}`} disabled={!valid || busy} onClick={go} data-testid="review-submit">{busy ? 'Envoi…' : approve ? 'Confirmer l\'approbation' : 'Confirmer le rejet'}</button><button className="b l" onClick={onCancel} disabled={busy}>Annuler</button></div>
  </div>;
}

export function Finance() {
  const [page, setPage] = useState(1); const [t, setT] = useState<Target | null>(null); const [f, setF] = useState<Flash>(null);
  const q = useGetAdminFinance({ page }, { query: { queryKey: getGetAdminFinanceQueryKey({ page }), refetchInterval: 30_000, staleTime: 0, refetchOnMount: 'always', placeholderData: (p) => p } });
  if (q.isLoading) return <Panel title="Finance"><Skel /></Panel>;
  if (q.isError || !q.data) return <Panel title="Finance"><QErr e={q.error} retry={() => q.refetch()} /></Panel>;
  const d = q.data; const tot = rec(d.totals);
  return <Panel title="Finance">
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      <button className="b l" onClick={() => q.refetch()} disabled={q.isFetching} data-testid="finance-refresh">{q.isFetching ? 'Actualisation…' : 'Actualiser'}</button>
      <span data-testid="finance-fresh">Données du {new Date(q.dataUpdatedAt).toLocaleTimeString('fr-FR')} (actualisation automatique toutes les 30 s)</span></div>
    <FlashMsg f={f} />
    {t && <Review t={t.kind === 'withdrawal' ? { kind: 'withdrawal', row: d.withdrawals.find((w) => w.id === t.row.id) || t.row } : t} onCancel={() => setT(null)} onDone={(x) => { setF(x); setT(null); }} />}
    <div className="kp"><div><b>{n(tot.purchases)}</b>Achats</div><div><b>{n(tot.deposits)}</b>Demandes de dépôt</div><div><b>{n(tot.withdrawals)}</b>Demandes de retrait</div></div>
    <h3 style={{ marginTop: 14 }}>Retraits</h3>
    {d.withdrawals.length === 0 ? <p>Aucun retrait sur cette page.</p> : <table data-testid="finance-withdrawals"><thead><tr><th>Date</th><th>Compte</th><th>Brut</th><th>Net à envoyer</th><th>Portefeuille</th><th>État</th><th /></tr></thead><tbody>
      {d.withdrawals.map((w) => { const x = rec(rec(w.snapshot).wallet); return <tr key={w.id}><td>{dt(w.created_at)}</td><td>{w.phone || '-'}{restriction(w) && <div style={{ color: '#a12a1c', fontWeight: 600 }} data-testid={`flags-${w.id}`}>{restriction(w)}</div>}</td><td>{fcfa(w.amount)}</td><td><b>{fcfa(w.received_amount)}</b></td><td>{str(x.operator)} {str(x.phone)}<br />{str(x.holder)}</td><td>{stLabel(w.status)}{w.payout_reference ? <><br />Réf. {w.payout_reference}</> : null}{w.note ? <><br />{w.note}</> : null}</td><td>{w.status === 'pending' && <button className="b" onClick={() => setT({ kind: 'withdrawal', row: w })} data-testid={`review-wd-${w.id}`}>Traiter</button>}</td></tr>; })}</tbody></table>}
    <h3 style={{ marginTop: 14 }}>Dépôts manuels</h3>
    {d.deposits.length === 0 ? <p>Aucun dépôt sur cette page.</p> : <table data-testid="finance-deposits"><thead><tr><th>Date</th><th>Compte</th><th>Montant</th><th>Opérateur</th><th>Payeur / référence</th><th>État</th><th /></tr></thead><tbody>
      {d.deposits.map((x) => <tr key={x.id}><td>{dt(x.created_at)}</td><td>{x.phone || '-'}</td><td>{fcfa(x.amount)}</td><td>{str(rec(x.snapshot).operator)}</td><td>{x.payer_phone}<br />{manualDepositReference(x)}</td><td>{stLabel(x.status)}{x.note ? <><br />{x.note}</> : null}</td><td>{x.status === 'pending' && <button className="b" onClick={() => setT({ kind: 'deposit', row: x })} data-testid={`review-dep-${x.id}`}>Traiter</button>}</td></tr>)}</tbody></table>}
    <h3 style={{ marginTop: 14 }}>Achats</h3>
    {d.purchases.length === 0 ? <p>Aucun achat sur cette page.</p> : <table data-testid="finance-purchases"><thead><tr><th>Date</th><th>Compte</th><th>Produit (instantané)</th><th>Montant</th></tr></thead><tbody>
      {d.purchases.map((p, i) => { const r = rec(p); const s = rec(r.snapshot); return <tr key={str(r.id) || i}><td>{dt(str(r.created_at))}</td><td>{str(r.phone) || '-'}</td><td>{str(s.name)} {s.daily_income != null ? `(${fcfa(n(s.daily_income))}/jour, ${str(s.duration_days)} j)` : ''}</td><td>{fcfa(n(r.amount))}</td></tr>; })}</tbody></table>}
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 12 }}><button className="b l" disabled={page <= 1 || q.isFetching} onClick={() => setPage(page - 1)} data-testid="finance-prev">Précédent</button><span>Page {d.page}</span><button className="b l" disabled={q.isFetching || (d.purchases.length + d.deposits.length + d.withdrawals.length === 0)} onClick={() => setPage(page + 1)} data-testid="finance-next">Suivant</button></div>
  </Panel>;
}
