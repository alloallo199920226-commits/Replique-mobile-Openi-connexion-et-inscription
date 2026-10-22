import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetPaymentRequestQueryKey, getGetPaymentRequestsQueryKey, getGetSonaraOperatorsQueryKey,
  useCreatePaymentRequest, useGetCountries, useGetPaymentRequest, useGetPaymentRequests, useGetSonaraOperators, useRetryPaymentRequest,
  type PaymentRequest,
} from '@workspace/api-client-react';
import '../styles/payment.css';
import { useTitle } from '../lib/ui';
import { fcfa } from '../lib/api';
import { useAccount } from '../lib/session';
import { clearDraft, clearIdem, idemId, loadDraft, refreshAll, writeDraft } from '../lib/idem';
import { dialCode } from '../lib/channels';
import { PaymentFrame } from '../components/PaymentFrame';
import { usePayLang, type PayLang } from '../lib/payI18n';

const KIND = 'sonara';
const POLL_MS = 5000; const POLL_MAX = 180_000;
const OPEN = ['pending', 'processing', 'settling', 'unknown', 'otp_required'];
const POLLING = ['pending', 'processing', 'settling', 'unknown'];

const D = {
  fr: {
    title: 'Paiement direct', sub: 'Paiement Mobile Money direct', amount: 'Montant du paiement', pick: 'Choisissez votre opérateur Mobile Money',
    group: 'Opérateur de paiement', phone: 'Numéro Mobile Money qui paiera', phonePh: 'Votre numéro', phoneBad: 'Saisissez un numéro valide', noOp: 'Choisissez un opérateur.',
    pay: 'Payer maintenant', paying: 'Envoi…', explicit: 'Le paiement ne démarre que lorsque vous appuyez sur le bouton. Vous validerez ensuite sur votre téléphone.',
    loadingOps: 'Chargement des opérateurs…', opsDown: 'Opérateurs indisponibles.', retry: 'Réessayer', manual: 'Payer manuellement à la place', direct: 'Paiement direct',
    missing: 'Montant introuvable ou brouillon expiré (20 minutes).', back: 'Retour à Recharger', storage: "Le stockage de session est indisponible. L'opération est bloquée pour éviter les doublons. Autorisez le stockage puis réessayez.",
    st_pending: 'En attente de votre validation', st_processing: 'Paiement en cours de traitement', st_settling: 'Confirmation du paiement en cours', st_unknown: 'Résultat en cours de confirmation', st_otp_required: 'Code de confirmation requis',
    st_review: 'En cours de vérification', st_failed: 'Paiement échoué', st_ok: 'Paiement crédité', st_verify: 'Paiement reçu, crédit en cours de vérification',
    ref: 'Réf.', ussd: 'Code à composer', waitHint: 'Confirmez sur votre téléphone. Cette page se met à jour toute seule.', timeout: 'La vérification automatique est arrêtée. Vérifiez à nouveau quand vous voulez.',
    check: 'Vérifier maintenant', checking: 'Vérification…', otpLabel: 'Code OTP reçu (pas votre code PIN)', otpSend: 'Envoyer le code', otpNote: 'Ne saisissez jamais votre code PIN ici.',
    safeRetry: 'Relancer sans risque', safeNote: 'Aucune référence reçue. Relancer réutilise la même demande, sans nouvelle charge.',
    uncertain: 'La réponse du serveur a été perdue. Votre demande peut exister : vérifiez-la de façon sûre (même demande, aucun doublon).', verifySame: 'Vérifier la même demande',
    reviewMsg: "Votre paiement est en vérification. Contactez le service client ; aucune nouvelle charge ne sera faite.", support: 'Contacter le service client',
    failedMsg: "Le paiement n'a pas abouti. Vous pouvez en lancer un nouveau.", again: 'Nouveau paiement', okMsg: 'Votre solde a été crédité.', history: 'Voir l\'historique', home: 'Retour à Recharger',
    err: 'Une erreur est survenue. Cela ne confirme pas un échec : vous pouvez réessayer sans risque de doublon.', loadErr: 'Statut indisponible pour le moment.', locked: 'Un paiement est en cours : les champs sont verrouillés.',
    waveManual: 'Pour Wave Côte d’Ivoire : choisissez le paiement manuel.',
  },
  en: {
    title: 'Direct payment', sub: 'Direct Mobile Money payment', amount: 'Payment amount', pick: 'Choose your Mobile Money operator',
    group: 'Payment operator', phone: 'Mobile Money number that will pay', phonePh: 'Your number', phoneBad: 'Enter a valid number', noOp: 'Choose an operator.',
    pay: 'Pay now', paying: 'Sending…', explicit: 'Nothing starts until you press the button. You then approve on your phone.',
    loadingOps: 'Loading operators…', opsDown: 'Operators unavailable.', retry: 'Retry', manual: 'Pay manually instead', direct: 'Direct payment',
    missing: 'Amount not found or draft expired (20 minutes).', back: 'Back to Top up', storage: 'Session storage is unavailable. The operation is blocked to prevent duplicates. Allow storage, then retry.',
    st_pending: 'Waiting for your approval', st_processing: 'Payment is being processed', st_settling: 'Confirming payment', st_unknown: 'Result being confirmed', st_otp_required: 'Confirmation code required',
    st_review: 'Under review', st_failed: 'Payment failed', st_ok: 'Payment credited', st_verify: 'Payment received, credit being verified',
    ref: 'Ref.', ussd: 'Code to dial', waitHint: 'Approve on your phone. This page updates by itself.', timeout: 'Automatic checking has stopped. Check again whenever you like.',
    check: 'Check now', checking: 'Checking…', otpLabel: 'OTP you received (not your PIN)', otpSend: 'Send code', otpNote: 'Never enter your PIN here.',
    safeRetry: 'Safe retry', safeNote: 'No reference received. Retrying reuses the same request, with no new charge.',
    uncertain: 'The server reply was lost. Your request may exist: verify it safely (same request, no duplicate).', verifySame: 'Verify the same request',
    reviewMsg: 'Your payment is under review. Contact support; no new charge will be made.', support: 'Contact support',
    failedMsg: 'The payment did not go through. You can start a new one.', again: 'New payment', okMsg: 'Your balance has been credited.', history: 'View history', home: 'Back to Top up',
    err: 'Something went wrong. This does not confirm a failure: you can retry with no risk of duplicates.', loadErr: 'Status unavailable for now.', locked: 'A payment is in progress: fields are locked.',
    waveManual: 'For Wave Côte d’Ivoire, choose manual payment.',
  },
} satisfies Record<PayLang, Record<string, string>>;

