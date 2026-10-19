import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { usePayLang } from '../lib/payI18n';

export function PaymentFrame({ className, step, children }: { className: string; step: string; children: ReactNode }) {
  const { lang, setLang, t } = usePayLang();
  const navRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, height: 0 });
  useLayoutEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = lang;
    return () => { document.documentElement.lang = previous; };
  }, [lang]);
  useLayoutEffect(() => {
    const content = contentRef.current; const nav = navRef.current;
    if (!content || !nav) return;
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const natural = content.offsetHeight;
        const avail = Math.max(1, (window.visualViewport?.height ?? window.innerHeight) - nav.offsetHeight - 2);
        const scale = natural ? Math.min(1, avail / natural) : 1;
        const height = natural * scale;
        setFit((o) => Math.abs(o.scale - scale) < 0.001 && o.height === height ? o : { scale, height });
      });
    };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(content); ro.observe(nav);
    window.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('resize', measure);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('resize', measure); window.visualViewport?.removeEventListener('resize', measure); };
  }, []);
  return (
    <div className={`oep oep-frame ${className}`} lang={lang} data-testid="payment-frame" data-step={step}>
      <nav ref={navRef} className="oep-langbar" aria-label={t.langLabel}>
        <span className="oep-langbar-label">{t.langLabel}</span>
        {(['fr', 'en'] as const).map((l) => <button key={l} type="button" lang={l} className="oep-lang" aria-pressed={lang === l} aria-label={l === 'fr' ? t.frName : t.enName} onClick={() => setLang(l)} data-testid={`payment-language-${l}`}>{l.toUpperCase()}</button>)}
      </nav>
      <div className="oep-fit-viewport" data-testid="payment-frame-fit" data-scale={fit.scale.toFixed(3)} style={{ height: fit.height || undefined }}>
        <div ref={contentRef} className="oep-fit-content" data-testid="payment-frame-content" style={{ transform: `scale(${fit.scale})` }}>{children}</div>
      </div>
    </div>
  );
}
