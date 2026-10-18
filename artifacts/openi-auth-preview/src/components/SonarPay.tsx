import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getGetAccountQueryKey, getGetActivityQueryKey, getGetPaymentRequestQueryKey, getGetPaymentRequestsQueryKey, useCreatePaymentRequest, useGetPaymentRequest, useGetPaymentRequests, useRetryPaymentRequest, PaymentInputOperator, type PaymentRequest } from '@workspace/api-client-react';
import { CreditCard } from 'lucide-react';
import { dt, errMsg, fcfa, uuid } from '../lib/api';
import { ErrorBox } from '../lib/ui';

const OPS: [PaymentInputOperator, string][] = [['mtn_bj', 'MTN Bénin'], ['moov_bj', 'Moov Bénin'], ['celtiis_bj', 'Celtiis Bénin']];
const TERMINAL = ['failed', 'error', 'expired', 'cancelled', 'canceled', 'rejected', 'declined', 'refused'];
export const isCredited = (p: PaymentRequest) => !!p.credited_at;
export const isActive = (p: PaymentRequest) => !p.credited_at && !TERMINAL.includes(String(p.status).toLowerCase());
const label = (p: PaymentRequest) => (p.credited_at ? 'Crédité' : isActive(p) ? `En attente (${p.status})` : `Non abouti (${p.status})`);
const normPhone = (v: string) => { const d = v.replace(/\D/g, ''); if (/^01\d{8}$/.test(d)) return `+229${d}`; return d ? `+${d}` : ''; };

