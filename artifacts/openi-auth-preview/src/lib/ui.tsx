import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { ArrowLeft, Bell, House, ShoppingCart, Users, User } from 'lucide-react';

export const BASE = import.meta.env.BASE_URL;
export const photo = (n: string) => `${BASE}photos/${n}`;
export function RouteScrollReset() {
  const [location] = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }, [location]);
  return null;
}
export function useTitle(t: string) {
  useEffect(() => { const b = 'ATHLON WORLD'; document.title = `${t} - ${b}`;
    let m = document.querySelector('meta[name=description]'); if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'description'); document.head.appendChild(m); }
    const description = `${t} : portail de compte ${b}.`;
    m.setAttribute('content', description);
    for (const [selector, content] of [
      ['meta[property="og:title"]', document.title],
      ['meta[name="twitter:title"]', document.title],
      ['meta[property="og:description"]', description],
      ['meta[name="twitter:description"]', description],
    ]) document.querySelector(selector)?.setAttribute('content', content);
  }, [t]);
}
export function Demo({ text }: { text: string }) {
  return <p className="demo" data-testid="text-demo">{text}</p>;
}
export function Page({ title, theme = '', back = '/my', nav = false, right, children }: { title: string; theme?: string; back?: string; nav?: boolean; right?: ReactNode; children: ReactNode }) {
  useTitle(title);
  return (
    <div className={`page ${theme} ${nav ? '' : 'nonav'}`}>
      <header className="hdr">
        <Link href={back} className="ib" aria-label="Retour" data-testid="link-back"><ArrowLeft size={22} /></Link>
        <h1>{title}</h1>
        <span style={{ minWidth: 40 }}>{right}</span>
      </header>
      {children}
      {nav && <BottomNav />}
    </div>
  );
}
export function BottomNav({ onHome }: { onHome?: () => void } = {}) {
  const [loc] = useLocation();
  const items = [['/home', 'Accueil', House], ['/products', 'Produit', ShoppingCart], ['/team', 'Équipe', Users], ['/my', 'Moi', User]] as const;
  return (
    <nav className="athlon-nav" aria-label="Navigation principale">
      {items.map(([h, l, I]) => {
        const on = loc === h || (h === '/products' && loc.startsWith('/products/')) || (h === '/team' && loc.startsWith('/team/')) || (h === '/home' && (loc === '/' || loc === '/notifications'));
        return <Link key={h} href={h} onClick={h === '/home' ? onHome : undefined} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} data-testid={`nav-${l}`}><I size={24} /><span>{l}</span></Link>;
      })}
    </nav>
  );
}
export const BellBtn = ({ onClick }: { onClick: () => void }) => <button className="ib" onClick={onClick} aria-label="Notifications" data-testid="button-bell"><Bell size={22} /></button>;

export function Modal({ onClose, label, children, className = '' }: { onClose: () => void; label: string; children: ReactNode; className?: string }) {
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!dialog.current?.contains(document.activeElement)) dialog.current?.focus();
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close.current(); }
      if (e.key !== 'Tab' || !dialog.current) return;
      const elements = Array.from(dialog.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(el => el.offsetParent !== null);
      const first = elements[0], last = elements[elements.length - 1];
      if (!first) { e.preventDefault(); dialog.current.focus(); }
      else if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || document.activeElement === dialog.current)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = previousOverflow; if (prev?.isConnected) prev.focus(); };
  }, []);
  return (
    <div className={`ov ${className}`} onClick={onClose} data-testid="overlay">
      <div ref={dialog} tabIndex={-1} className="dlg" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}
export function Notice({ title, text, onClose }: { title: string; text: string; onClose: () => void }) {
  return (
    <Modal onClose={onClose} label={title}>
      <div className="body" style={{ paddingTop: 20 }}>
        <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>{title}</h2><p>{text}</p>
        <button autoFocus className="btn full" onClick={onClose} data-testid="button-close-notice">OK</button>
      </div>
      <div style={{ height: 16 }} />
    </Modal>
  );
}
export function Loading({ label = 'Chargement…' }: { label?: string }) {
  return <div role="status" aria-busy="true" style={{ padding: 24, display: 'grid', gap: 10 }} data-testid="status-loading"><div className="skel" style={{ height: 22, width: '60%' }} /><div className="skel" style={{ height: 70 }} /><div className="skel" style={{ height: 70 }} /><span className="sr-only">{label}</span></div>;
}
export function ErrorBox({ text, onRetry, retryLabel = 'Réessayer' }: { text: string; onRetry?: () => void; retryLabel?: string }) {
  return <div role="alert" className="demo" style={{ background: '#fdecea', color: '#a12a1c', borderColor: '#f5c2bb' }} data-testid="status-error">{text}{onRetry && <> <button type="button" onClick={onRetry} style={{ textDecoration: 'underline', background: 'none', border: 0, color: 'inherit', cursor: 'pointer', font: 'inherit', fontWeight: 700 }} data-testid="button-retry">{retryLabel}</button></>}</div>;
}
