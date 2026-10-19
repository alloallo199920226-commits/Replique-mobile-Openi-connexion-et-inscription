import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'wouter';
import { useCreateManualDeposit, useGetCountries } from '@workspace/api-client-react';
import type { Resource } from '@workspace/api-client-react';
import '../styles/payment.css';
import { BASE, useTitle } from '../lib/ui';
import { errMsg, fcfa, str } from '../lib/api';
import { useAccount } from '../lib/session';
import { clearDraft, clearIdem, DRAFT_TTL, idemId, loadDraft, refreshAll, writeDraft } from '../lib/idem';
import { dialCode, norm, ussdFor, useChannels } from '../lib/channels';
import { ManualDepositList } from '../components/ManualDeposits';
import { useQueryClient } from '@tanstack/react-query';

const Shield = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 19 5v5.8c0 4.5-2.9 8-7 10.7-4.1-2.7-7-6.2-7-10.7V5l7-2.5Z" /><path d="m8.5 11.8 2.2 2.2 4.8-5" /></svg>;
const Bolt = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2 5 13h5l-.5 9L19 10h-5.5L13.5 2Z" /></svg>;
const Support = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13v-2a8 8 0 0 1 16 0v2" /><path d="M4 12H2.8A1.8 1.8 0 0 0 1 13.8v2.4A1.8 1.8 0 0 0 2.8 18H5v-6Zm16 0h1.2a1.8 1.8 0 0 1 1.8 1.8v2.4a1.8 1.8 0 0 1-1.8 1.8H19v-6ZM19 18c-.7 2-2.4 3-5 3" /></svg>;
const Back = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>;

