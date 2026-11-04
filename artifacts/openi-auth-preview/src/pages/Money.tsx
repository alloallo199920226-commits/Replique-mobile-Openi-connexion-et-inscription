import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetOwnedProductsQueryKey, getGetProductsQueryKey, getGetWalletsQueryKey,
  useCreateWallet, useDeleteWallet, useGetCountries, useGetOwnedProducts, useGetProducts, useGetWallets,
  usePurchaseProduct, useRequestWithdrawal,
} from '@workspace/api-client-react';
import type { Resource, Wallet } from '@workspace/api-client-react';
import { ErrorBox, Loading, Modal, Page, photo } from '../lib/ui';
import { errMsg, fcfa, str } from '../lib/api';
import { useAccount } from '../lib/session';
import { clearIdem, idemId, refreshAll } from '../lib/idem';
import { dialCode } from '../lib/channels';
import AthlonProducts from './AthlonProducts';
import AthlonWithdraw from './AthlonWithdraw';
import AthlonBank, { type BankWallet } from './AthlonBank';

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

export { Tasks } from './Tasks';

/* ---------- Products ---------- */
export function Products() {
  const a = useAccount(); const qc = useQueryClient(); const [, nav] = useLocation();
  const q = useGetProducts({ query: { staleTime: 30_000, refetchOnMount: 'always', queryKey: getGetProductsQueryKey() } });
  const [sel, setSel] = useState<Resource | null>(null); const [err, setErr] = useState('');
  const mut = usePurchaseProduct();
  const list = (q.data || []).filter((p) => p.active).sort((x, y) => num(x.data.price) - num(y.data.price));
  const buy = () => {
    if (!sel || mut.isPending) return; setErr('');
    const price = num(sel.data.price);
    const sig = `${sel.id}|${price}`;
    let client_request_id: string;
    try { client_request_id = idemId(a.id, 'purchase', sig); } catch (e) { return setErr((e as Error).message); }
    mut.mutate({ data: { product_id: sel.id, client_request_id, expected_price: price } }, {
      onSuccess: () => { clearIdem(a.id, 'purchase', sig); setSel(null); refreshAll(qc).finally(() => nav('/products/active')); },
      onError: (e) => setErr(`${errMsg(e)} Vous pouvez réessayer : la même demande ne sera jamais débitée deux fois.`),
    });
  };
  const short = sel ? a.balance < num(sel.data.price) : false;
  return (<AthlonProducts
    products={list}
    loading={q.isLoading}
    error={q.isError ? `Produits indisponibles : ${errMsg(q.error)}` : ''}
    retry={() => q.refetch()}
    onSelect={(product) => { setErr(''); setSel(product); }}
  >
    {sel && <Modal onClose={() => { if (!mut.isPending) setSel(null); }} label="Confirmer l'achat">
      <div className="body" style={{ paddingTop: 20 }}>
        <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>Confirmer l'achat</h2>
        <p style={{ margin: '4px 0' }}><b>{str(sel.data.name)}</b></p>
        <p style={{ margin: '4px 0' }}>Prix : <b data-testid="text-confirm-price">{fcfa(num(sel.data.price))}</b></p>
        {sel.data.daily_income != null && <p style={{ margin: '4px 0' }}>Revenu : {fcfa(num(sel.data.daily_income))} par jour, premier versement 24 h après l'achat, pendant {str(sel.data.duration_days)} jours.</p>}
        <p style={{ margin: '4px 0' }}>Votre solde : {fcfa(a.balance)}</p>
        {short && <p className="err" role="alert" style={{ margin: '6px 0' }} data-testid="status-insufficient">Solde insuffisant : rechargez votre compte pour acheter ce produit.</p>}
        {err && <p className="err" role="alert" style={{ margin: '6px 0' }} data-testid="status-purchase-error">{err}</p>}
      </div>
      <div style={{ padding: '8px 16px 16px', display: 'grid', gap: 8 }}>
        <button className="btn full" onClick={buy} disabled={mut.isPending || short} data-testid="button-confirm-purchase">{mut.isPending ? 'Achat en cours…' : 'Confirmer l\'achat'}</button>
        {short && <Link href="/recharge" className="btn full wh" data-testid="link-recharge">Recharger</Link>}
        <button className="btn full wh" onClick={() => setSel(null)} disabled={mut.isPending} data-testid="button-cancel-purchase">Annuler</button>
      </div></Modal>}
  </AthlonProducts>);
}

/* ---------- Bank / wallets ---------- */
export function Bank() {
  const qc = useQueryClient(); const a = useAccount();
  const q = useGetWallets({ query: { queryKey: getGetWalletsQueryKey(), staleTime: 0, refetchOnMount: 'always' } }); const add = useCreateWallet(); const del = useDeleteWallet();
  const countries = useGetCountries();
  const c = countries.data?.find((x) => x.code === a.country); const prefix = dialCode(c?.code || a.country);
  const [ch, setCh] = useState(''); const [holder, setHolder] = useState(''); const [num, setNum] = useState(''); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const [toDelete, setToDelete] = useState<BankWallet | null>(null);
  const submitting = useRef(false); const deleting = useRef(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (submitting.current || deleting.current || add.isPending || del.isPending) return;
    setErr(''); setOk('');
    if (countries.isLoading || countries.isError || !c) return setErr('Les règles du pays sont indisponibles. Veuillez réessayer.');
    const digits = num.replace(/\D/g, '');
    if (!['Moov', 'MTN', 'Orange', 'Togocom', 'Wave'].includes(ch)) return setErr('Sélectionnez la banque ou l\'opérateur.');
    if (!holder.trim()) return setErr('Le nom du titulaire est requis.');
    if (holder.trim().length > 120) return setErr('Le nom du titulaire ne doit pas dépasser 120 caractères.');
    if (!digits || (c?.length && digits.length !== c.length)) return setErr(`Saisissez un numéro de compte valide${c?.length ? ` de ${c.length} chiffres` : ''}.`);
    submitting.current = true;
    add.mutate({ data: { operator: ch as 'Moov' | 'MTN' | 'Orange' | 'Togocom' | 'Wave', phone: `${prefix}${digits}`, holder: holder.trim() } }, {
      onSuccess: (wallet) => {
        qc.setQueryData<Wallet[]>(getGetWalletsQueryKey(), (old) => [wallet, ...(old || []).filter((w) => w.id !== wallet.id)]);
        setHolder(''); setNum(''); setOk('Compte enregistré.');
        void qc.invalidateQueries({ queryKey: getGetWalletsQueryKey() });
      },
      onError: (e2) => setErr(errMsg(e2)),
      onSettled: () => { submitting.current = false; },
    });
  };
  const remove = () => {
    if (!toDelete || deleting.current || submitting.current || del.isPending || add.isPending) return;
    deleting.current = true; setErr(''); setOk('');
    const id = toDelete.id;
    del.mutate({ id }, {
      onSuccess: () => {
        qc.setQueryData<Wallet[]>(getGetWalletsQueryKey(), (old) => old?.filter((w) => w.id !== id));
        setToDelete(null); setOk('Compte supprimé.');
        void qc.invalidateQueries({ queryKey: getGetWalletsQueryKey() });
      },
      onError: (e2) => { setErr(errMsg(e2)); setToDelete(null); },
      onSettled: () => { deleting.current = false; },
    });
  };
  return <AthlonBank operator={ch} onOperatorChange={setCh} holder={holder} onHolderChange={setHolder} phone={num} onPhoneChange={setNum}
    prefix={prefix} countryLoading={countries.isLoading} countryError={countries.isError ? errMsg(countries.error) : countries.isSuccess && !c ? 'Pays du compte indisponible.' : undefined}
    onRetryCountries={() => { void countries.refetch(); }} wallets={q.data || []} walletsLoading={q.isLoading}
    walletsError={q.isError ? errMsg(q.error) : undefined} onRetryWallets={() => { void q.refetch(); }}
    pending={add.isPending} deletingId={del.isPending ? toDelete?.id : undefined} error={err} success={ok}
    onSubmit={submit} onRequestDelete={(wallet) => { if (!add.isPending && !del.isPending) { setErr(''); setOk(''); setToDelete(wallet); } }}>
    {toDelete && <Modal label="Supprimer ce compte ?" onClose={() => { if (!del.isPending) setToDelete(null); }}>
      <div className="body" style={{ padding: 20, color: '#101b49' }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 20 }}>Supprimer ce compte ?</h2>
        <p style={{ overflowWrap: 'anywhere' }}>{toDelete.operator} — {toDelete.phone}</p>
        <p>Ce compte ne sera plus proposé pour vos prochains retraits. Vos opérations existantes ne sont pas modifiées.</p>
        <div style={{ display: 'grid', gap: 10 }}>
          <button type="button" className="btn full" onClick={remove} disabled={del.isPending} data-testid="button-confirm-delete">{del.isPending ? 'Suppression…' : 'Confirmer la suppression'}</button>
          <button type="button" className="btn full wh" onClick={() => setToDelete(null)} disabled={del.isPending} data-testid="button-cancel-delete">Annuler</button>
        </div>
      </div>
    </Modal>}
  </AthlonBank>;
}

