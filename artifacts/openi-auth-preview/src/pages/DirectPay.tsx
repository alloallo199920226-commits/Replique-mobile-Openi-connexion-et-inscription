import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, History, LockKeyhole, Smartphone, X } from 'lucide-react';
import {
  getGetPaymentRequestQueryKey, getGetPaymentRequestsQueryKey, getGetSonaraOperatorsQueryKey,
  useCreatePaymentRequest, useGetCountries, useGetPaymentRequest, useGetPaymentRequests, useGetSonaraOperators, useRetryPaymentRequest,
  type PaymentRequest,
} from '@workspace/api-client-react';
import '../styles/payment.css';
import { useTitle } from '../lib/ui';
import { useAccount } from '../lib/session';
import { clearDraft, loadDraft, refreshAll, writeDraft } from '../lib/idem';
import { uuid } from '../lib/api';
import { dialCode } from '../lib/channels';
import { DirectPaymentShell, PaymentOperators, PaymentProvider } from '../components/DirectPaymentShell';
import { usePayLang, type PayLang } from '../lib/payI18n';
import { paymentReference } from '../lib/paymentReference';
import { findSubmittedPayment } from '../lib/directPaymentResume';

const POLL_MS = 5000; const POLL_MAX = 180_000;
const OPEN = ['pending', 'processing', 'settling', 'unknown', 'otp_required'];
const POLLING = ['pending', 'processing', 'settling', 'unknown'];

function initiationIssue(code: string | null | undefined, lang: PayLang) {
  const messages: Record<string, [string, string]> = {
    provider_rejected: ['Le service de paiement a refusé la demande. Aucun envoi de prompt n’a été confirmé.', 'The payment service rejected the request. Delivery of a phone prompt has not been confirmed.'],
    provider_validation: ['Le service de paiement a refusé les informations envoyées. Contactez le service client pour vérifier le numéro et l’opérateur.', 'The payment service rejected the submitted details. Contact support to check the number and operator.'],
    provider_authentication: ['La connexion au service de paiement a été refusée. Le service client doit vérifier la configuration.', 'The connection to the payment service was refused. Support must check the configuration.'],
    provider_rate_limited: ['Le service de paiement limite temporairement les demandes. Patientez avant de relancer.', 'The payment service is temporarily limiting requests. Wait before retrying.'],
    provider_unavailable: ['Le service de paiement est temporairement indisponible. Aucun envoi de prompt n’a été confirmé.', 'The payment service is temporarily unavailable. Delivery of a phone prompt has not been confirmed.'],
    network_uncertain: ['La connexion a été interrompue. L’envoi du prompt n’est pas confirmé ; relancez uniquement cette même demande.', 'The connection was interrupted. Prompt delivery is unconfirmed; retry only this same request.'],
    integration_key_changed: ['La configuration de paiement a changé. Vous pouvez relancer cette demande après confirmation, uniquement si vous n’avez pas déjà été prélevé.', 'The payment configuration has changed. You may retry this request after confirmation, only if you have not already been charged.'],
  };
  return code && messages[code] ? messages[code][lang === 'fr' ? 0 : 1] : null;
}

