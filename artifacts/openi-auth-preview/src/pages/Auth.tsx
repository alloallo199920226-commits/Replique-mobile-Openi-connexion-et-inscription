import { useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { Eye, EyeOff } from 'lucide-react';
import { photo, useTitle } from '../lib/ui';

const CODES = ['+228', '+221', '+225', '+226', '+229', '+233', '+237', '+33', '+32', '+1'];
function Pw({ id, label, v, set, err }: { id: string; label: string; v: string; set: (s: string) => void; err?: string }) {
  const [s, setS] = useState(false);
  return (<div>
    <label htmlFor={id} className="sr-only">{label}</label>
    <div className="field"><input id={id} type={s ? 'text' : 'password'} placeholder={label} value={v} onChange={(e) => set(e.target.value)} autoComplete="off" data-testid={`input-${id}`} />
      <button type="button" className="ib" onClick={() => setS(!s)} aria-label={s ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{s ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
    {err && <p className="err" role="alert">{err}</p>}
  </div>);
}
export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const reg = mode === 'register';
  useTitle(reg ? 'Inscription' : 'Connexion');
  const [code, setCode] = useState(reg ? '+221' : '+228'); const [phone, setPhone] = useState(''); const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [cap, setCap] = useState('j3glwh');
  const [errs, setErrs] = useState<Record<string, string>>({}); const [done, setDone] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault(); const x: Record<string, string> = {};
    if (!/^\d{6,12}$/.test(phone.replace(/[\s.-]/g, ''))) x.phone = 'Saisissez un numéro valide (6 à 12 chiffres).';
    if (pw.length < 6) x.pw = 'Le mot de passe doit contenir au moins 6 caractères.';
    if (reg && pw2 !== pw) x.pw2 = 'Les mots de passe ne correspondent pas.';
    setErrs(x); setPw(''); setPw2(''); setDone(false);
    if (!Object.keys(x).length) { setPhone(''); setCap('j3glwh'); setDone(true); }
  };
  return (
    <main className="auth">
      <img className="bg" src={photo(reg ? 'trail.jpg' : 'sport.png')} alt="" style={{ objectPosition: reg ? '58% 50%' : '50% 20%' }} />
      <div className="shade" />
      <div className="in">
        <h1>{reg ? 'Inscription' : 'Connectez-vous'}</h1>
        <form onSubmit={submit} noValidate aria-label={reg ? 'Inscription' : 'Connexion'}>
          <p className="demo">Démo visuelle : aucune donnée envoyée ni enregistrée.</p>
          {done && <div role="status" className="demo" data-testid="status-demo">Simulation terminée : aucun compte ni session. <Link href="/home" data-testid="link-home" style={{ fontWeight: 700, textDecoration: 'underline' }}>Visiter l'accueil sans vous connecter</Link></div>}
          <div><div className="field"><label htmlFor="cc" className="sr-only">Indicatif du pays</label>
            <select id="cc" value={code} onChange={(e) => setCode(e.target.value)} style={{ flex: '0 0 64px' }} data-testid="select-country">{CODES.map((c) => <option key={c}>{c}</option>)}</select>
            <label htmlFor="phone" className="sr-only">Numéro de téléphone</label>
            <input id="phone" type="tel" inputMode="tel" autoComplete="off" placeholder="Saisir le numéro de téléphone" value={phone} onChange={(e) => setPhone(e.target.value)} data-testid="input-phone" /></div>
            {errs.phone && <p className="err" role="alert">{errs.phone}</p>}</div>
          <Pw id="pw" label="Saisir le mot de passe" v={pw} set={setPw} err={errs.pw} />
          {reg && <><Pw id="pw2" label="Confirmer le mot de passe" v={pw2} set={setPw2} err={errs.pw2} />
            <div className="field"><label htmlFor="cap" className="sr-only">Code de vérification</label><input id="cap" autoComplete="off" value={cap} onChange={(e) => setCap(e.target.value)} data-testid="input-captcha" /></div></>}
          <button className="pill" type="submit" data-testid="button-submit">{reg ? "S'inscrire" : 'Se connecter'}</button>
          <Link href={reg ? '/login' : '/register'} className="lnk" data-testid="link-switch">{reg ? 'Se connecter >' : 'S’inscrire >'}</Link>
        </form>
      </div>
    </main>
  );
}
