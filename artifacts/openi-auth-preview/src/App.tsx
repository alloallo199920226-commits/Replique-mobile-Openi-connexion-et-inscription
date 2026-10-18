import { useState, type FormEvent } from 'react';
import { Redirect, Route, Router, Switch, useLocation } from 'wouter';
import { Eye, EyeOff } from 'lucide-react';

const CODES = ['+228', '+221', '+225', '+229', '+233', '+237', '+33', '+32', '+1'];
const BASE = import.meta.env.BASE_URL;

function Pw({ id, label, value, onChange, err, cls }: { cls: string; id: string; label: string; value: string; onChange: (v: string) => void; err?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="sr-only">{label}</label>
      <div className={`field ${cls} ${value ? 'on' : ''}`}>
        <input id={id} data-testid={`input-${id}`} type={show ? 'text' : 'password'} placeholder={label} value={value}
          onChange={(e) => onChange(e.target.value)} autoComplete="off" aria-invalid={!!err} style={{ paddingLeft: 0 }} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          data-testid={`toggle-${id}`} className="eye p-2 rounded-full focus-visible:outline-2 focus-visible:outline-white opacity-90">
          {show ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}

function Auth({ mode }: { mode: 'login' | 'register' }) {
  const [, nav] = useLocation();
  const reg = mode === 'register';
  const [code, setCode] = useState(reg ? '+221' : '+228');
  const [phone, setPhone] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [cap, setCap] = useState('j3glwh');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const f = reg ? 'line-f' : 'dark-f';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const x: Record<string, string> = {};
    if (!/^\d{6,12}$/.test(phone.replace(/[\s.-]/g, ''))) x.phone = 'Saisissez un numéro valide (6 à 12 chiffres).';
    if (pw.length < 6) x.pw = 'Le mot de passe doit contenir au moins 6 caractères.';
    if (reg && pw2 !== pw) x.pw2 = 'Les mots de passe ne correspondent pas.';
    if (reg && !cap.trim()) x.cap = 'Saisissez le code affiché.';
    setErrs(x);
    setPw(''); setPw2('');
    setDone(false);
    if (Object.keys(x).length === 0) { setPhone(''); setDone(true); }
  };
  const go = (to: string) => { setDone(false); setErrs({}); setPw(''); setPw2(''); nav(to); };

  const top = reg ? [384, 468, 552, 636] : [330, 415];
  return (
    <div className="stage">
      <main className="phone" style={{ backgroundImage: `url(${BASE}img/${reg ? 'register' : 'login'}-bg.jpg)` }}>
        <h1 className="sr-only" data-testid="title">
          {reg ? 'Inscription' : 'Connectez-vous'}
        </h1>
        <form onSubmit={submit} noValidate aria-label={reg ? 'Inscription' : 'Connexion'}>
          <div className="abs" style={{ top: top[0] }}>
            <div className={`field ${f} ${phone || code !== (reg ? '+221' : '+228') ? 'on' : ''}`}>
              <label htmlFor="cc" className="sr-only">Indicatif du pays</label>
              <select id="cc" data-testid="select-country" value={code} onChange={(e) => setCode(e.target.value)}>
                {CODES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <span aria-hidden className="mx-2 text-sm" style={{ color: 'transparent' }}>⌄</span>
              <label htmlFor="phone" className="sr-only">Numéro de téléphone</label>
              <input id="phone" data-testid="input-phone" type="tel" inputMode="tel" autoComplete="off" placeholder="Saisir le numéro de téléphone"
                value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={!!errs.phone} />
            </div>
            {errs.phone && <p className="err" role="alert">{errs.phone}</p>}
          </div>
          <div className="abs" style={{ top: top[1] }}>
            <Pw cls={f} id="pw" label="Saisir le mot de passe" value={pw} onChange={setPw} err={errs.pw} />
          </div>
          {reg && (
            <>
              <div className="abs" style={{ top: top[2] }}>
                <Pw cls={f} id="pw2" label="Confirmer le mot de passe" value={pw2} onChange={setPw2} err={errs.pw2} />
              </div>
              <div className="abs" style={{ top: top[3] }}>
                <div className={`field ${f} ${cap !== 'j3glwh' ? 'on' : ''}`}>
                  <label htmlFor="cap" className="sr-only">Code de vérification</label>
                  <input id="cap" data-testid="input-captcha" autoComplete="off" value={cap} onChange={(e) => setCap(e.target.value)} />
                </div>
                {errs.cap && <p className="err" role="alert">{errs.cap}</p>}
              </div>
            </>
          )}
          <div className="absolute left-0 right-0" style={{ top: reg ? 720 : 499 }}>
            <button className="pill" type="submit" data-testid="button-submit">{reg ? "S'inscrire" : 'Se connecter'}</button>
          </div>
        </form>
        {done && (
          <div role="status" data-testid="status-demo" className="absolute left-5 right-5 rounded-2xl px-4 py-3 text-sm text-center"
            style={{ top: 20, background: 'rgba(15,12,12,.88)', border: '1px solid rgba(255,255,255,.3)' }}>
            Démo visuelle locale : aucune donnée n'a été envoyée ni enregistrée et aucune session n'a été ouverte.
          </div>
        )}
        <div className="absolute" style={{ right: 55, top: reg ? 819 : 573 }}>
          <button className={`lnk ${reg ? 'reg-link' : ''}`} data-testid="link-switch" onClick={() => go(reg ? '/login' : '/register')}>
            {reg ? 'Se connecter >' : "S'inscrire >"}
          </button>
        </div>
      </main>
    </div>
  );
}

function App() {
  return (
    <Router base={BASE.replace(/\/$/, '')}>
      <Switch>
        <Route path="/login"><Auth mode="login" key="l" /></Route>
        <Route path="/register"><Auth mode="register" key="r" /></Route>
        <Route><Redirect to="/login" /></Route>
      </Switch>
    </Router>
  );
}

export default App;