const D = {
  fr: {
    title: 'Paiement direct', sub: 'Paiement Mobile Money direct', amount: 'Montant du paiement', pick: 'Choisissez votre opérateur Mobile Money',
    group: 'Opérateur de paiement', phone: 'Numéro Mobile Money qui paiera', phonePh: 'Votre numéro', phoneBad: 'Saisissez un numéro valide', noOp: 'Choisissez un opérateur.',
    pay: 'Payer maintenant', paying: 'Envoi…', explicit: 'Ce paiement est indépendant des précédents et démarre uniquement après votre clic. N’en créez pas un nouveau si vous avez déjà été prélevé. Vous validerez ensuite sur votre téléphone.',
    newPayment: 'Nouveau paiement séparé', newPaymentWarning: 'La demande précédente reste dans votre historique et peut encore aboutir. Un nouveau paiement peut entraîner un autre prélèvement. Continuez uniquement si vous souhaitez vraiment créer une demande indépendante.', newPaymentConfirm: 'Créer un paiement séparé', cancelNew: 'Annuler',
    loadingOps: 'Chargement des opérateurs…', opsDown: 'Opérateurs indisponibles.', retry: 'Réessayer', manual: 'Payer manuellement à la place', direct: 'Paiement direct',
    missing: 'Montant introuvable ou brouillon expiré (20 minutes).', back: 'Retour à Recharger', storage: "Le stockage de session est indisponible. L'opération est bloquée pour éviter les doublons. Autorisez le stockage puis réessayez.",
    st_pending: 'En attente de votre validation', st_processing: 'Paiement en cours de traitement', st_settling: 'Confirmation du paiement en cours', st_unknown: 'Envoi non confirmé', st_otp_required: 'Code de confirmation requis',
    st_review: 'En cours de vérification', st_failed: 'Paiement échoué', st_ok: 'Paiement crédité', st_verify: 'Paiement reçu, crédit en cours de vérification',
    ref: 'Réf.', ussd: 'Code à composer', waitHint: 'Confirmez sur votre téléphone. Cette page se met à jour toute seule.', timeout: 'La vérification automatique est arrêtée. Vérifiez à nouveau quand vous voulez.',
    check: 'Vérifier maintenant', checking: 'Vérification…', otpLabel: 'Code OTP reçu (pas votre code PIN)', otpSend: 'Envoyer le code', otpNote: 'Ne saisissez jamais votre code PIN ici.',
    safeRetry: 'Relancer la demande', safeNote: 'Aucune référence du prestataire reçue. L’envoi du prompt n’est pas confirmé. La relance conserve le même identifiant de demande.',
    requestRef: 'Référence de demande :', rotationTitle: 'Confirmez l’envoi de la demande', rotationRetry: 'Confirmer et envoyer la demande',
    rotationConfirm: 'En confirmant ci-dessous, vous autorisez l’envoi de cette demande avec la configuration actuelle. Cela peut déclencher un nouveau prélèvement. Ne confirmez pas si vous avez déjà été prélevé pour cette demande.',
    rotationCancel: 'Ne pas relancer — retour à la recharge',
    uncertain: 'La réponse du serveur a été perdue. Votre demande peut exister : vérifiez-la de façon sûre (même demande, aucun doublon).', verifySame: 'Vérifier la même demande',
    reviewMsg: "Votre paiement est en vérification. Contactez le service client ; aucune nouvelle charge ne sera faite.", support: 'Contacter le service client',
    failedMsg: "Le paiement n'a pas abouti. Vous pouvez en lancer un nouveau.", again: 'Nouveau paiement', okMsg: 'Votre solde a été crédité.', history: 'Voir l\'historique', home: 'Retour à Recharger',
    redirect: 'Redirection vers l’accueil dans 10 secondes.',
    err: 'Une erreur est survenue. Cela ne confirme pas un échec : vous pouvez réessayer sans risque de doublon.', loadErr: 'Statut indisponible pour le moment.', locked: 'Un paiement est en cours : les champs sont verrouillés.',
    waveManual: 'Pour Wave Côte d’Ivoire : choisissez le paiement manuel.',
  },
  en: {
    title: 'Direct payment', sub: 'Direct Mobile Money payment', amount: 'Payment amount', pick: 'Choose your Mobile Money operator',
    group: 'Payment operator', phone: 'Mobile Money number that will pay', phonePh: 'Your number', phoneBad: 'Enter a valid number', noOp: 'Choose an operator.',
    pay: 'Pay now', paying: 'Sending…', explicit: 'This payment is independent of earlier requests and starts only after your click. Do not create another if you have already been charged. You will then approve on your phone.',
    newPayment: 'New separate payment', newPaymentWarning: 'The previous request remains in your history and may still complete. A new payment may result in another charge. Continue only if you really want an independent request.', newPaymentConfirm: 'Create a separate payment', cancelNew: 'Cancel',
    loadingOps: 'Loading operators…', opsDown: 'Operators unavailable.', retry: 'Retry', manual: 'Pay manually instead', direct: 'Direct payment',
    missing: 'Amount not found or draft expired (20 minutes).', back: 'Back to Top up', storage: 'Session storage is unavailable. The operation is blocked to prevent duplicates. Allow storage, then retry.',
    st_pending: 'Waiting for your approval', st_processing: 'Payment is being processed', st_settling: 'Confirming payment', st_unknown: 'Submission not confirmed', st_otp_required: 'Confirmation code required',
    st_review: 'Under review', st_failed: 'Payment failed', st_ok: 'Payment credited', st_verify: 'Payment received, credit being verified',
    ref: 'Ref.', ussd: 'Code to dial', waitHint: 'Approve on your phone. This page updates by itself.', timeout: 'Automatic checking has stopped. Check again whenever you like.',
    check: 'Check now', checking: 'Checking…', otpLabel: 'OTP you received (not your PIN)', otpSend: 'Send code', otpNote: 'Never enter your PIN here.',
    safeRetry: 'Retry this request', safeNote: 'No provider reference received. Prompt delivery is unconfirmed. Retrying keeps the same request identifier.',
    requestRef: 'Request reference:', rotationTitle: 'Confirm sending the request', rotationRetry: 'Confirm and send the request',
    rotationConfirm: 'By confirming below, you authorize sending this request with the current configuration. This may trigger a new charge. Do not confirm if you have already been charged for this request.',
    rotationCancel: 'Do not retry — return to recharge',
    uncertain: 'The server reply was lost. Your request may exist: verify it safely (same request, no duplicate).', verifySame: 'Verify the same request',
    reviewMsg: 'Your payment is under review. Contact support; no new charge will be made.', support: 'Contact support',
    failedMsg: 'The payment did not go through. You can start a new one.', again: 'New payment', okMsg: 'Your balance has been credited.', history: 'View history', home: 'Back to Top up',
    redirect: 'Returning to the home page in 10 seconds.',
    err: 'Something went wrong. This does not confirm a failure: you can retry with no risk of duplicates.', loadErr: 'Status unavailable for now.', locked: 'A payment is in progress: fields are locked.',
    waveManual: 'For Wave Côte d’Ivoire, choose manual payment.',
  },
} satisfies Record<PayLang, Record<string, string>>;

