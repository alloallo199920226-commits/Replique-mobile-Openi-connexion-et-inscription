import { useLayoutEffect, type ReactNode } from 'react';
import { usePayLang } from '../lib/payI18n';

export function PaymentFrame({ className, step, children, showLanguageBar = true }: { className: string; step: string; children: ReactNode; showLanguageBar?: boolean }) {
  const { lang, setLang, t } = usePayLang();
  useLayoutEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = lang;
    return () => { document.documentElement.lang = previous; };
  }, [lang]);
  return (
    <div className={`oep oep-frame ${className}`} lang={lang} data-testid="payment-frame" data-step={step}>
      {showLanguageBar && <nav className="oep-langbar" aria-label={t.langLabel}>
        <img className="oep-athlon-logo" src={`${import.meta.env.BASE_URL}photos/athlon-home-logo.png`} alt="ATHLON WORLD" />
        <span className="oep-langbar-label">{t.langLabel}</span>
        {(['fr', 'en'] as const).map((l) => <button key={l} type="button" lang={l} className="oep-lang" aria-pressed={lang === l} aria-label={l === 'fr' ? t.frName : t.enName} onClick={() => setLang(l)} data-testid={`payment-language-${l}`}>{l.toUpperCase()}</button>)}
      </nav>}
      <div className="oep-fit-viewport" data-testid="payment-frame-fit" data-scale="1">
        <div className="oep-fit-canvas">
          <div className="oep-fit-content" data-testid="payment-frame-content">{children}</div>
        </div>
      </div>
    </div>
  );
}