function Assurances() {
  return <ul className="oep-assurances" aria-label="Informations de service">
    <li><Shield /><span><strong>Vérification manuelle</strong><small>Contrôlée par un administrateur</small></span></li>
    <li><Bolt /><span><strong>Aucun débit ici</strong><small>Vous réglez via votre opérateur</small></span></li>
    <li><Support /><span><strong>Référence requise</strong><small>Celle de votre transfert réel</small></span></li>
  </ul>;
}
const Wave = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4" /></svg>;
function Top({ sub }: { sub: string }) {
  return <section className="oep-top" aria-label="Open-Ear Pay"><div className="oep-top-brand"><span className="oep-mark"><Wave /></span><div><p className="oep-top-name">Open-Ear <em>Pay</em></p><p className="oep-top-sub">{sub}</p></div></div><img className="oep-top-img" src={`${BASE}photos/oe-pay-neon.jpg`} alt="Casque audio premium aux lumières bleues" /></section>;
}
const Logo = ({ r }: { r: Resource }) => {
  const n = norm(str(r.data.operator)); const u = str(r.data.logo);
  const src = /^https:\/\//.test(u) ? u : n.includes('mtn') ? `${BASE}pay/mtn-logo.png` : n.includes('moov') ? `${BASE}pay/moov-africa-logo.png` : '';
  const brand = n.includes('mtn') ? ' operator-logo--mtn' : n.includes('moov') ? ' operator-logo--moov' : '';
  return <span className={`operator-logo${brand}`}>{src ? <img src={src} alt="" /> : <span className="operator-logo-fallback">{str(r.data.operator).slice(0, 12)}</span>}</span>;
};
function useClock(deadline: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, deadline - now);
  return `${String(Math.floor(left / 60000)).padStart(2, '0')}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
}

export function ChooseOperator() {
  useTitle('Choisir un opérateur');
  const a = useAccount(); const [, nav] = useLocation();
  const loaded = useMemo(() => loadDraft(a.id), [a.id]); const draft = loaded.draft;
  const { q, list } = useChannels();
  const countries = useGetCountries();
  const c = countries.data?.find((x) => x.code === a.country);
  const prefix = dialCode(c?.code || a.country);
  const [sel, setSel] = useState(draft?.channel_id || '');
  const [phone, setPhone] = useState((draft?.payer_phone || '').replace(prefix, ''));
  const [err, setErr] = useState('');
  const clock = useClock((draft?.created_at ?? 0) + DRAFT_TTL);
  const chosen = list.find((r) => r.id === sel) || list[0];
  if (!draft) return <div className="oep deposit-page deposit-page--operator"><main className="oep-page"><section className="deposit-card"><div className="deposit-missing" role="alert"><p data-testid="status-draft-error">{loaded.error || "Votre montant de recharge n'a pas été sélectionné ou le brouillon a expiré (20 minutes)."}</p><Link href="/recharge" data-testid="link-back-recharge">Retourner à Recharger</Link></div></section></main></div>;
  const submit = (e: FormEvent) => {
    e.preventDefault(); setErr('');
    const digits = phone.replace(/\D/g, '');
    if (!chosen) return setErr('Aucun opérateur disponible.');
    if (!digits || (c?.length && digits.length !== c.length)) return setErr(`Saisissez un numéro valide${c?.length ? ` de ${c.length} chiffres` : ''} (sans ${prefix}).`);
    try { writeDraft(a.id, { ...draft, channel_id: chosen.id, payer_phone: `${prefix}${digits}`, created_at: draft.created_at }); } catch (e2) { return setErr((e2 as Error).message); }
    nav('/confirmation-depot');
  };
  return (
    <div className="oep deposit-page deposit-page--operator">
      <main className="oep-page">
        <Link className="oep-back" href="/recharge" aria-label="Retour à la recharge" data-testid="link-back"><Back /></Link>
        <Top sub="Paiement manuel vérifié" />
        <Assurances />
        <section className="deposit-card" aria-labelledby="deposit-title">
          <div className="deposit-content">
            <header className="deposit-card-header">
              <span className="oep-mark oep-mark--sm"><Wave /></span><h1 className="deposit-brand" id="deposit-title"><span>Open-Ear</span> <em>Pay</em><small>Votre musique, notre priorité</small></h1>
              <div className="deposit-heading-tools"><span className="deposit-timer" aria-label="Temps restant" data-testid="text-timer">{clock}</span></div>
              <Link className="deposit-close" href="/recharge" aria-label="Fermer">×</Link>
            </header>
            <div className="deposit-body">
              <div className="deposit-amount-bar"><span className="deposit-amount-label">Montant du paiement</span><strong className="deposit-amount-value" data-testid="text-amount">{fcfa(draft.amount)}</strong></div>
              <h2 className="deposit-section-title">Veuillez sélectionner un mode de paiement</h2>
              {q.isLoading && <div className="skel" style={{ height: 80 }} />}
              {q.isError && <p className="deposit-form-status" role="alert">Canaux indisponibles : {errMsg(q.error)} <button type="button" onClick={() => q.refetch()} data-testid="button-retry">Réessayer</button></p>}
              {q.isSuccess && list.length === 0 && <p className="deposit-form-status deposit-channel-empty" role="alert" data-testid="status-no-channel">Aucun opérateur n'est configuré pour votre pays pour le moment.</p>}
              <div className="deposit-operator-set"><div className="deposit-operator-options" role="group" aria-label="Opérateur de paiement">
                {list.map((r) => <div key={r.id} className="deposit-operator-choice"><Logo r={r} />
                  <button type="button" className="deposit-operator" aria-pressed={chosen?.id === r.id} onClick={() => setSel(r.id)} data-testid={`operator-${r.id}`}><span className="deposit-operator-name">{str(r.data.operator)}</span><span className="deposit-check" aria-hidden="true">✓</span></button></div>)}
              </div></div>
              <form onSubmit={submit} noValidate>
                <label className="deposit-phone-label" htmlFor="deposit-phone">Numéro du portefeuille qui effectuera le paiement</label>
                <div className="deposit-phone-wrap"><span className="deposit-phone-prefix">{prefix}</span>
                  <input className="deposit-phone-input" id="deposit-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="Votre numéro de téléphone" maxLength={24} value={phone} onChange={(e) => setPhone(e.target.value)} data-testid="input-payer-phone" /></div>
                <p className="deposit-form-warning">Veuillez vérifier le numéro de téléphone avant de soumettre.</p>
                <button className="deposit-submit" type="submit" disabled={!chosen} data-testid="button-submit"><span>Soumettre</span> <span aria-hidden="true">→</span></button>
                {err && <p className="deposit-form-status" role="alert" data-testid="status-error">{err}</p>}
              </form>
              <p className="deposit-notice"><span className="oep-notice-mark" aria-hidden="true">i</span><span className="oep-notice-copy"><strong>Paiement manuel.</strong> Aucun paiement n'est initié ici : vous réglez avec les instructions de l'étape suivante, puis vous saisissez la référence réelle de votre transfert.</span></p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export function DepositConfirmation() {
  useTitle('Confirmation du dépôt');
  const a = useAccount(); const qc = useQueryClient(); const [, nav] = useLocation();
  const loaded = loadDraft(a.id); const draft = loaded.draft;
  const { q, list } = useChannels();
  const ch = list.find((r) => r.id === draft?.channel_id);
  const mut = useCreateManualDeposit();
  const [ref, setRef] = useState(''); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const clock = useClock((draft?.created_at ?? 0) + DRAFT_TTL);
  const copy = async (t: string, l: string) => { try { await navigator.clipboard.writeText(t); setMsg(`${l} copié.`); } catch { setMsg('Copie refusée : sélectionnez le texte manuellement.'); } };
  const wrap = (children: React.ReactNode) => <div className="oep deposit-page deposit-page--confirmation"><main className="oep-page oep-page--confirm">{children}</main></div>;
  if (!draft) return wrap(<section className="deposit-card"><div className="deposit-missing" role="alert"><p data-testid="status-draft-error">{loaded.error || 'Brouillon de dépôt introuvable ou expiré (20 minutes). Les demandes déjà envoyées restent dans votre historique.'}</p><Link href="/recharge/history" data-testid="link-history">Consulter mes demandes</Link><br /><Link href="/recharge">Retourner à Recharger</Link></div></section>);
  if (q.isLoading) return wrap(<section className="deposit-card"><div className="skel" style={{ height: 200 }} /></section>);
  if (!ch || !draft.payer_phone) return wrap(<section className="deposit-card"><div className="deposit-missing" role="alert"><p>Choisissez d'abord un opérateur et votre numéro.</p><Link href="/choisir-operateur" data-testid="link-choose">Choisir un opérateur</Link></div></section>);
  const ussd = ussdFor(ch, draft.amount);
  const merchant = str(ch.data.beneficiary); const account = str(ch.data.merchant_account);
  const refOk = ref.trim().length >= 3;
  const submit = (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (!refOk) return setErr('Saisissez la référence réelle de votre transfert (3 caractères minimum).');
    const body = { amount: draft.amount, channel_id: ch.id, payer_phone: draft.payer_phone as string, receipt_reference: ref.trim() };
    const sig = JSON.stringify(body);
    let client_request_id: string;
    try { client_request_id = idemId(a.id, 'deposit', sig); } catch (e2) { return setErr((e2 as Error).message); }
    mut.mutate({ data: { ...body, client_request_id } }, {
      onSuccess: () => { clearIdem(a.id, 'deposit', sig); clearDraft(a.id); refreshAll(qc); nav('/recharge/history'); },
      onError: (er) => setErr(`${errMsg(er)} Vous pouvez réessayer sans risque de doublon.`),
    });
  };
  return wrap(<>
    <Top sub="Instructions de paiement manuel" />
    <section className="deposit-card"><div className="deposit-content">
      <header className="deposit-confirmation-header">
        <div className="signature-operator"><span className="signature-operator-logo"><Logo r={ch} /></span><strong className="deposit-selected-operator">{str(ch.data.operator)}</strong></div>
        <time className="deposit-timer" data-testid="text-timer">{clock}</time>
        <Link className="deposit-close" href="/recharge" aria-label="Fermer">×</Link>
      </header>
      <div className="deposit-body">
        <div className="deposit-details">
          <div className="deposit-detail-card"><span className="deposit-detail-label">Nom du marchand</span><strong className="deposit-detail-value" data-testid="text-merchant">{merchant}</strong><button className="deposit-copy" type="button" onClick={() => copy(merchant, 'Nom')} data-testid="copy-merchant">Copier</button></div>
          <div className="deposit-detail-card"><span className="deposit-detail-label">Compte marchand</span><strong className="deposit-detail-value" data-testid="text-account">{account}</strong><button className="deposit-copy" type="button" onClick={() => copy(account, 'Compte')} data-testid="copy-account">Copier</button></div>
          <div className="deposit-detail-card"><span className="deposit-detail-label">Montant</span><strong className="deposit-detail-value" data-testid="text-amount">{fcfa(draft.amount)}</strong><button className="deposit-copy" type="button" onClick={() => copy(String(draft.amount), 'Montant')} data-testid="copy-amount">Copier</button></div>
        </div>
        <section className="deposit-ussd-card" aria-labelledby="ussd-heading">
          <h2 className="deposit-ussd-heading" id="ussd-heading">Code USSD</h2>
          <p className="deposit-ussd-instructions">Composez le code de votre opérateur et suivez les instructions à l'écran.</p>
          <div className="signature-code-wrap"><div className="deposit-ussd-code" data-testid="text-ussd">{ussd || 'Code non configuré'}</div>
            <button className="deposit-copy deposit-inline-copy" type="button" disabled={!ussd} onClick={() => copy(ussd, 'Code')} data-testid="copy-ussd">Copier</button></div>
          <div className="deposit-ussd-actions">
            {ussd ? <a className="deposit-action deposit-action--primary" href={`tel:${ussd.replace(/#/g, '%23')}`} data-testid="link-dial">Composer le code</a> : <span className="deposit-action deposit-action--primary" aria-disabled="true">Composer le code</span>}
            <button className="deposit-action" type="button" disabled={!ussd} onClick={() => copy(ussd, 'Code')}>Copier le code</button>
          </div>
          {msg && <p className="deposit-ussd-note" role="status">{msg}</p>}
          <p className="deposit-ussd-note">Aucun code PIN ne vous sera demandé sur cette page. Ne le communiquez à personne.</p>
        </section>
        <form className="deposit-validation" onSubmit={submit} aria-label="Validation du dépôt">
          <h2 className="deposit-validation-title">Validation du dépôt</h2>
          <p className="deposit-validation-status">Après votre transfert, saisissez la référence reçue dans le SMS de confirmation. Un administrateur vérifie le montant et la référence avant tout crédit.</p>
          <label className="deposit-phone-label" htmlFor="receipt">Référence du transfert</label>
          <div className="deposit-phone-wrap"><input className="deposit-phone-input" id="receipt" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={160} autoComplete="off" placeholder="Référence de la transaction" data-testid="input-receipt" /></div>
          <button className="deposit-result" type="submit" disabled={!refOk || mut.isPending} data-testid="button-submit-receipt">{mut.isPending ? 'Envoi en cours…' : 'Envoyer ma preuve de paiement'}</button>
          {err && <p className="deposit-result-message" role="alert" data-testid="status-error">{err}</p>}
        </form>
        <div className="deposit-payer-card"><div><span className="deposit-payer-label">Numéro utilisé</span><strong className="deposit-payer-value" data-testid="text-payer">{draft.payer_phone}</strong></div><Link className="deposit-modify" href="/choisir-operateur" data-testid="link-modify"  >Modifier</Link></div>
        <div className="oep-recent"><h3>Mes demandes récentes</h3><ManualDepositList limit={3} /></div>
        <p className="deposit-notice"><strong>Vérification manuelle.</strong> <span>Cliquer ou composer un code ne crédite jamais votre solde.</span></p>
      </div>
    </div></section>
  </>);
}