const isOk = (r?: PaymentRequest | null) => !!r && r.status === 'successful' && !!r.credited_at;

export function DirectPay() {
  const { lang } = usePayLang(); const t = D[lang]; useTitle(t.title);
  const [, navigate] = useLocation();
  const a = useAccount(); const qc = useQueryClient();
  const loaded = useMemo(() => loadDraft(a.id), [a.id]); const draft = loaded.draft;
  const [clientRequestId, setClientRequestId] = useState(() => draft?.direct_request_id || uuid());
  const [confirmNewPayment, setConfirmNewPayment] = useState(false);
  const opsQ = useGetSonaraOperators({ query: { queryKey: getGetSonaraOperatorsQueryKey(), staleTime: 30_000 } });
  const countries = useGetCountries();
  const listQ = useGetPaymentRequests({ query: { queryKey: getGetPaymentRequestsQueryKey(), refetchOnMount: 'always' } });
  const create = useCreatePaymentRequest(); const retry = useRetryPaymentRequest();
  const ops = opsQ.data ?? [];
  const c = countries.data?.find((x) => x.code === a.country);
  const prefix = dialCode(c?.code || a.country);
   const [sel, setSel] = useState(draft?.direct_operator || ''); const [phone, setPhone] = useState((draft?.payer_phone || '').replace(prefix, ''));
  const [tracked, setTracked] = useState<string | null>(null);
  const [otp, setOtp] = useState(''); const [err, setErr] = useState(''); const [timedOut, setTimedOut] = useState(false);
  const [uncertain, setUncertain] = useState<{ amount: number; operator: string; payer_phone: string } | null>(null);
  const busy = useRef(false); const timedRef = useRef(false); timedRef.current = timedOut;
  const done = useRef<string | null>(null);

  // Only resume an already submitted checkout after reload / lost response.
  // Choosing an amount alone must keep the operator/phone form visible.
  useEffect(() => {
    if (tracked || !draft || !listQ.data) return;
    const m = findSubmittedPayment(draft?.direct_request_id === clientRequestId ? draft : null, listQ.data);
    if (m) { setTracked(m.id); setSel(m.operator); setPhone(m.payer_phone.replace(prefix, '')); setUncertain(null); }
  }, [listQ.data, tracked, draft, prefix, clientRequestId]);

  const one = useGetPaymentRequest(tracked ?? '', { query: {
    enabled: !!tracked, queryKey: getGetPaymentRequestQueryKey(tracked ?? ''),
    refetchInterval: (q) => { const d = q.state.data as PaymentRequest | undefined; return d && d.reference && !timedRef.current && (POLLING.includes(d.status) || (d.status === 'successful' && !d.credited_at)) ? POLL_MS : false; },
  } });
  const req = (tracked ? (one.data ?? listQ.data?.find((r) => r.id === tracked)) : undefined) as PaymentRequest | undefined;
  const polling = !!req && !!req.reference && (POLLING.includes(req.status) || (req.status === 'successful' && !req.credited_at));

  useEffect(() => {
    if (!polling) return; setTimedOut(false);
    const h = setTimeout(() => setTimedOut(true), POLL_MAX);
    return () => clearTimeout(h);
  }, [polling, tracked]);

  // Known success: clear exact draft + idem once, refresh account/history.
  useEffect(() => {
    if (!req || !isOk(req) || done.current === req.id) return;
    done.current = req.id; clearDraft(a.id); refreshAll(qc);
  }, [req, a.id, qc]);

  // Start once per final result, not on every query refresh or language change.
  // Retrying or leaving the page cancels the redirect.
  const terminalRequestId = req && (isOk(req) || req.status === 'failed') ? req.id : null;
  useEffect(() => {
    if (!terminalRequestId) return;
    const timer = setTimeout(() => navigate('/home'), 10_000);
    return () => clearTimeout(timer);
  }, [terminalRequestId, navigate]);

  const unresolved = (!!req && !isOk(req) && req.status !== 'failed') || !!uncertain || create.isPending || retry.isPending || (!!tracked && !req) || !listQ.isSuccess || listQ.isFetching;
  const chosen = ops.find((o) => o.id === sel) || ops[0];

  const storageMsg = (e: unknown) => (e instanceof Error && /stockage/i.test(e.message) ? t.storage : t.err);
  const post = (body: { amount: number; operator: string; payer_phone: string }) => {
    if (busy.current) return; busy.current = true; setErr('');
    let client_request_id: string;
    try {
      client_request_id = clientRequestId;
      if (draft) writeDraft(a.id, { ...draft, direct_request_id: clientRequestId, payer_phone: body.payer_phone, direct_operator: body.operator });
    } catch (e) { busy.current = false; return setErr(storageMsg(e)); }
    create.mutate({ data: { ...body, client_request_id } }, {
      onSuccess: (r) => { busy.current = false; setUncertain(null); qc.setQueryData(getGetPaymentRequestQueryKey(r.id), r); setTracked(r.id); listQ.refetch(); },
      onError: () => { busy.current = false; setUncertain(body); setErr(t.err); },
    });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault(); if (!draft || unresolved) return; setErr('');
    const digits = phone.replace(/\D/g, '');
    if (!chosen) return setErr(t.noOp);
    if (!digits || (c?.length && digits.length !== c.length) ||
      (prefix === '+229' && (digits.length !== 10 || !digits.startsWith('01')))) return setErr(t.phoneBad);
    post({ amount: draft.amount, operator: chosen.id, payer_phone: `${prefix}${digits}` });
  };
  const doRetry = (withOtp: boolean) => {
    if (!req || busy.current) return;
    const rotation = !withOtp && !req.reference && req.error_code === 'integration_key_changed';
    busy.current = true; setErr('');
    const data = withOtp ? { otp: otp.trim() } : rotation ? { confirm_key_rotation: true } : {}; setOtp('');
    retry.mutate({ id: req.id, data }, {
      onSuccess: (r) => { busy.current = false; qc.setQueryData(getGetPaymentRequestQueryKey(r.id), r); listQ.refetch(); },
      onError: () => { busy.current = false; setErr(t.err); },
    });
  };
  const again = () => {
    if (!draft || busy.current) return;
    const nextId = uuid();
    try { writeDraft(a.id, { amount: draft.amount, created_at: Date.now(), direct_request_id: nextId }); }
    catch (e) { setErr(storageMsg(e)); return; }
    setClientRequestId(nextId); setConfirmNewPayment(false); setTracked(null);
    setUncertain(null); setErr(''); setOtp('');
  };

  if (!draft) return <DirectPaymentShell><div role="alert"><p>{loaded.error ? t.storage : t.missing}</p>
    <Link className="sp-return-link" href="/recharge"><ArrowLeft aria-hidden="true" />{t.back}</Link></div></DirectPaymentShell>;
  if (opsQ.isLoading) return <DirectPaymentShell><div className="sp-status-panel" role="status" aria-label={t.loadingOps}>
    <div className="sp-ring" aria-hidden="true"><span /></div><p>{t.loadingOps}</p></div></DirectPaymentShell>;
  if (opsQ.isError) return <DirectPaymentShell><p role="alert">{t.opsDown}</p>
    <button type="button" className="sp-primary" onClick={() => opsQ.refetch()}>{t.retry}</button>
    <Link className="sp-return-link" href="/recharge">{t.back}</Link></DirectPaymentShell>;

  const stKey = req ? (isOk(req) ? 'st_ok' : req.status === 'successful' ? 'st_verify' : (`st_${req.status}` as keyof typeof t)) : null;
  const head = <PaymentProvider amount={req?.amount ?? draft.amount} close={req?.status === 'failed'} />;

  // The green state requires both an authoritative successful status and a
  // committed server credit. A pending acknowledgement never reaches this UI.
  if (req && isOk(req)) return <DirectPaymentShell state="success">
    <div role="status" data-testid="status-direct-ok">
      <div className="sp-success-mark" aria-hidden="true"><Check /></div>
      <h2 className="sp-result-title">{t.st_ok} !</h2><p className="sp-result-copy">{t.okMsg}</p>
      <p className="sp-notice">{t.redirect}</p>
    </div>
    {head}
    <p className="sp-reference">{t.ref} {paymentReference(req.reference)}</p>
    <Link className="sp-primary sp-history" href="/recharge/history"><History aria-hidden="true" /><span>{t.history}</span>
      <span className="sp-round-arrow"><ArrowRight aria-hidden="true" /></span></Link>
    <Link className="sp-return-link" href="/recharge"><ArrowLeft aria-hidden="true" />{t.home}</Link>
  </DirectPaymentShell>;

  const unknownNoRef = !!req && !req.reference && req.status === 'unknown';
  const rotationRequired = unknownNoRef && req?.error_code === 'integration_key_changed';
  const otpReq = !!req && req.status === 'otp_required';
  const failed = req?.status === 'failed';
  return <DirectPaymentShell state={failed ? 'failure' : req || tracked || uncertain ? 'processing' : 'form'}>
    {head}
    {req && stKey && <div className={`sp-status-panel ${failed ? 'sp-status-failure' : 'sp-status-processing'}`} role="status" data-testid="status-direct">
      {failed ? <div className="sp-failure-icon" aria-hidden="true"><X /></div> :
        unknownNoRef ? <div className="sp-confirm-icon" aria-hidden="true"><Smartphone /></div> :
        <div className="sp-ring" aria-hidden="true"><span /></div>}
      <div className={failed ? 'sp-failure-copy' : 'sp-status-copy'}>
        <h2>{rotationRequired ? t.rotationTitle : t[stKey] ?? t.st_unknown}</h2>
        <p className="sp-reference" data-testid="text-payment-request-reference">{t.requestRef} {paymentReference(req.id)}</p>
        {req.reference && <p className="sp-reference">{t.ref} {paymentReference(req.reference)}</p>}
      </div>
      {req.ussd && OPEN.includes(req.status) && !rotationRequired && <><p className="sp-notice">{t.ussd}</p><div className="sp-ussd" data-testid="text-operator-ussd">{req.ussd}</div></>}
      {polling && !timedOut && <div className="sp-confirm-row"><span className="sp-confirm-icon"><Smartphone aria-hidden="true" /></span><p>{t.waitHint}</p></div>}
      {polling && timedOut && <p className="sp-notice">{t.timeout}</p>}
      {req.reference && OPEN.includes(req.status) && (timedOut || !polling) && <button type="button" className="sp-primary" disabled={one.isFetching} onClick={() => { setTimedOut(false); one.refetch(); }}>{one.isFetching ? t.checking : t.check}</button>}
      {req.status === 'successful' && !req.credited_at && <button type="button" className="sp-primary" disabled={one.isFetching} onClick={() => { setTimedOut(false); one.refetch(); }}>{t.check}</button>}
      {unknownNoRef && <>
        {initiationIssue(req?.error_code, lang) && <p className="sp-notice" role="alert" data-testid="status-initiation-issue">{initiationIssue(req?.error_code, lang)}</p>}
        <p className="sp-notice">{t.safeNote}</p>
        {rotationRequired && <p className="sp-notice" id="rotation-consent" data-testid="text-rotation-consent">{t.rotationConfirm}</p>}
        <button type="button" className="sp-primary" data-testid="button-retry-direct" aria-describedby={rotationRequired ? 'rotation-consent' : undefined} disabled={retry.isPending} onClick={() => doRetry(false)}>{retry.isPending ? t.paying : rotationRequired ? t.rotationRetry : t.safeRetry}</button>
        {rotationRequired && !retry.isPending && <Link className="sp-return-link" href="/recharge" data-testid="link-cancel-rotation">{t.rotationCancel}</Link>}
        <Link className="sp-manual-link" href="/support">{lang === 'fr' ? 'Contacter le service client' : 'Contact support'}</Link>
      </>}
      {otpReq && <form onSubmit={(e) => { e.preventDefault(); if (otp.trim()) doRetry(true); }} autoComplete="off">
        <label className="sp-phone-label" htmlFor="direct-otp">{t.otpLabel}</label>
        <div className="sp-phone"><input id="direct-otp" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 16))}
          maxLength={16} inputMode="numeric" autoComplete="off" aria-describedby="otp-note" data-testid="input-otp" /></div>
        <p className="sp-notice" id="otp-note">{t.otpNote}</p>
        <button className="sp-primary" type="submit" disabled={!otp.trim() || retry.isPending}>{retry.isPending ? t.paying : t.otpSend}</button></form>}
      {req.status === 'review' && <><p className="sp-notice">{t.reviewMsg}</p><Link className="sp-primary" href="/support">{t.support}</Link></>}
      {failed && <p className="sp-failure-message">{t.failedMsg}</p>}
      {failed && <p className="sp-notice">{t.redirect}</p>}
      {!failed && !isOk(req) && !retry.isPending && !create.isPending && <>
        {!confirmNewPayment ? <button type="button" className="sp-primary" data-testid="button-new-payment" onClick={() => setConfirmNewPayment(true)}>{t.newPayment}</button> :
          <div className="sp-notice" role="group" aria-label={t.newPayment}>
            <p id="new-payment-warning">{t.newPaymentWarning}</p>
            <button type="button" className="sp-primary" data-testid="button-confirm-new-payment" aria-describedby="new-payment-warning" onClick={again}>{t.newPaymentConfirm}</button>
            <button type="button" className="sp-return-link" data-testid="button-cancel-new-payment" onClick={() => setConfirmNewPayment(false)}>{t.cancelNew}</button>
          </div>}
      </>}
    </div>}
    {failed && <button type="button" className="sp-primary sp-again" onClick={again}><span>{t.again}</span><span className="sp-round-arrow"><ArrowRight aria-hidden="true" /></span></button>}
    {tracked && !req && one.isError && <p className="sp-validation" role="alert">{t.loadErr} <button type="button" onClick={() => one.refetch()}>{t.retry}</button></p>}
    {uncertain && !tracked && <div className="sp-notice" role="alert"><p>{t.uncertain}</p><button type="button" className="sp-primary" disabled={create.isPending} onClick={() => post(uncertain)}>{t.verifySame}</button></div>}
    {!req && !tracked && !uncertain && <form className="sp-form" onSubmit={submit} noValidate>
      <fieldset className="sp-operators"><legend>{t.pick}</legend>
        <PaymentOperators operators={ops} selected={chosen?.id} disabled={unresolved} onSelect={setSel} label={t.group} />
      </fieldset>
      <label className="sp-phone-label" htmlFor="direct-phone">{t.phone}</label>
      <div className="sp-phone"><span className="sp-prefix">{prefix}</span>
        <input id="direct-phone" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder={t.phonePh}
          maxLength={c?.length || 15} value={phone} disabled={unresolved} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
          aria-describedby="direct-error direct-payment-note" data-testid="input-payer-phone" /></div>
      <button className="sp-primary" type="submit" disabled={unresolved || !chosen} data-testid="button-submit"><span>{create.isPending ? t.paying : t.pay}</span><ArrowRight aria-hidden="true" /></button>
      <p className="sp-secure"><LockKeyhole aria-hidden="true" />{lang === 'fr' ? 'Paiement sécurisé · Validation sur votre téléphone' : 'Secure payment · Approval on your phone'}</p>
      <p className="sp-notice" id="direct-payment-note">{unresolved ? t.locked : t.explicit}</p>
    </form>}
    {tracked && !req && !one.isError && <p className="sp-notice" role="status">{t.checking}</p>}
    {listQ.isError && <p className="sp-validation" role="alert">{t.loadErr} <button type="button" onClick={() => listQ.refetch()}>{t.retry}</button></p>}
    <p className="sp-validation" id="direct-error" role={err ? 'alert' : undefined} data-testid="status-error">{err}</p>
  </DirectPaymentShell>;
}
