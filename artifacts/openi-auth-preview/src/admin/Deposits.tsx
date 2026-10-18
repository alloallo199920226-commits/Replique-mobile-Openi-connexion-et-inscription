import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useApproveManualDeposit } from '@workspace/api-client-react';
import { FlashMsg, flashErr, Panel, type Flash } from './shared';

export function Deposits() {
  const qc = useQueryClient();
  const m = useApproveManualDeposit();
  const [phone, setPhone] = useState(''); const [amount, setAmount] = useState(''); const [ref, setRef] = useState(''); const [ok, setOk] = useState(false); const [f, setF] = useState<Flash>(null);
  const valid = /^\+\d{8,15}$/.test(phone) && Number(amount) > 0 && Number.isInteger(Number(amount)) && ref.trim() && ok;
  const submit = (e: FormEvent) => {
    e.preventDefault(); setF(null);
    if (!window.confirm(`Confirmer la réception réelle de ${amount} FCFA de ${phone} ? Le solde sera crédité.`)) return;
    m.mutate({ data: { phone, amount: Number(amount), reference: ref.trim(), funds_received: true } }, {
      onSuccess: (r) => { setF({ ok: true, t: `Dépôt approuvé : ${JSON.stringify(r)}` }); setPhone(''); setAmount(''); setRef(''); setOk(false); qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('/api/admin') }); },
      onError: (er) => setF(flashErr(er)),
    });
  };
  return (
    <Panel title="Approbation d'un dépôt manuel (Togo / Côte d'Ivoire)">
      <p>À utiliser uniquement lorsque les fonds ont réellement été reçus. Le premier dépôt approuvé déclenche les commissions d'équipe.</p>
      <form onSubmit={submit} style={{ display: 'grid', gap: 10 }}>
        <div className="fg">
          <label>Téléphone (format international)<input value={phone} onChange={(e) => setPhone(e.target.value.trim())} placeholder="+22890000000" data-testid="deposit-phone" /></label>
          <label>Montant (FCFA)<input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} data-testid="deposit-amount" /></label>
          <label>Référence de la transaction<input value={ref} onChange={(e) => setRef(e.target.value)} data-testid="deposit-reference" /></label></div>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto' }} checked={ok} onChange={(e) => setOk(e.target.checked)} data-testid="deposit-confirm" />Je confirme que les fonds ont été reçus.</label>
        <div><button className="b" disabled={!valid || m.isPending} data-testid="deposit-submit">{m.isPending ? 'Envoi…' : 'Approuver le dépôt'}</button></div>
      </form>
      <FlashMsg f={f} />
    </Panel>
  );
}
