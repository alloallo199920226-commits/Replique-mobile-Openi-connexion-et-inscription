import { useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { ChevronDown, Eye, EyeOff, LockKeyhole, Phone, LoaderCircle } from 'lucide-react';
import { ErrorBox, photo } from '../lib/ui';
import { useConfig } from '../lib/session';
import './AthlonLogin.css';

type Country = { code: string; name: string; length: number };

type Props = {
  countries: Country[];
  countriesLoading: boolean;
  countriesError: string;
  retryCountries: () => void;
  selectedCountry?: Country;
  setCountry: (code: string) => void;
  phone: string;
  setPhone: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  remember: boolean;
  setRemember: (value: boolean) => void;
  errors: Record<string, string>;
  serverError: string;
  pending: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  registrationHref: string;
};

function safeSupportLink(value?: string) {
  if (!value) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
}

export default function AthlonLogin(props: Props) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const config = useConfig();
  const supportUrl = safeSupportLink(config.data?.site?.support_url);

  return (
    <main className="athlon-login" data-testid="page-athlon-login">
      <div className="athlon-photo" aria-hidden="true">
        <img src={photo('athlon-runner.webp')} alt="" />
      </div>

      <img className="athlon-brand" src={photo('athlon-world-logo.png')} alt="Athlon World — Marathons & Grands Événements" />

      <h1 className="athlon-title">Connectez-vous</h1>

      <form className="athlon-form" onSubmit={props.onSubmit} noValidate aria-label="Connexion">
        <div className="athlon-field-wrap athlon-phone-wrap">
          <div className="athlon-field athlon-phone-field">
            <label htmlFor="athlon-country" className="sr-only">Indicatif du pays</label>
            <span className="athlon-country-select">
              <select
                id="athlon-country"
                value={props.selectedCountry?.code || ''}
                onChange={(event) => props.setCountry(event.target.value)}
                title={props.selectedCountry?.name}
                aria-label="Indicatif du pays"
                data-testid="select-country"
                disabled={!props.countries.length}
              >
                {props.countries.map((country) => <option key={country.code} value={country.code}>{country.code}</option>)}
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </span>
            <span className="athlon-field-divider" aria-hidden="true" />
            <Phone className="athlon-phone-icon" size={17} aria-hidden="true" />
            <label htmlFor="athlon-phone" className="sr-only">Numéro de téléphone</label>
            <input
              id="athlon-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="Numéro de téléphone"
              value={props.phone}
              onChange={(event) => props.setPhone(event.target.value.replace(/\D/g, ''))}
              aria-invalid={Boolean(props.errors.phone)}
              aria-describedby={props.errors.phone ? 'athlon-phone-error' : undefined}
              data-testid="input-phone"
            />
          </div>
          {props.errors.phone && <p className="athlon-error" id="athlon-phone-error" role="alert">{props.errors.phone}</p>}
        </div>

        <div className="athlon-field-wrap athlon-password-wrap">
          <div className="athlon-field athlon-password-field">
            <LockKeyhole size={19} aria-hidden="true" className="athlon-lock-icon" />
            <label htmlFor="athlon-password" className="sr-only">Mot de passe</label>
            <input
              id="athlon-password"
              type={passwordVisible ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Mot de passe"
              value={props.password}
              onChange={(event) => props.setPassword(event.target.value)}
              maxLength={256}
              aria-invalid={Boolean(props.errors.pw)}
              aria-describedby={props.errors.pw ? 'athlon-password-error' : undefined}
              data-testid="input-pw"
            />
            <button
              type="button"
              className="athlon-visibility"
              onClick={() => setPasswordVisible((visible) => !visible)}
              aria-label={passwordVisible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              aria-pressed={passwordVisible}
              data-testid="button-toggle-password"
            >
              {passwordVisible ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          {props.errors.pw && <p className="athlon-error" id="athlon-password-error" role="alert">{props.errors.pw}</p>}
        </div>

        <div className="athlon-options">
          <label className="athlon-remember">
            <input
              type="checkbox"
              checked={props.remember}
              onChange={(event) => props.setRemember(event.target.checked)}
              data-testid="check-remember"
            />
            <span className="athlon-checkbox" aria-hidden="true" />
            <span>Rester connecté</span>
          </label>
          {supportUrl
            ? <a className="athlon-recovery" href={supportUrl} target="_blank" rel="noreferrer" data-testid="link-password-help">Mot de passe oublié ?</a>
            : <Link className="athlon-recovery" href="/support" data-testid="link-password-help">Mot de passe oublié ?</Link>}
        </div>

        {(props.countriesLoading || props.countriesError || props.serverError) && (
          <div className="athlon-feedback" role={props.serverError || props.countriesError ? 'alert' : 'status'}>
            {props.countriesLoading && <span className="athlon-loading-copy">Chargement des pays…</span>}
            {props.countriesError && <ErrorBox text={`Pays indisponibles : ${props.countriesError}`} onRetry={props.retryCountries} />}
            {props.serverError && <p className="athlon-server-error" data-testid="status-auth-error">{props.serverError}</p>}
          </div>
        )}

        <button className="athlon-submit" type="submit" disabled={props.pending || !props.selectedCountry} data-testid="button-submit">
          {props.pending && <LoaderCircle className="athlon-spinner" size={20} aria-hidden="true" />}
          <span>{props.pending ? 'Patientez…' : 'Se connecter'}</span>
        </button>

        <Link href={props.registrationHref} className="athlon-register" data-testid="link-switch">S’inscrire <span aria-hidden="true">&gt;</span></Link>
      </form>

      <svg className="athlon-curve" viewBox="0 0 473 160" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="athlon-curve-gradient" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#39e900" stopOpacity=".72" />
            <stop offset=".6" stopColor="#58ff00" />
            <stop offset="1" stopColor="#39e900" />
          </linearGradient>
          <linearGradient id="athlon-curve-fill" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#39e900" stopOpacity="0" />
            <stop offset="1" stopColor="#39e900" stopOpacity=".12" />
          </linearGradient>
        </defs>
        <path className="athlon-curve-fill" d="M198 160 C283 91 362 36 473 14 L473 160 Z" />
        <path className="athlon-curve-line" d="M198 160 C283 91 362 36 473 14 L473 36 C363 50 283 96 198 160 Z" />
      </svg>
    </main>
  );
}
