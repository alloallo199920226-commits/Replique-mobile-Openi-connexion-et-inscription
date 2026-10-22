import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { usePayLang } from '../lib/payI18n';
import { fitPaymentViewport, type PaymentViewport } from '../lib/paymentViewport';

export function PaymentFrame({ className, step, children }: { className: string; step: string; children: ReactNode }) {
  const { lang, setLang, t } = usePayLang();
  const navRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, height: 0, viewportHeight: 0 });
  useLayoutEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = lang;
    return () => { document.documentElement.lang = previous; };
  }, [lang]);
  useLayoutEffect(() => {
    const content = contentRef.current; const nav = navRef.current;
    if (!content || !nav) return;
    let raf = 0;
    let previous: PaymentViewport | undefined;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const natural = content.offsetHeight;
        const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
        const active = document.activeElement;
        const editing = active instanceof HTMLElement && content.contains(active) &&
          active.matches('input:not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"]');
        previous = fitPaymentViewport(previous, {
          width: window.innerWidth, visibleHeight: viewportHeight,
          contentHeight: natural, navHeight: nav.offsetHeight, editing,
        });
        const { scale } = previous;
        const height = natural * scale;
        setFit((o) => Math.abs(o.scale - scale) < 0.001 && o.height === height &&
          o.viewportHeight === viewportHeight ? o : { scale, height, viewportHeight });
      });
    };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(content); ro.observe(nav);
    window.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('resize', measure);
    content.addEventListener('focusin', measure);
    content.addEventListener('focusout', measure);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect();
      window.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('resize', measure);
      content.removeEventListener('focusin', measure);
      content.removeEventListener('focusout', measure);
    };
  }, []);
  useLayoutEffect(() => {
    // Measure after React commits the keyboard-reduced panel height. Measuring
    // before that commit uses the old bottom edge and can leave the input hidden.
    const viewport = viewportRef.current;
    const active = document.activeElement;
    if (!viewport || !(active instanceof HTMLElement) || !contentRef.current?.contains(active) ||
      !active.matches('input, textarea, select, [contenteditable="true"]')) return;
    const field = active.getBoundingClientRect();
    const panel = viewport.getBoundingClientRect();
    if (field.bottom > panel.bottom - 12) viewport.scrollTop += field.bottom - panel.bottom + 12;
    else if (field.top < panel.top + 12) viewport.scrollTop -= panel.top + 12 - field.top;
  }, [fit.viewportHeight, fit.height, fit.scale]);
  return (
    <div className={`oep oep-frame ${className}`} lang={lang} data-testid="payment-frame" data-step={step} style={{ height: fit.viewportHeight || undefined }}>
      <nav ref={navRef} className="oep-langbar" aria-label={t.langLabel}>
        <span className="oep-langbar-label">{t.langLabel}</span>
        {(['fr', 'en'] as const).map((l) => <button key={l} type="button" lang={l} className="oep-lang" aria-pressed={lang === l} aria-label={l === 'fr' ? t.frName : t.enName} onClick={() => setLang(l)} data-testid={`payment-language-${l}`}>{l.toUpperCase()}</button>)}
      </nav>
      <div ref={viewportRef} className="oep-fit-viewport" data-testid="payment-frame-fit" data-scale={fit.scale.toFixed(3)} style={{ height: fit.height || undefined }}>
        <div className="oep-fit-canvas" style={{ height: fit.height || undefined }}>
          <div ref={contentRef} className="oep-fit-content" data-testid="payment-frame-content" style={{ transform: `scale(${fit.scale})` }}>{children}</div>
        </div>
      </div>
    </div>
  );
}