export function SonarPay({ amount, valid, configured }: { amount: number; valid: boolean; configured: boolean }) {
  const qc = useQueryClient();
  const [op, setOp] = useState<PaymentInputOperator>('mtn_bj');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const ids = useRef(new Map<string, string>());
  const create = useCreatePaymentRequest(); const retry = useRetryPaymentRequest();
  const list = useGetPaymentRequests({ query: { queryKey: getGetPaymentRequestsQueryKey(), staleTime: 0 } });
  const history = list.data || [];
  const current = history.find((p) => p.id === selected) || (selected ? undefined : history.find(isActive));
  const curId = current?.id;
  const live = useGetPaymentRequest(curId || '', { query: { queryKey: getGetPaymentRequestQueryKey(curId || ''), enabled: !!curId && !!current && isActive(current), refetchInterval: 6000, refetchIntervalInBackground: false } });
  const shown = (live.data && live.data.id === curId ? live.data : current) as PaymentRequest | undefined;
  const wasActive = useRef(false);
  useEffect(() => {
    if (!shown) return;
    if (shown.credited_at && wasActive.current) {
      qc.invalidateQueries({ queryKey: getGetAccountQueryKey() });
      qc.invalidateQueries({ queryKey: getGetActivityQueryKey() });
    }
    if (live.data && !isActive(live.data)) qc.invalidateQueries({ queryKey: getGetPaymentRequestsQueryKey() });
    wasActive.current = isActive(shown);
  }, [shown, live.data, qc]);

  const p = normPhone(phone);
  const phoneOk = /^\+22901\d{8}$/.test(p);
  const key = `${amount}|${op}|${p}`;
  const canSubmit = configured && valid && phoneOk && !create.isPending;
  const submit = () => {
    setErr('');
    if (!ids.current.has(key)) ids.current.set(key, uuid());
    create.mutate({ data: { client_request_id: ids.current.get(key) as string, amount, operator: op, payer_phone: p } }, {
      onSuccess: (r) => { setSelected(r.id); qc.invalidateQueries({ queryKey: getGetPaymentRequestsQueryKey() }); },
      onError: (e) => setErr(`${errMsg(e)} Si la connexion a été interrompue, vérifiez l'historique ci-dessous avant de réessayer : la même demande sera réutilisée.`),
    });
  };
  const verify = () => {
    if (!shown) return; setErr('');
    const code = otp.trim();
    retry.mutate({ id: shown.id, data: code ? { otp: code } : {} }, {
      onSuccess: (r) => { qc.setQueryData(getGetPaymentRequestQueryKey(r.id), r); qc.invalidateQueries({ queryKey: getGetPaymentRequestsQueryKey() }); },
      onError: (e) => setErr(errMsg(e)),
      onSettled: () => setOtp(''),
    });
  };
  return (
    <div data-testid="panel-sonar">
      <p style={{ textAlign: 'center', fontSize: 12, color: '#888', margin: '16px 0 10px' }}>Paiement mobile Bénin</p>
      {!configured && <p className="err" role="alert" data-testid="status-unconfigured">Paiement mobile non configuré : la clé SONARAPAY_KEY et le contrat SDK officiel SonaraPay (SONARAPAY_CONTRACT) sont requis ; le guide SDK officiel est manquant. Aucun autre prestataire n'est utilisé. Recharge indisponible.</p>}
      <div role="radiogroup" aria-label="Opérateur" style={{ display: 'grid', gap: 8, background: '#fff', borderRadius: 14, padding: 12, margin: '0 12px' }}>
        {OPS.map(([v, n]) => { const sel = op === v; return <button key={v} type="button" role="radio" aria-checked={sel} onClick={() => setOp(v)} data-testid={`operator-${v}`} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 12px', borderRadius: 8, border: sel ? '1px solid #9dbbe0' : '1px solid #e3e5ea', background: sel ? '#9dbbe0' : '#fff', color: sel ? '#fff' : '#222', fontSize: 16, cursor: 'pointer', fontFamily: 'inherit' }}><CreditCard size={18} color={sel ? '#fff' : '#3aa57a'} /><span style={{ flex: 1, textAlign: 'left' }}>{n}</span></button>; })}
        <label htmlFor="payer" className="sr-only">Numéro payeur</label>
        <input id="payer" inputMode="tel" autoComplete="tel" placeholder="Numéro payeur (+22901XXXXXXXX)" value={phone} onChange={(e) => setPhone(e.target.value)} data-testid="input-payer" style={{ padding: '12px', border: '1px solid #e3e5ea', borderRadius: 8, fontSize: 16, fontFamily: 'inherit' }} />
        {phone && !phoneOk && <p className="err" role="alert" style={{ margin: 0 }}>Format attendu : +22901 suivi de 8 chiffres.</p>}
      </div>
      <div style={{ padding: '18px 40px 0' }}><button className="btn full" disabled={!canSubmit} style={{ background: canSubmit ? '#0b1b3d' : '#e5e5ea', color: '#fff', opacity: 1, fontSize: 20, minHeight: 50 }} onClick={submit} data-testid="button-confirm">{create.isPending ? 'Envoi…' : 'Confirmer'}</button></div>
      {err && <p className="err" role="alert" data-testid="status-pay-error">{err}</p>}
      {list.isError && <ErrorBox text={`Historique indisponible : ${errMsg(list.error)}`} onRetry={() => list.refetch()} />}
      {shown && (
        <div className="card" style={{ margin: '14px 12px 0' }} data-testid="card-payment-current">
          <b>{fcfa(shown.amount)}</b> - {OPS.find((o) => o[0] === shown.operator)?.[1] || shown.operator}
          <div style={{ fontSize: 13, color: '#555' }} data-testid="status-payment">{label(shown)}{shown.error_code ? ` - code ${shown.error_code}` : ''}</div>
          {shown.reference && <div style={{ fontSize: 12.5 }}>Référence : {shown.reference}</div>}
          {shown.ussd && isActive(shown) && <div style={{ fontSize: 13, marginTop: 6 }}>Pour valider sur votre téléphone, composez : <b>{shown.ussd}</b></div>}
          {shown.credited_at ? <div role="status" style={{ color: '#1a7f4b', marginTop: 6 }} data-testid="status-credited">Solde crédité le {dt(shown.credited_at)}.</div>
            : isActive(shown) ? <div style={{ marginTop: 8, display: 'grid', gap: 8 }}>
              <p style={{ margin: 0, fontSize: 12.5, color: '#666' }}>Vérification automatique toutes les 6 secondes. Le solde n'est crédité qu'après confirmation serveur. Ne saisissez jamais votre code PIN ici.</p>
              <label htmlFor="otp" className="sr-only">Code OTP (si demandé)</label>
              <input id="otp" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 16))} inputMode="numeric" autoComplete="one-time-code" disabled={!configured} placeholder="Code OTP reçu par SMS (si demandé)" style={{ padding: 10, border: '1px solid #e3e5ea', borderRadius: 8, fontFamily: 'inherit' }} data-testid="input-otp" />
              <button type="button" className="btn" disabled={!configured || retry.isPending} onClick={verify} data-testid="button-retry-payment">{retry.isPending ? 'Vérification…' : 'Relancer / vérifier'}</button></div>
              : <div style={{ fontSize: 12.5, color: '#a12a1c', marginTop: 6 }}>Cette demande n'a pas abouti. Aucun montant n'a été crédité.</div>}
        </div>
      )}
      {list.isLoading && <div className="skel" style={{ height: 50, margin: '14px 12px 0' }} />}
      {history.length > 0 && <div style={{ margin: '14px 12px 0', background: '#fff', borderRadius: 14, padding: 12 }} data-testid="list-payments">
        <b style={{ fontSize: 14 }}>Mes demandes de recharge</b>
        {history.map((h) => <button key={h.id} type="button" onClick={() => setSelected(h.id)} data-testid={`payment-${h.id}`} style={{ display: 'flex', justifyContent: 'space-between', width: '100%', padding: '8px 0', border: 0, borderTop: '1px solid #eee', background: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, textAlign: 'left', fontWeight: h.id === shown?.id ? 700 : 400 }}><span>{fcfa(h.amount)}<br /><span style={{ color: '#888' }}>{dt(h.created_at)}</span></span><span>{label(h)}</span></button>)}
      </div>}
    </div>
  );
}