/* ---------- Withdraw ---------- */
const MIN = 1500; const netOf = (g: number) => g - Math.floor((g * 20) / 100);
export function Withdraw() {
  const a = useAccount(); const qc = useQueryClient();
  const wq = useGetWallets(); const owned = useGetOwnedProducts({ query: { queryKey: getGetOwnedProductsQueryKey(), staleTime: 0, refetchOnMount: 'always' } });
  const mut = useRequestWithdrawal();
  const [wid, setWid] = useState(''); const [amt, setAmt] = useState(''); const [err, setErr] = useState(''); const [done, setDone] = useState<{ amount: number; net: number } | null>(null);
  useEffect(() => { if (!wid && wq.data?.length === 1) setWid(wq.data[0].id); }, [wq.data, wid]);
  const g = Number(amt) || 0; const net = netOf(g);
  const hasProduct = owned.data?.items.some((p) => new Date(p.created_at).getTime() + Number(p.snapshot.duration_days) * 86400000 > Date.now())
    || a.vip?.some((v) => !v.revoked_at && new Date(String(v.expires_at)).getTime() > Date.now());
  const blocked = a.blocked || a.banned || a.withdrawals_blocked;
  const msgs: string[] = [];
  if (!wid) msgs.push('Sélectionnez un compte de retrait.');
  if (g < MIN) msgs.push(`Le montant minimum est de ${fcfa(MIN)}.`);
  else if (g > a.balance) msgs.push('Solde insuffisant.');
  if (owned.isSuccess && !hasProduct) msgs.push('Un produit acheté encore valide ou un VIP administratif actif est nécessaire.');
  const can = msgs.length === 0 && !blocked && !mut.isPending && owned.isSuccess;
  const submit = (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (!can) return;
    const sig = `${wid}|${g}`;
    let client_request_id: string;
    try { client_request_id = idemId(a.id, 'withdraw', sig); } catch (e2) { return setErr((e2 as Error).message); }
    mut.mutate({ data: { client_request_id, wallet_id: wid, amount: g } }, {
      onSuccess: (r) => { clearIdem(a.id, 'withdraw', sig); setDone({ amount: r.amount, net: r.received_amount }); setAmt(''); refreshAll(qc); },
      onError: (e2) => setErr(`${errMsg(e2)} Vous pouvez réessayer : une même demande ne sera jamais débitée deux fois.`),
    });
  };
  return <AthlonWithdraw
    balance={a.balance}
    wallets={wq.data}
    selectedWallet={wid}
    onWalletChange={setWid}
    walletLoading={wq.isLoading}
    walletError={wq.isError ? `Comptes indisponibles : ${errMsg(wq.error)}` : ''}
    retryWallets={() => wq.refetch()}
    amount={amt}
    onAmountChange={(value) => setAmt(value.replace(/\D/g, '').slice(0, 9))}
    net={net}
    gross={g}
    blocked={blocked}
    hints={msgs}
    canSubmit={can}
    pending={mut.isPending}
    error={err}
    done={done}
    eligibilityLoading={owned.isLoading}
    eligibilityError={owned.isError ? `Vérification de l’éligibilité impossible : ${errMsg(owned.error)}` : ''}
    onSubmit={submit}
    formatAmount={fcfa}
  />;
}
