import { useState, type FormEvent } from 'react';
import { Redirect, useLocation, useSearch } from 'wouter';
import { getGetCountriesQueryKey, useGetCountries, useLoginAccount, useRegisterAccount } from '@workspace/api-client-react';
import { useTitle } from '../lib/ui';
import { errMsg } from '../lib/api';
import { useAuthReset, useSession } from '../lib/session';
import AthlonLogin from './AthlonLogin';
import AthlonRegister from './AthlonRegister';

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
  const sel = list.find((c) => c.code === code) || list.find((c) => c.code === '+228') || list[0];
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
  return <AthlonRegister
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
    confirmation={pw2}
    setConfirmation={setPw2}
    referral={ref}
    setReferral={setRef}
    errors={errs}
    serverError={srv}
    pending={pending}
    onSubmit={submit}
  />;
}
