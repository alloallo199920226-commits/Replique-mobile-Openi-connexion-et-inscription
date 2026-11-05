import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useSearch } from 'wouter';
import { getGetSonaraOperatorsQueryKey, useCreateManualDeposit, useGetCountries, useGetSonaraOperators } from '@workspace/api-client-react';
import type { Resource } from '@workspace/api-client-react';
import '../styles/payment.css';
import { BASE, useTitle } from '../lib/ui';
import { errMsg, fcfa, str } from '../lib/api';
import { useAccount, useConfig } from '../lib/session';
import { DirectPay } from './DirectPay';
import { clearDraft, clearIdem, DRAFT_TTL, idemId, loadDraft, refreshAll, writeDraft, StoreError } from '../lib/idem';
import { dialCode, norm, ussdFor, useChannels } from '../lib/channels';
import { ManualDepositList } from '../components/ManualDeposits';
import { PaymentFrame } from '../components/PaymentFrame';
import { usePayLang } from '../lib/payI18n';
import { useQueryClient } from '@tanstack/react-query';

type PayText = ReturnType<typeof usePayLang>['t'];
type PayIssue = { key: 'noOperator' | 'phoneInvalid' | 'refInvalid' | 'storageError' | 'server'; detail?: string };
type CopyKey = 'cName' | 'cAcct' | 'cAmt' | 'cCode';
function issueText(issue: PayIssue, t: PayText, length?: number, prefix?: string) {
  if (issue.key === 'phoneInvalid') return t.phoneInvalid(length, prefix);
  if (issue.key === 'server') return `${t.errPrefix}: ${issue.detail} ${t.retrySafe}`;
  return t[issue.key];
}
const draftError = (detail: string, t: PayText) => detail.startsWith('Le stockage de session') ? t.storageError : detail;

const Shield = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 19 5v5.8c0 4.5-2.9 8-7 10.7-4.1-2.7-7-6.2-7-10.7V5l7-2.5Z" /><path d="m8.5 11.8 2.2 2.2 4.8-5" /></svg>;
const Bolt = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2 5 13h5l-.5 9L19 10h-5.5L13.5 2Z" /></svg>;
const Support = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13v-2a8 8 0 0 1 16 0v2" /><path d="M4 12H2.8A1.8 1.8 0 0 0 1 13.8v2.4A1.8 1.8 0 0 0 2.8 18H5v-6Zm16 0h1.2a1.8 1.8 0 0 1 1.8 1.8v2.4a1.8 1.8 0 0 1-1.8 1.8H19v-6ZM19 18c-.7 2-2.4 3-5 3" /></svg>;
const Back = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>;

