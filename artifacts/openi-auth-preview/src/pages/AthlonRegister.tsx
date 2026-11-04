import { useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { ChevronDown, Eye, EyeOff, LoaderCircle, Phone } from 'lucide-react';
import { ErrorBox, photo } from '../lib/ui';
import './AthlonRegister.css';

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
  confirmation: string;
  setConfirmation: (value: string) => void;
  referral: string;
  setReferral: (value: string) => void;
  errors: Record<string, string>;
  serverError: string;
  pending: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export default function AthlonRegister(props: Props) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmationVisible, setConfirmationVisible] = useState(false);

  return (
    <main className="athlon-register-page" data-testid="page-athlon-register">
      <div className="athlon-register-photo" aria-hidden="true">
        <img src={photo('athlon-register-background.webp')} alt="" />
      </div>
      <div className="athlon-register-shade" aria-hidden="true" />

      <img
        className="athlon-register-brand"
        src={photo('athlon-world-logo.png')}
        alt="Athlon World — Marathons & Grands Événements"
      />

      <section className="athlon-register-content">
        <h1 className="athlon-register-title">Inscription</h1>

        <form className="athlon-register-form" onSubmit={props.onSubmit} noValidate aria-label="Inscription">
          {(props.countriesLoading || props.countriesError || props.serverError) && (
            <div className="athlon-register-feedback">
              {props.countriesLoading && <p className="athlon-register-status" role="status">Chargement des pays…</p>}
              {props.countriesError && (
                <ErrorBox text={`Pays indisponibles : ${props.countriesError}`} onRetry={props.retryCountries} />
              )}
              {props.serverError && (
                <p className="athlon-register-server-error" role="alert" data-testid="status-auth-error">
                  {props.serverError}
                </p>
              )}
            </div>
          )}

          <div className="athlon-register-field-wrap">
            <div className="athlon-register-field athlon-register-phone-field">
              <span className="athlon-register-country">
                <label className="sr-only" htmlFor="register-country">Indicatif du pays</label>
                <select
                  id="register-country"
                  value={props.selectedCountry?.code || ''}
                  onChange={(event) => props.setCountry(event.target.value)}
                  title={props.selectedCountry?.name}
                  aria-label="Indicatif du pays"
                  data-testid="select-country"
                  disabled={!props.countries.length}
                >
                  {props.countries.map((country) => (
                    <option key={country.code} value={country.code}>{country.code}</option>
                  ))}
                </select>
                <ChevronDown size={15} aria-hidden="true" />
              </span>
              <span className="athlon-register-divider" aria-hidden="true" />
              <Phone className="athlon-register-phone-icon" size={19} aria-hidden="true" />
              <label className="sr-only" htmlFor="register-phone">Numéro de téléphone</label>
              <input
                id="register-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="Saisir le numéro de téléphone"
                value={props.phone}
                onChange={(event) => props.setPhone(event.target.value.replace(/\D/g, '').slice(0, 16))}
                aria-invalid={Boolean(props.errors.phone)}
                aria-describedby={props.errors.phone ? 'register-phone-error' : undefined}
                data-testid="input-phone"
              />
            </div>
            {props.errors.phone && (
              <p className="athlon-register-error" id="register-phone-error" role="alert">{props.errors.phone}</p>
            )}
          </div>

          <div className="athlon-register-field-wrap">
            <div className="athlon-register-field">
              <label className="sr-only" htmlFor="register-password">Mot de passe</label>
              <input
                id="register-password"
                type={passwordVisible ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Saisir le mot de passe"
                value={props.password}
                onChange={(event) => props.setPassword(event.target.value)}
                maxLength={256}
                aria-invalid={Boolean(props.errors.pw)}
                aria-describedby={props.errors.pw ? 'register-password-error' : undefined}
                data-testid="input-pw"
              />
              <button
                type="button"
                className="athlon-register-visibility"
                onClick={() => setPasswordVisible((visible) => !visible)}
                aria-label={passwordVisible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                aria-pressed={passwordVisible}
                data-testid="button-toggle-password"
              >
                {passwordVisible ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
            {props.errors.pw && (
              <p className="athlon-register-error" id="register-password-error" role="alert">{props.errors.pw}</p>
            )}
          </div>

          <div className="athlon-register-field-wrap">
            <div className="athlon-register-field">
              <label className="sr-only" htmlFor="register-confirmation">Confirmer le mot de passe</label>
              <input
                id="register-confirmation"
                type={confirmationVisible ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Confirmer le mot de passe"
                value={props.confirmation}
                onChange={(event) => props.setConfirmation(event.target.value)}
                maxLength={256}
                aria-invalid={Boolean(props.errors.pw2)}
                aria-describedby={props.errors.pw2 ? 'register-confirmation-error' : undefined}
                data-testid="input-pw2"
              />
              <button
                type="button"
                className="athlon-register-visibility"
                onClick={() => setConfirmationVisible((visible) => !visible)}
                aria-label={confirmationVisible ? 'Masquer la confirmation' : 'Afficher la confirmation'}
                aria-pressed={confirmationVisible}
                data-testid="button-toggle-confirmation"
              >
                {confirmationVisible ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
            {props.errors.pw2 && (
              <p className="athlon-register-error" id="register-confirmation-error" role="alert">{props.errors.pw2}</p>
            )}
          </div>

          <div className="athlon-register-field-wrap">
            <div className="athlon-register-field">
              <label className="sr-only" htmlFor="register-referral">Code d’invitation (facultatif)</label>
              <input
                id="register-referral"
                type="text"
                autoComplete="off"
                placeholder="Code d’invitation (facultatif)"
                value={props.referral}
                onChange={(event) => props.setReferral(event.target.value)}
                data-testid="input-referral"
              />
            </div>
          </div>

          <button
            className="athlon-register-submit"
            type="submit"
            disabled={props.pending || !props.selectedCountry}
            aria-busy={props.pending}
            data-testid="button-submit"
          >
            {props.pending && <LoaderCircle className="athlon-register-spinner" size={20} aria-hidden="true" />}
            <span>{props.pending ? 'Patientez…' : "S'inscrire"}</span>
          </button>

          <Link className="athlon-register-login" href="/login" data-testid="link-switch">
            Se connecter <span aria-hidden="true">&gt;</span>
          </Link>
        </form>
      </section>

      <svg className="athlon-register-curve" viewBox="0 0 473 180" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="athlon-register-curve-gradient" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#39e900" stopOpacity=".72" />
            <stop offset=".62" stopColor="#58ff00" />
            <stop offset="1" stopColor="#39e900" />
          </linearGradient>
          <linearGradient id="athlon-register-curve-fill" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#39e900" stopOpacity="0" />
            <stop offset="1" stopColor="#39e900" stopOpacity=".12" />
          </linearGradient>
        </defs>
        <path className="athlon-register-curve-fill" d="M171 180 C251 115 352 31 473 18 L473 180 Z" />
        <path className="athlon-register-curve-line" d="M171 180 C251 115 352 31 473 18 L473 42 C357 53 262 126 171 180 Z" />
      </svg>
    </main>
  );
}