const sigOf = (p: { amount: number; operator: string; payer_phone: string }) => JSON.stringify({ amount: p.amount, operator: p.operator, payer_phone: p.payer_phone });
const isOk = (r?: PaymentRequest | null) => !!r && r.status === 'successful' && !!r.credited_at;

export function DirectPay({ onManual }: { onManual: () => void }) {
  const { lang } = usePayLang(); const t = D[lang]; useTitle(t.title);
  const a = useAccount(); const qc = useQueryClient();
  const loaded = useMemo(() => loadDraft(a.id), [a.id]); const draft = loaded.draft;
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

  // Resume an open request for the exact amount after reload / lost response. Never creates anything.
  useEffect(() => {
    if (tracked || !draft || !listQ.data) return;
    const m = listQ.data.find((r) => r.amount === draft.amount && (OPEN.includes(r.status) || r.status === 'review'));
    if (m) { setTracked(m.id); setSel(m.operator); setPhone(m.payer_phone.replace(prefix, '')); setUncertain(null); }
  }, [listQ.data, tracked, draft, prefix]);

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
    done.current = req.id; clearIdem(a.id, KIND, sigOf(req)); clearDraft(a.id); refreshAll(qc);
  }, [req, a.id, qc]);

  useEffect(() => {
    if (req?.status === 'failed') clearIdem(a.id, KIND, sigOf(req));
  }, [req, a.id]);
  const unresolved = (!!req && !isOk(req) && req.status !== 'failed') || !!uncertain || create.isPending || retry.isPending || (!!tracked && !req) || !listQ.isSuccess || listQ.isFetching;
  const chosen = ops.find((o) => o.id === sel) || ops[0];

  const storageMsg = (e: unknown) => (e instanceof Error && /stockage/i.test(e.message) ? t.storage : t.err);
  const post = (body: { amount: number; operator: string; payer_phone: string }) => {
    if (busy.current) return; busy.current = true; setErr('');
    let client_request_id: string;
    try {
      client_request_id = idemId(a.id, KIND, sigOf(body));
      if (draft) writeDraft(a.id, { ...draft, payer_phone: body.payer_phone, direct_operator: body.operator });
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
    if (!digits || (c?.length && digits.length !== c.length)) return setErr(t.phoneBad);
    post({ amount: draft.amount, operator: chosen.id, payer_phone: `${prefix}${digits}` });
  };
  const doRetry = (withOtp: boolean) => {
    if (!req || busy.current) return; busy.current = true; setErr('');
    const data = withOtp ? { otp: otp.trim() } : {}; setOtp('');
    retry.mutate({ id: req.id, data }, {
      onSuccess: (r) => { busy.current = false; qc.setQueryData(getGetPaymentRequestQueryKey(r.id), r); listQ.refetch(); },
      onError: () => { busy.current = false; setErr(t.err); },
    });
  };
  const again = () => { if (req) clearIdem(a.id, KIND, sigOf(req)); setTracked(null); setErr(''); setOtp(''); };

  const wrap = (children: React.ReactNode, step: string) => <PaymentFrame className="deposit-page deposit-page--operator oep-direct" step={step}><main className="oep-page"><section className="deposit-card"><div className="deposit-content"><div className="deposit-body">{children}</div></div></section></main></PaymentFrame>;
  if (!draft) return wrap(<div className="deposit-missing" role="alert"><p>{loaded.error ? t.storage : t.missing}</p><Link href="/recharge">{t.back}</Link></div>, 'direct-missing');
  if (opsQ.isLoading) return wrap(<div className="skel" style={{ height: 120 }} aria-label={t.loadingOps} />, 'direct-loading');
  if (opsQ.isError) return wrap(<><p className="deposit-form-status" role="alert">{t.opsDown} <button type="button" onClick={() => opsQ.refetch()}>{t.retry}</button></p><button type="button" className="deposit-action" onClick={onManual}>{t.manual}</button></>, 'direct-error');

  const stKey = req ? (isOk(req) ? 'st_ok' : req.status === 'successful' ? 'st_verify' : (`st_${req.status}` as keyof typeof t)) : null;
  const head = <><header className="deposit-card-header"><h1 className="deposit-brand"><span>Open-Ear</span> <em>Pay</em><small>{t.sub}</small></h1><Link className="deposit-close" href="/recharge" aria-label="×">×</Link></header>
    <div className="deposit-amount-bar"><span className="deposit-amount-label">{t.amount}</span><strong className="deposit-amount-value" data-testid="text-amount">{fcfa(req?.amount ?? draft.amount)}</strong></div></>;

  if (req && isOk(req)) return wrap(<>{head}<p className="deposit-form-status" role="status" data-testid="status-direct-ok">{t.st_ok}. {t.okMsg}</p><Link className="deposit-result" href="/recharge/history">{t.history}</Link><Link href="/recharge" className="oep-allreq">{t.home}</Link></>, 'direct-success');

  const unknownNoRef = !!req && !req.reference && req.status === 'unknown';
  const otpReq = !!req && req.status === 'otp_required';
  return wrap(<>
    {head}
    {req && stKey && <div className="deposit-ussd-card" role="status" data-testid="status-direct">
      <h2 className="deposit-ussd-heading">{t[stKey]}</h2>
      {req.reference && <p className="deposit-ussd-note">{t.ref} {req.reference}</p>}
      {req.ussd && (otpReq || !req.reference) && <><p className="deposit-ussd-instructions">{t.ussd}</p><div className="deposit-ussd-code">{req.ussd}</div></>}
      {polling && !timedOut && <p className="deposit-ussd-note">{t.waitHint}</p>}
      {polling && timedOut && <p className="deposit-ussd-note">{t.timeout}</p>}
      {req.reference && OPEN.includes(req.status) && (timedOut || !polling) && <button type="button" className="deposit-action" disabled={one.isFetching} onClick={() => { setTimedOut(false); one.refetch(); }}>{one.isFetching ? t.checking : t.check}</button>}
      {req.status === 'successful' && !req.credited_at && <button type="button" className="deposit-action" disabled={one.isFetching} onClick={() => { setTimedOut(false); one.refetch(); }}>{t.check}</button>}
      {unknownNoRef && <><p className="deposit-ussd-note">{t.safeNote}</p><button type="button" className="deposit-result" disabled={retry.isPending} onClick={() => doRetry(false)}>{t.safeRetry}</button></>}
      {otpReq && <form onSubmit={(e) => { e.preventDefault(); if (otp.trim()) doRetry(true); }} autoComplete="off">
        <label className="deposit-phone-label" htmlFor="direct-otp">{t.otpLabel}</label>
        <div className="deposit-phone-wrap"><input className="deposit-phone-input" id="direct-otp" value={otp} onChange={(e) => setOtp(e.target.value.slice(0, 16))} maxLength={16} inputMode="numeric" autoComplete="off" data-testid="input-otp" /></div>
        <p className="deposit-ussd-note">{t.otpNote}</p>
        <button className="deposit-result" type="submit" disabled={!otp.trim() || retry.isPending}>{retry.isPending ? t.paying : t.otpSend}</button></form>}
      {req.status === 'review' && <><p className="deposit-ussd-note">{t.reviewMsg}</p><Link className="deposit-action" href="/support">{t.support}</Link></>}
      {req.status === 'failed' && <><p className="deposit-ussd-note">{t.failedMsg}</p><button type="button" className="deposit-result" onClick={again}>{t.again}</button></>}
    </div>}
    {tracked && !req && one.isError && <p className="deposit-form-status" role="alert">{t.loadErr} <button type="button" onClick={() => one.refetch()}>{t.retry}</button></p>}
    {uncertain && !tracked && <div className="deposit-form-status" role="alert"><p>{t.uncertain}</p><button type="button" disabled={create.isPending} onClick={() => post(uncertain)}>{t.verifySame}</button></div>}
    {!req && <form onSubmit={submit} noValidate>
      <h2 className="deposit-section-title">{t.pick}</h2>
      <div className="deposit-operator-set"><div className="deposit-operator-options" role="group" aria-label={t.group}>
        {ops.map((o) => <div key={o.id} className="deposit-operator-choice"><button type="button" className="deposit-operator" disabled={unresolved} aria-pressed={chosen?.id === o.id} onClick={() => setSel(o.id)} data-testid={`operator-${o.id}`}><span className="deposit-operator-name">{o.name}</span><span className="deposit-check" aria-hidden="true">✓</span></button></div>)}
      </div></div>
      <label className="deposit-phone-label" htmlFor="direct-phone">{t.phone}</label>
      <div className="deposit-phone-wrap"><span className="deposit-phone-prefix">{prefix}</span>
        <input className="deposit-phone-input" id="direct-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder={t.phonePh} maxLength={24} value={phone} disabled={unresolved} onChange={(e) => setPhone(e.target.value)} data-testid="input-payer-phone" /></div>
      <button className="deposit-submit" type="submit" disabled={unresolved || !chosen} data-testid="button-submit"><span>{create.isPending ? t.paying : t.pay}</span> <span aria-hidden="true">→</span></button>
      <p className="deposit-form-warning">{unresolved ? t.locked : t.explicit}</p>
    </form>}
    {listQ.isError && <p className="deposit-form-status" role="alert">{t.loadErr} <button type="button" onClick={() => listQ.refetch()}>{t.retry}</button></p>}
    {err && <p className="deposit-form-status" role="alert" data-testid="status-error">{err}</p>}
    {!unresolved && !(req && req.status === 'review') && <><button type="button" className="oep-allreq" onClick={onManual} data-testid="button-manual">{t.manual}</button>{a.country === '+225' && <p className="deposit-ussd-note">{t.waveManual}</p>}</>}
  </>, `direct-${req?.status ?? 'form'}`);
}
