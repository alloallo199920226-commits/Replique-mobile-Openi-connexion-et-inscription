import { useState, type FormEvent } from 'react';
import { Link, Redirect, useLocation, useSearch } from 'wouter';
import { Eye, EyeOff } from 'lucide-react';
import { getGetCountriesQueryKey, useGetCountries, useLoginAccount, useRegisterAccount } from '@workspace/api-client-react';
import { ErrorBox, photo, useTitle } from '../lib/ui';
import { errMsg } from '../lib/api';
import { useAuthReset, useSession } from '../lib/session';
import AthlonLogin from './AthlonLogin';

function Pw({ id, label, v, set, err }: { id: string; label: string; v: string; set: (s: string) => void; err?: string }) {
  const [s, setS] = useState(false);
  return (<div>
    <label htmlFor={id} className="sr-only">{label}</label>
    <div className="field"><input id={id} type={s ? 'text' : 'password'} placeholder={label} value={v} onChange={(e) => set(e.target.value)} autoComplete={id === 'pw' ? 'current-password' : 'new-password'} maxLength={256} data-testid={`input-${id}`} />
      <button type="button" className="ib" onClick={() => setS(!s)} aria-label={s ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{s ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
    {err && <p className="err" role="alert">{err}</p>}
  </div>);
}
export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const reg = mode === 'register';
  useTitle(reg ? 'Inscription' : 'Connexion');
  const [, nav] = useLocation();
  const search = useSearch();
  const refQ = new URLSearchParams(search).get('code') || '';
  const session = useSession();
  const countries = useGetCountries({ query: { staleTime: 300_000, queryKey: getGetCountriesQueryKey() } });
  const reset = useAuthReset();
  const login = useLoginAccount(); const register = useRegisterAccount();
  const [code, setCode] = useState(''); const [phone, setPhone] = useState(''); const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [remember, setRemember] = useState(false); const [ref, setRef] = useState(refQ);
  const [errs, setErrs] = useState<Record<string, string>>({}); const [srv, setSrv] = useState('');
  const list = countries.data || [];
  const sel = list.find((c) => c.code === code) || (!reg ? list.find((c) => c.code === '+228') : undefined) || list[0];
  const pending = login.isPending || register.isPending;
  if (session.account) return <Redirect to="/home" />;
  const submit = (e: FormEvent) => {
    e.preventDefault(); setSrv(''); const x: Record<string, string> = {};
    const digits = phone.replace(/[\s.-]/g, '');
    if (!sel) x.phone = 'Pays indisponible.';
    else if (!/^\d+$/.test(digits) || (sel.length && digits.length !== sel.length)) x.phone = `Saisissez un numéro valide${sel.length ? ` (${sel.length} chiffres)` : ''}.`;
    if (pw.length < 8 || pw.length > 256) x.pw = 'Le mot de passe doit contenir de 8 à 256 caractères.';
    if (reg && pw2 !== pw) x.pw2 = 'Les mots de passe ne correspondent pas.';
    setErrs(x);
    if (Object.keys(x).length || !sel) return;
    const done = (a: Parameters<typeof reset>[0]) => { reset(a); setPw(''); setPw2(''); nav('/home'); };
    if (reg) register.mutate({ data: { country: sel.code, phone: digits, password: pw, ...(ref.trim() ? { referral_code: ref.trim() } : {}) } }, { onSuccess: done, onError: (er) => { setSrv(errMsg(er)); setPw(''); setPw2(''); } });
    else login.mutate({ data: { country: sel.code, phone: digits, password: pw, remember } }, { onSuccess: done, onError: (er) => { setSrv(errMsg(er)); setPw(''); } });
  };
  if (!reg) {
    return <AthlonLogin
      countries={list}
      countriesLoading={countries.isLoading}
      countriesError={countries.isError ? errMsg(countries.error) : ''}
      retryCountries={() => countries.refetch()}
      selectedCountry={sel}
      setCountry={setCode}
      phone={phone}
      setPhone={setPhone}
      password={pw}
      setPassword={setPw}
      remember={remember}
      setRemember={setRemember}
      errors={errs}
      serverError={srv}
      pending={pending}
      onSubmit={submit}
      registrationHref={`/register${refQ ? `?code=${encodeURIComponent(refQ)}` : ''}`}
    />;
  }
  return (
    <main className="auth">
      <img className="bg" src={photo(reg ? 'oe-studio.jpg' : 'oe-lifestyle.jpg')} alt="Écouteurs open-ear à clip Open-Ear" style={{ objectPosition: reg ? '58% 50%' : '50% 20%' }} />
      <div className="shade" />
      <div className="in">
        <h1>{reg ? 'Inscription' : 'Connectez-vous'}</h1>
        <form onSubmit={submit} noValidate aria-label={reg ? 'Inscription' : 'Connexion'}>
          {countries.isLoading && <p className="demo" role="status">Chargement des pays…</p>}
          {countries.isError && <ErrorBox text={`Pays indisponibles : ${errMsg(countries.error)}`} onRetry={() => countries.refetch()} />}
          {srv && <div role="alert" className="demo" style={{ background: '#5a1a12cc' }} data-testid="status-auth-error">{srv}</div>}
          <div><div className="field"><label htmlFor="cc" className="sr-only">Pays</label>
            <select id="cc" value={sel?.code || ''} onChange={(e) => setCode(e.target.value)} style={{ flex: '0 0 76px', width: 76, minWidth: 0 }} title={sel?.name} data-testid="select-country">{list.map((c) => <option key={c.code} value={c.code} style={{ color: '#111' }}>{c.code}</option>)}</select>
            <label htmlFor="phone" className="sr-only">Numéro de téléphone</label>
            <input id="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="Saisir le numéro de téléphone" value={phone} onChange={(e) => setPhone(e.target.value)} data-testid="input-phone" /></div>
            {errs.phone && <p className="err" role="alert">{errs.phone}</p>}</div>
          <Pw id="pw" label="Saisir le mot de passe" v={pw} set={setPw} err={errs.pw} />
          {reg && <>
            <Pw id="pw2" label="Confirmer le mot de passe" v={pw2} set={setPw2} err={errs.pw2} />
            <div className="field"><label htmlFor="ref" className="sr-only">Code d'invitation (facultatif)</label><input id="ref" autoComplete="off" placeholder="Code d'invitation (facultatif)" value={ref} onChange={(e) => setRef(e.target.value)} data-testid="input-referral" /></div></>}
          {!reg && <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, color: '#fff' }}><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} data-testid="check-remember" />Rester connecté</label>}
          <button className="pill" type="submit" disabled={pending || !sel} data-testid="button-submit">{pending ? 'Patientez…' : reg ? "S'inscrire" : 'Se connecter'}</button>
          <Link href={reg ? '/login' : `/register${refQ ? `?code=${encodeURIComponent(refQ)}` : ''}`} className="lnk" data-testid="link-switch">{reg ? 'Se connecter >' : 'S’inscrire >'}</Link>
        </form>
      </div>
    </main>
  );
}
