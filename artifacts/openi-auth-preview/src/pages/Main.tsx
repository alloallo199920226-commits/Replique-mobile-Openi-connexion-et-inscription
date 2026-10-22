import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Wallet, Banknote, ClipboardList, Info, Headset, History, ScrollText, Download, CreditCard, Lock, Gift, ArrowRight, LogOut } from 'lucide-react';
import './my.css';
import { useGetTeam, useLogoutAccount } from '@workspace/api-client-react';
import { BottomNav, ErrorBox, Loading, Page, photo, useTitle, BASE } from '../lib/ui';
import { errMsg, fcfa } from '../lib/api';
import { useAccount, useAuthReset, useConfig } from '../lib/session';
import { ManualDepositList } from '../components/ManualDeposits';
import { writeDraft } from '../lib/idem';
import { useCheckIn, useGetAttendance, getGetAttendanceQueryKey } from '@workspace/api-client-react';
import { useRefreshAll } from '../lib/idem';

const LV = [['linear-gradient(90deg,#fbf0df,#f7e9d8)', '#c9a000'], ['linear-gradient(90deg,#efeafb,#e6daf6)', '#5a6a9a'], ['linear-gradient(90deg,#f2eafb,#e4d0f4)', '#9a3fc0']];
export function Team() {
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const q = useGetTeam();
  const cfg = useConfig().data;
  if (q.isLoading) return <Page title="Équipe" nav back="/home"><Loading /></Page>;
  if (q.isError || !q.data) return <Page title="Équipe" nav back="/home"><ErrorBox text={`Équipe indisponible : ${errMsg(q.error)}`} onRetry={() => q.refetch()} /></Page>;
  const t = q.data;
  const link = `${window.location.origin}${BASE}register?code=${encodeURIComponent(t.referral_code)}`;
  const copy = async (x: string, l: string) => {
    try { if (!navigator.clipboard) throw new Error('indisponible'); await navigator.clipboard.writeText(x); setMsg({ ok: true, t: `${l} copié.` }); }
    catch { setMsg({ ok: false, t: `Échec de la copie : votre navigateur a refusé l'accès au presse-papiers. Sélectionnez le texte et copiez-le manuellement.` }); }
  };
  const rates = cfg?.rates;
  return (
    <Page title="Équipe" nav back="/home">
      <div style={{ height: 8 }} />
      <div className="team">
        <img src={photo('oe-dark.jpg')} alt="Écouteurs open-ear à clip noirs" style={{ objectPosition: '50% 40%' }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
          <Link href="/team/details" data-testid="link-team-details" style={{ color: 'inherit', textDecoration: 'none' }}><b style={{ fontSize: 20 }} data-testid="text-commissions">{fcfa(t.commissions)}</b><br />Récompenses totales</Link><Link href="/team/details" data-testid="link-total-users" style={{ textAlign: 'right', color: 'inherit', textDecoration: 'none' }}><b style={{ fontSize: 20 }} data-testid="text-total-users">{t.total}</b><br />Utilisateurs totaux</Link></div>
        <div style={{ textAlign: 'center' }}><Link href="/team/details" className="btn wh" style={{ minHeight: 32, fontSize: 13 }} data-testid="link-team-details-btn">Détails de l'équipe</Link></div>
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 10 }}>
            <div><b>Code d'invitation</b><div style={{ fontSize: 26, fontWeight: 800 }} data-testid="text-code">{t.referral_code}</div></div>
            <div><b>Lien d'invitation</b><div style={{ fontSize: 10.5, wordBreak: 'break-all' }} data-testid="text-link">{link}</div></div></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <button className="btn" style={{ background: 'transparent', border: '1px solid #fff', color: '#fff' }} onClick={() => copy(t.referral_code, 'Code')} data-testid="button-copy-code">COPIER</button>
            <button className="btn wh" onClick={() => copy(link, 'Lien')} data-testid="button-copy-link">COPIER</button></div>
          {msg && <p role="status" data-testid="status-copy" style={{ fontSize: 12.5, margin: '8px 0 0', color: msg.ok ? '#d6ffe4' : '#ffd0c8' }}>{msg.t}</p>}
        </div>
      </div>
      {t.levels.map((l) => <div key={l.level} style={{ marginTop: 10 }}>
        <Link href={`/team/details?level=${l.level}`} className="lv" style={{ background: LV[(l.level - 1) % 3][0], color: LV[(l.level - 1) % 3][1], marginTop: 0, textDecoration: 'none' }} data-testid={`level-${l.level}`}><span className="b">Lv{l.level}</span><div><b>{l.rate}%</b>Commission</div><div><b>{l.count}</b>Utilisateurs</div><div><b style={{ fontSize: 15 }}>{fcfa(l.commission)}</b>Récompenses</div></Link>
        {l.members.length > 0 && <div style={{ margin: '4px 16px 0', fontSize: 12.5, color: '#444' }}>{l.members.map((m, i) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 6px', borderBottom: '1px solid #eee' }} data-testid={`member-${l.level}-${i}`}><span>{String(m.phone)}</span><span>{new Date(String(m.created_at)).toLocaleDateString('fr-FR')} - {String(m.purchases)} achat(s)</span></div>)}</div>}
      </div>)}
      <p style={{ margin: '16px', fontSize: 14, lineHeight: 1.5 }}>Lorsqu'un membre que vous avez invité effectue son premier dépôt approuvé, vous recevez une commission{rates ? ` de ${rates[0]} % (niveau 1), ${rates[1]} % (niveau 2) et ${rates[2]} % (niveau 3)` : ''} sur ce premier dépôt uniquement. Aucun effet rétroactif.</p>
    </Page>
  );
}
const grid = [['/about', 'À propos de nous', Info], ['/support', 'Service client', Headset], ['/history', 'Historique', History], ['/rules', 'Règlement', ScrollText], ['/download', "Télécharger l'app", Download], ['/bank', 'Lier un portefeuille', CreditCard], ['/password', 'Modifier MDP', Lock], ['/gift', 'Échanger un cadeau', Gift]] as const;
export function My() {
  useTitle('Moi');
  const a = useAccount();
  const [, nav] = useLocation();
  const reset = useAuthReset();
  const out = useLogoutAccount();
  const [err, setErr] = useState('');
  const logout = () => { setErr(''); out.mutate(undefined, { onSuccess: () => { reset(); nav('/login'); }, onError: (e) => setErr(errMsg(e)) }); };
  return (
    <div className="page my2">
      <div className="hd" data-testid="text-phone">
        <span className="av" aria-hidden="true">O</span>
        <div><small>Bonjour,</small><b>Open-Ear</b><small>Compte : {a.phone}</small><small style={{ fontSize: 12 }}>Code d'invitation : {a.referral_code}</small></div>
      </div>
      {(a.blocked || a.banned || a.withdrawals_blocked) && <p className="err" role="alert" data-testid="status-flags">{a.banned ? 'Compte banni.' : a.blocked ? 'Compte bloqué.' : 'Retraits bloqués.'}</p>}
      <div className="card bal">
        <div><span>Solde du compte</span><b data-testid="text-balance">{fcfa(a.balance)}</b><em>Disponible</em></div>
        <div><span>Revenus cumulés</span><b data-testid="text-income">{fcfa(a.income)}</b><em>Depuis l'inscription</em></div>
      </div>
      <div className="act">
        {[['/recharge', 'Recharge', Wallet], ['/withdraw', 'Retrait', Banknote], ['/history', 'Historique', ClipboardList]].map(([h, l, I]: any) => <Link key={l} href={h} className="card"><span className="ico"><I size={20} /></span><div><span style={{ color: '#16130f' }}>{l}</span><ArrowRight size={16} /></div></Link>)}
      </div>
      <Link href="/tasks" className="ban"><img src={photo('oe-profile-headphones.jpg')} alt="Casque audio noir sur un socle, éclairé de lumière ambrée" /><div><small>Centre des tâches</small><h2>Gérez votre compte en toute simplicité</h2><p>Consultez vos tâches et suivez votre activité.</p><span className="go">Voir <ArrowRight size={16} /></span></div></Link>
      <div className="ut">
        {grid.map(([h, l, I]) => <Link key={h} href={h} data-testid={`link-${h.slice(1)}`}><I size={24} color="#16130f" strokeWidth={1.5} />{l}</Link>)}
        <Link href="/gift" className="promo" data-testid="link-gift-promo"><span>Échanger un cadeau<br /><small style={{ fontWeight: 400, color: '#6d655a' }}>Voir la page cadeau</small></span><Gift size={30} color="#f28a2e" /></Link>
      </div>
      {err && <ErrorBox text={err} />}
      <button className="lo" onClick={logout} disabled={out.isPending} data-testid="link-logout"><LogOut size={18} />{out.isPending ? 'Déconnexion…' : 'Déconnexion'}</button>
      <BottomNav />
    </div>
  );
}
const AMOUNTS = [2000, 7000, 15000, 30000, 65000, 150000, 350000, 750000];
export function Recharge() {
  const [amt, setAmt] = useState(''); const [dErr, setDErr] = useState('');
  const cfg = useConfig();
  const acct = useAccount(); const [, nav] = useLocation();
  const min = cfg.data?.min_deposit ?? 3000; const max = cfg.data?.max_deposit ?? 500_000_000;
  const n = Number(amt); const valid = Number.isInteger(n) && n >= min && n <= max;
  const goNext = (manual = false) => { if (!valid) return; setDErr(''); try { writeDraft(acct.id, { amount: n, created_at: Date.now() }); } catch (e) { return setDErr((e as Error).message); } nav(manual ? '/choisir-operateur?mode=manual' : '/choisir-operateur'); };
  return (
    <Page title="Recharge" theme="lav" back="/home" right={<Link href="/recharge/history" className="ib" aria-label="Historique de recharge" data-testid="link-recharge-history"><History size={22} /></Link>}>
      <div style={{ position: 'relative', margin: '0 12px', borderRadius: 14, background: 'linear-gradient(135deg,#071538,#16397c 70%,#0a1a45)', color: '#fff', overflow: 'hidden' }}>
        <img src={photo('oe-recharge-couple.jpg')} alt="Deux personnes souriantes portant des casques audio sur fond bleu turquoise" style={{ display: 'block', width: '100%', height: 'clamp(170px,55vw,240px)', objectFit: 'cover', objectPosition: '50% 42%' }} data-testid="image-recharge" />
        <div style={{ position: 'relative', padding: '16px 20px' }}><div style={{ fontSize: 26, color: '#b9c9ea', lineHeight: 1.3, maxWidth: 160 }}>Montant de recharge</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 28, borderBottom: '1px solid #fff9' }}><span style={{ fontSize: 22 }}>FCFA</span>
            <label htmlFor="amt" className="sr-only">Montant</label><input id="amt" inputMode="numeric" autoComplete="off" value={amt} onChange={(e) => setAmt(e.target.value.replace(/\D/g, '').slice(0, 9))} placeholder="Saisir le montant" style={{ flex: 1, minWidth: 0, background: 'transparent', border: 0, color: '#fff', fontSize: 16, outline: 'none', padding: '8px 0' }} data-testid="input-amount" /></div></div>
      </div>
      {cfg.isError && <ErrorBox text={`Configuration indisponible : ${errMsg(cfg.error)}`} onRetry={() => cfg.refetch()} />}
      {amt && !valid && <p className="err" role="alert">Le montant doit être compris entre {min.toLocaleString('en-US')} et {max.toLocaleString('en-US')}.</p>}
      <p style={{ textAlign: 'center', fontSize: 12, color: '#888', margin: '16px 0 10px' }}>Sélection rapide du montant</p>
      <div className="grid4" style={{ background: '#fff', borderRadius: 14, padding: 12, margin: '0 12px', gap: 8 }}>{AMOUNTS.map((a) => <button key={a} className="chip" style={{ background: n === a ? '#9dbbe0' : '#eaeef6', color: n === a ? '#fff' : '#8a93a3', border: 0, fontWeight: 500, fontSize: 13 }} onClick={() => setAmt(String(a))} data-testid={`chip-${a}`}>{a.toLocaleString('en-US')}</button>)}</div>
      <div style={{ padding: '18px 12px 0' }}><button type="button" className="btn full" disabled={!valid} onClick={() => goNext()} data-testid="button-continue" style={{ background: '#16397c', minHeight: 48, fontSize: 17 }}>Choisir l'opérateur</button>
        {acct.country === '+225' && <button type="button" className="btn full wh" disabled={!valid} onClick={() => goNext(true)} data-testid="button-wave-manual" style={{ marginTop: 8 }}>Wave Côte d’Ivoire</button>}
        {amt && !valid ? null : !amt && <p style={{ textAlign: 'center', fontSize: 12, color: '#888' }}>Saisissez ou sélectionnez un montant pour continuer.</p>}</div>
      {dErr && <p className="err" role="alert" data-testid="status-draft-error">{dErr}</p>}
      <h3 style={{ margin: '22px 12px 8px', fontSize: 14 }}>Mes demandes de recharge</h3>
      <div style={{ margin: '0 12px' }}><ManualDepositList limit={3} /></div>
      <p style={{ textAlign: 'center', margin: '16px 20px 8px', fontSize: 16, lineHeight: 1.4 }}>Une question sur une recharge ? <Link href="/support" style={{ textDecoration: 'underline' }} data-testid="link-support">Service client</Link></p>
      <div style={{ padding: '0 20px', fontSize: 13.5, lineHeight: 1.5, color: '#333' }}>
        <p>1. Montant minimum : {min.toLocaleString('en-US')} FCFA.</p>
        <p>2. Paiement direct : le solde n'est crédité qu'après confirmation vérifiée par le serveur. Paiement manuel : crédit après vérification par un administrateur.</p>
        <p style={{ margin: '0 0 10px' }}><Link href="/recharge/history" style={{ textDecoration: 'underline' }} data-testid="link-recharge-history-text">Historique de recharge</Link></p>
        <p>3. Utilisez toujours les coordonnées affichées ici ; n'utilisez pas d'informations anciennes.</p>
      </div>
    </Page>
  );
}
export function Attendance() {
  const q = useGetAttendance({ query: { queryKey: getGetAttendanceQueryKey(), staleTime: 0, refetchOnMount: 'always' } });
  const refresh = useRefreshAll(); const mut = useCheckIn(); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const d = q.data;
  const go = () => { setErr(''); setOk(''); mut.mutate(undefined, { onSuccess: (r) => { setOk(`Présence enregistrée : ${fcfa(r.daily_amount)} crédités.`); refresh(); }, onError: (e) => { setErr(errMsg(e)); q.refetch(); } }); };
  return (
    <Page title="Présence" theme="black" back="/home">
      <div style={{ height: 'clamp(170px,56vw,250px)', position: 'relative' }}><img src={photo('oe-lifestyle.jpg')} alt="Sportive portant des écouteurs open-ear à clip" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>
      {q.isError && <ErrorBox text={`Présence indisponible : ${errMsg(q.error)}`} onRetry={() => q.refetch()} />}
      <div style={{ textAlign: 'center', padding: '42px 16px 0' }}><b style={{ fontSize: 26, fontWeight: 600 }} data-testid="text-daily">{d ? fcfa(d.daily_amount) : q.isLoading ? '...' : '-'}</b><div style={{ fontSize: 12, marginTop: 6 }}>Bonus quotidien</div></div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1px 1fr', alignItems: 'center', textAlign: 'center', margin: '26px 16px 0' }}>
        <div><b style={{ fontSize: 24, fontWeight: 600 }} data-testid="text-total">{d ? fcfa(d.total) : '-'}</b><div style={{ fontSize: 12, marginTop: 6 }}>Bonus cumulé</div></div>
        <span style={{ background: '#fff6', height: 40 }} />
        <div><b style={{ fontSize: 24, fontWeight: 600 }} data-testid="text-days">{d ? d.days : '-'}</b><div style={{ fontSize: 12, marginTop: 6 }}>Jours de présence</div></div>
      </div>
      <div style={{ padding: '40px 40px 0' }}><button className="btn full" disabled={!d || d.checked_in || mut.isPending} onClick={go} style={{ background: '#fba84f', color: '#111', fontSize: 22, minHeight: 52, fontWeight: 500 }} data-testid="button-pointer">{mut.isPending ? 'Envoi…' : d?.checked_in ? 'Déjà pointé aujourd\'hui' : 'Pointer'}</button></div>
      {err && <p className="err" role="alert" style={{ color: '#ffb4a8', textAlign: 'center' }} data-testid="status-error">{err}</p>}
      {ok && <p role="status" style={{ textAlign: 'center', color: '#9be7b5' }} data-testid="status-ok">{ok}</p>}
      <div style={{ padding: '28px 20px 0', fontSize: 13.5, lineHeight: 1.7 }}>
        <div>1. Récompense de présence quotidienne : {fcfa(d?.daily_amount ?? 200)}.</div>
        <div>2. Pointez une seule fois par jour.</div>
        <div>3. Le jour change à minuit UTC (00h00 UTC) ; pointez à nouveau après ce moment.</div></div>
    </Page>
  );
}
