import { useState } from 'react';
import { getGetPaymentChannelsQueryKey, useGetPaymentChannels } from '@workspace/api-client-react';
import { errMsg, str } from '../lib/api';
import { ErrorBox } from '../lib/ui';

export function ManualChannels({ amount, valid }: { amount: number; valid: boolean }) {
  const q = useGetPaymentChannels({ query: { staleTime: 60_000, queryKey: getGetPaymentChannelsQueryKey() } });
  const [msg, setMsg] = useState('');
  const list = [...(q.data || [])].filter((r) => r.active !== false).sort((a, b) => Number(a.data.order ?? 0) - Number(b.data.order ?? 0));
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); setMsg('Copié.'); } catch { setMsg('Copie refusée : sélectionnez le texte manuellement.'); } };
  return (
    <div data-testid="panel-manual">
      <p style={{ textAlign: 'center', fontSize: 12, color: '#888', margin: '16px 0 10px' }}>Canaux de recharge manuelle</p>
      {q.isLoading && <div className="skel" style={{ height: 90, margin: '0 12px' }} />}
      {q.isError && <ErrorBox text={`Canaux indisponibles : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />}
      {q.isSuccess && list.length === 0 && <p className="demo" data-testid="status-no-channel">Aucun canal manuel n'est configuré pour votre pays.</p>}
      <div style={{ display: 'grid', gap: 8, margin: '0 12px' }}>
        {list.map((r) => {
          const d = r.data; const acc = str(d.merchant_account);
          const ussd = valid ? str(d.ussd_template).replace(/\{amount\}/g, String(amount)).replace(/\{account\}/g, acc) : '';
          return <div key={r.id} className="card" data-testid={`channel-${r.id}`}>
            {d.logo ? <img src={str(d.logo)} alt="" style={{ height: 28, marginBottom: 6 }} /> : null}
            <b>{str(d.operator)}</b>
            <div style={{ fontSize: 13 }}>Bénéficiaire : {str(d.beneficiary)}</div>
            <div style={{ fontSize: 13 }}>Compte marchand : <b>{acc}</b> <button type="button" className="btn wh" style={{ minHeight: 26, padding: '0 10px', fontSize: 12 }} onClick={() => copy(acc)} data-testid={`copy-${r.id}`}>Copier</button></div>
            {valid ? <div style={{ fontSize: 13, marginTop: 4 }}>Code USSD : <b data-testid={`ussd-${r.id}`}>{ussd}</b> <button type="button" className="btn wh" style={{ minHeight: 26, padding: '0 10px', fontSize: 12 }} onClick={() => copy(ussd)}>Copier</button></div> : <div style={{ fontSize: 12.5, color: '#888' }}>Saisissez un montant valide pour obtenir le code USSD.</div>}
          </div>;
        })}
      </div>
      {msg && <p role="status" style={{ textAlign: 'center', fontSize: 12.5 }}>{msg}</p>}
      <p className="demo">Ces instructions ne créditent jamais votre solde. Après le transfert, votre compte n'est crédité qu'après confirmation par l'administration.</p>
    </div>
  );
}