function Assurances({ t }: { t: ReturnType<typeof usePayLang>['t'] }) {
  return <ul className="oep-assurances" aria-label={t.svcInfo}>
    <li><Shield /><span><strong>{t.a1}</strong><small>{t.a1s}</small></span></li>
    <li><Bolt /><span><strong>{t.a2}</strong><small>{t.a2s}</small></span></li>
    <li><Support /><span><strong>{t.a3}</strong><small>{t.a3s}</small></span></li>
  </ul>;
}
const Wave = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="15" cy="4" r="2" /><path d="m5 8 5-2 5 4 4-3M12 8l-3 6 5 3-2 5M9 14l-6 6" /></svg>;
function Top({ sub, alt }: { sub: string; alt: string }) {
  return <section className="oep-top" aria-label="ATHLON WORLD Pay"><div className="oep-top-brand"><span className="oep-mark"><Wave /></span><div><p className="oep-top-name">ATHLON WORLD <em>Pay</em></p><p className="oep-top-sub">{sub}</p></div></div><img className="oep-top-img" src={`${BASE}photos/athlon-bank-hero.webp`} alt={alt} /></section>;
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

function ManualChooseOperator({ onDirect }: { onDirect?: () => void }) {
  const { t, lang } = usePayLang(); useTitle(t.titleOp);
  const a = useAccount(); const [, nav] = useLocation();
  const loaded = useMemo(() => loadDraft(a.id), [a.id]); const draft = loaded.draft;
  const { q, list } = useChannels();
  const countries = useGetCountries();
  const c = countries.data?.find((x) => x.code === a.country);
  const prefix = dialCode(c?.code || a.country);
  const [sel, setSel] = useState(draft?.channel_id || '');
  const [phone, setPhone] = useState((draft?.payer_phone || '').replace(prefix, ''));
  const [err, setErr] = useState<PayIssue | null>(null);
  const clock = useClock((draft?.created_at ?? 0) + DRAFT_TTL);
  const chosen = list.find((r) => r.id === sel) || list[0];
  if (!draft) return <PaymentFrame className="deposit-page deposit-page--operator" step="operator-missing"><main className="oep-page"><section className="deposit-card"><div className="deposit-missing" role="alert"><p data-testid="status-draft-error">{draftError(loaded.error, t) || t.missingOp}</p><Link href="/recharge" data-testid="link-back-recharge">{t.backToRecharge}</Link></div></section></main></PaymentFrame>;
  const submit = (e: FormEvent) => {
    e.preventDefault(); setErr(null);
    const digits = phone.replace(/\D/g, '');
    if (!chosen) return setErr({ key: 'noOperator' });
    if (!digits || (c?.length && digits.length !== c.length)) return setErr({ key: 'phoneInvalid' });
    try { writeDraft(a.id, { ...draft, channel_id: chosen.id, payer_phone: `${prefix}${digits}`, created_at: draft.created_at }); } catch (e2) { return setErr({ key: e2 instanceof StoreError ? 'storageError' : 'server', detail: (e2 as Error).message }); }
    nav('/confirmation-depot');
  };
  return (
    <PaymentFrame className="deposit-page deposit-page--operator" step="operator">
      <main className="oep-page">
        <Link className="oep-back" href="/recharge" aria-label={t.backRecharge} data-testid="link-back"><Back /></Link>
        <Top sub={t.subOp} alt={t.topImg} />
        <Assurances t={t} />
        <section className="deposit-card" aria-labelledby="deposit-title">
          <div className="deposit-content">
            <header className="deposit-card-header">
              <span className="oep-mark oep-mark--sm"><Wave /></span><h1 className="deposit-brand" id="deposit-title"><span>ATHLON WORLD</span> <em>Pay</em><small>{t.tagline}</small></h1>
              <div className="deposit-heading-tools"><span className="deposit-timer" aria-label={t.timeLeft} data-testid="text-timer">{clock}</span></div>
              <Link className="deposit-close" href="/recharge" aria-label={t.close}>×</Link>
            </header>
            <div className="deposit-body">
              <div className="deposit-amount-bar"><span className="deposit-amount-label">{t.amountLabel}</span><strong className="deposit-amount-value" data-testid="text-amount">{fcfa(draft.amount)}</strong></div>
              <h2 className="deposit-section-title">{t.pickMode}</h2>
              {q.isLoading && <div className="skel" style={{ height: 60 }} />}
              {q.isError && <p className="deposit-form-status" role="alert">{t.channelsDown} : {errMsg(q.error)} <button type="button" onClick={() => q.refetch()} data-testid="button-retry">{t.retry}</button></p>}
              {q.isSuccess && list.length === 0 && <p className="deposit-form-status deposit-channel-empty" role="alert" data-testid="status-no-channel">{t.noChannel}</p>}
              <div className="deposit-operator-set"><div className="deposit-operator-options" role="group" aria-label={t.operatorGroup}>
                {list.map((r) => <div key={r.id} className="deposit-operator-choice"><Logo r={r} />
                  <button type="button" className="deposit-operator" aria-pressed={chosen?.id === r.id} onClick={() => setSel(r.id)} data-testid={`operator-${r.id}`}><span className="deposit-operator-name">{str(r.data.operator)}</span><span className="deposit-check" aria-hidden="true">✓</span></button></div>)}
              </div></div>
              <form onSubmit={submit} noValidate>
                <label className="deposit-phone-label" htmlFor="deposit-phone">{t.phoneLabel}</label>
                <div className="deposit-phone-wrap"><span className="deposit-phone-prefix">{prefix}</span>
                  <input className="deposit-phone-input" id="deposit-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder={t.phonePh} maxLength={24} value={phone} onChange={(e) => setPhone(e.target.value)} data-testid="input-payer-phone" /></div>
                <p className="deposit-form-warning">{t.phoneWarn}</p>
                {onDirect && <button type="button" className="oep-allreq" onClick={onDirect} data-testid="button-direct">{lang === 'fr' ? 'Paiement direct' : 'Direct payment'}</button>}
                <button className="deposit-submit" type="submit" disabled={!chosen} data-testid="button-submit"><span>{t.submit}</span> <span aria-hidden="true">→</span></button>
                {err && <p className="deposit-form-status" role="alert" data-testid="status-error">{issueText(err, t, c?.length, prefix)}</p>}
              </form>
              <p className="deposit-notice"><span className="oep-notice-mark" aria-hidden="true">i</span><span className="oep-notice-copy"><strong>{t.noticeB}</strong> {t.notice}</span></p>
            </div>
          </div>
        </section>
      </main>
    </PaymentFrame>
  );
}

export function ChooseOperator() {
  const cfg = useConfig();
  const ops = useGetSonaraOperators({ query: { queryKey: getGetSonaraOperatorsQueryKey(), staleTime: 30_000 } });
  const search = useSearch();
  const [, navigate] = useLocation();
  const manual = new URLSearchParams(search).get('mode') === 'manual';
  const hasDirect = !!cfg.data?.sonar_configured && (ops.data?.length ?? 0) > 0;
  if (!manual && (cfg.isLoading || ops.isLoading)) return <PaymentFrame className="deposit-page" step="operator-loading"><main className="oep-page"><section className="deposit-card"><div className="skel" style={{ height: 160 }} /></section></main></PaymentFrame>;
  if (hasDirect && !manual) return <DirectPay />;
  return <ManualChooseOperator onDirect={hasDirect ? () => navigate('/choisir-operateur') : undefined} />;
}

export function DepositConfirmation() {
  const { lang, t } = usePayLang(); useTitle(t.titleConf);
  const a = useAccount(); const qc = useQueryClient(); const [, nav] = useLocation();
  const loaded = loadDraft(a.id); const draft = loaded.draft;
  const { q, list } = useChannels();
  const ch = list.find((r) => r.id === draft?.channel_id);
  const mut = useCreateManualDeposit();
  const [ref, setRef] = useState(''); const [msg, setMsg] = useState<CopyKey | 'denied' | null>(null); const [err, setErr] = useState<PayIssue | null>(null);
  const clock = useClock((draft?.created_at ?? 0) + DRAFT_TTL);
  const copy = async (txt: string, label: CopyKey) => { try { await navigator.clipboard.writeText(txt); setMsg(label); } catch { setMsg('denied'); } };
  const wrap = (children: React.ReactNode, step = 'confirmation') => <PaymentFrame className="deposit-page deposit-page--confirmation" step={step}><main className="oep-page oep-page--confirm">{children}</main></PaymentFrame>;
  if (!draft) return wrap(<section className="deposit-card"><div className="deposit-missing" role="alert"><p data-testid="status-draft-error">{draftError(loaded.error, t) || t.missingConf}</p><Link href="/recharge/history" data-testid="link-history">{t.seeRequests}</Link><br /><Link href="/recharge">{t.backToRecharge}</Link></div></section>, 'confirmation-missing');
  if (q.isLoading) return wrap(<section className="deposit-card"><div className="skel" style={{ height: 160 }} /></section>, 'confirmation-loading');
  if (!ch || !draft.payer_phone) return wrap(<section className="deposit-card"><div className="deposit-missing" role="alert"><p>{t.chooseFirst}</p><Link href="/choisir-operateur" data-testid="link-choose">{t.chooseOp}</Link></div></section>, 'confirmation-no-channel');
  const ussd = ussdFor(ch, draft.amount);
  const merchant = str(ch.data.beneficiary); const account = str(ch.data.merchant_account);
  const refOk = ref.trim().length >= 3;
  const submit = (e: FormEvent) => {
    e.preventDefault(); setErr(null);
    if (!refOk) return setErr({ key: 'refInvalid' });
    const body = { amount: draft.amount, channel_id: ch.id, payer_phone: draft.payer_phone as string, receipt_reference: ref.trim() };
    const sig = JSON.stringify(body);
    let client_request_id: string;
    try { client_request_id = idemId(a.id, 'deposit', sig); } catch (e2) { return setErr({ key: e2 instanceof StoreError ? 'storageError' : 'server', detail: (e2 as Error).message }); }
    mut.mutate({ data: { ...body, client_request_id } }, {
      onSuccess: () => { clearIdem(a.id, 'deposit', sig); clearDraft(a.id); refreshAll(qc); nav('/recharge/history'); },
      onError: (er) => setErr({ key: 'server', detail: errMsg(er) }),
    });
  };
  return wrap(<>
    <Top sub={t.subConf} alt={t.topImg} />
    <section className="deposit-card"><div className="deposit-content">
      <header className="deposit-confirmation-header">
        <div className="signature-operator"><span className="signature-operator-logo"><Logo r={ch} /></span><strong className="deposit-selected-operator">{str(ch.data.operator)}</strong></div>
        <time className="deposit-timer" data-testid="text-timer">{clock}</time>
        <Link className="deposit-close" href="/recharge" aria-label={t.close}>×</Link>
      </header>
      <div className="deposit-body">
        <div className="deposit-details">
          <div className="deposit-detail-card"><span className="deposit-detail-label">{t.merchantName}</span><strong className="deposit-detail-value" data-testid="text-merchant">{merchant}</strong><button className="deposit-copy" type="button" onClick={() => copy(merchant, 'cName')} data-testid="copy-merchant">{t.copy}</button></div>
          <div className="deposit-detail-card"><span className="deposit-detail-label">{t.merchantAcct}</span><strong className="deposit-detail-value" data-testid="text-account">{account}</strong><button className="deposit-copy" type="button" onClick={() => copy(account, 'cAcct')} data-testid="copy-account">{t.copy}</button></div>
          <div className="deposit-detail-card"><span className="deposit-detail-label">{t.amount}</span><strong className="deposit-detail-value" data-testid="text-amount">{fcfa(draft.amount)}</strong><button className="deposit-copy" type="button" onClick={() => copy(String(draft.amount), 'cAmt')} data-testid="copy-amount">{t.copy}</button></div>
        </div>
        {ussd ? <section className="deposit-ussd-card" aria-labelledby="ussd-heading">
          <h2 className="deposit-ussd-heading" id="ussd-heading">{t.ussd}</h2>
          <p className="deposit-ussd-instructions">{t.ussdHow}</p>
          <div className="signature-code-wrap"><div className="deposit-ussd-code" data-testid="text-ussd">{ussd || t.noCode}</div>
            <button className="deposit-copy deposit-inline-copy" type="button" disabled={!ussd} onClick={() => copy(ussd, 'cCode')} data-testid="copy-ussd">{t.copy}</button></div>
          <div className="deposit-ussd-actions">
            {ussd ? <a className="deposit-action deposit-action--primary" href={`tel:${ussd.replace(/#/g, '%23')}`} data-testid="link-dial">{t.dial}</a> : <span className="deposit-action deposit-action--primary" aria-disabled="true">{t.dial}</span>}
            <button className="deposit-action" type="button" disabled={!ussd} onClick={() => copy(ussd, 'cCode')}>{t.copyCode}</button>
          </div>
          {msg && <p className="deposit-ussd-note" role="status">{msg === 'denied' ? t.copyDenied : t.copied(t[msg])}</p>}
          <p className="deposit-ussd-note">{t.noPin}</p>
        </section> : <section className="deposit-ussd-card" data-testid="manual-app-instructions">
          <h2 className="deposit-ussd-heading">{t.appPayment}</h2>
          <p className="deposit-ussd-instructions">{t.appPaymentHow}</p>
          <p className="deposit-ussd-note">{t.noPin}</p>
        </section>}
        <form className="deposit-validation" onSubmit={submit} aria-label={t.valForm}>
          <h2 className="deposit-validation-title">{t.valForm}</h2>
          <p className="deposit-validation-status">{t.valInfo}</p>
          <label className="deposit-phone-label" htmlFor="receipt">{t.refLabel}</label>
          <div className="deposit-phone-wrap"><input className="deposit-phone-input" id="receipt" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={160} autoComplete="off" placeholder={t.refPh} data-testid="input-receipt" /></div>
          <button className="deposit-result" type="submit" disabled={!refOk || mut.isPending} data-testid="button-submit-receipt">{mut.isPending ? t.sending : t.sendProof}</button>
          {err && <p className="deposit-result-message" role="alert" data-testid="status-error">{issueText(err, t)}</p>}
        </form>
        <div className="deposit-payer-card"><div><span className="deposit-payer-label">{t.payerUsed}</span><strong className="deposit-payer-value" data-testid="text-payer">{draft.payer_phone}</strong></div><Link className="deposit-modify" href="/choisir-operateur" data-testid="link-modify">{t.modify}</Link></div>
        <div className="oep-recent"><h3>{t.recent}</h3><ManualDepositList limit={1} lang={lang} /><Link href="/recharge/history" className="oep-allreq" data-testid="link-history-all">{t.allRequests}</Link></div>
        <p className="deposit-notice"><strong>{t.manualB}</strong> <span>{t.manualN}</span></p>
      </div>
    </div></section>
  </>);
}
