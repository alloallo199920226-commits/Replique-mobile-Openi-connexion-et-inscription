import { useEffect, useState } from 'react';

const origFetch = window.fetch.bind(window);
let installed = false;
/** App-level configuration of the generated client: same-origin cookies + CSRF-style header on unsafe requests. */
export function installApiDefaults() {
  if (installed) return;
  installed = true;
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url;
    if (!/^(https?:\/\/[^/]+)?\/api(\/|$)/.test(url)) return origFetch(input, init);
    const method = (init?.method || (typeof input !== 'string' && !(input instanceof URL) ? input.method : 'GET')).toUpperCase();
    const headers = new Headers(init?.headers || (typeof input !== 'string' && !(input instanceof URL) ? input.headers : undefined));
    if (method !== 'GET' && method !== 'HEAD') {
      headers.set('X-Openi-Request', '1');
      headers.set('Content-Type', 'application/json');
      const hasBody = init?.body != null || (typeof input !== 'string' && !(input instanceof URL) && input.body != null);
      return origFetch(input, { ...init, headers, credentials: 'include', ...(hasBody ? {} : { body: '{}' }) });
    }
    return origFetch(input, { ...init, headers, credentials: 'include' });
  };
}

export async function apiGet<T>(path: string): Promise<T> {
  const r = await fetch(`/api${path}`, { credentials: 'include', headers: { Accept: 'application/json' } });
  const text = await r.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!r.ok) throw Object.assign(new Error(msgFrom(data) || `Erreur ${r.status}`), { status: r.status, data });
  return data as T;
}
function msgFrom(d: unknown): string {
  if (d && typeof d === 'object') {
    const o = d as Record<string, unknown>;
    for (const k of ['detail', 'message', 'error']) {
      const v = o[k];
      if (typeof v === 'string') return v;
      if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? x : (x as { msg?: string })?.msg || JSON.stringify(x))).join(' ; ');
    }
  }
  return '';
}
export function errMsg(e: unknown): string {
  const x = e as { data?: unknown; message?: string; status?: number };
  return msgFrom(x?.data) || x?.message || 'Une erreur est survenue.';
}
export const errStatus = (e: unknown): number | undefined => (e as { status?: number })?.status;
export const uuid = (): string => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); }));
export const fcfa = (n: number | undefined | null) => `FCFA ${Number(n ?? 0).toLocaleString('en-US')}`;
export const dt = (s: string) => { const d = new Date(s); return Number.isNaN(d.getTime()) ? s : d.toLocaleString('fr-FR'); };
export const str = (v: unknown) => (v == null ? '' : String(v));
export function useKeyed<T>(key: string, make: () => T): T {
  const [m] = useState(() => new Map<string, T>());
  if (!m.has(key)) m.set(key, make());
  return m.get(key) as T;
}
export function useDebounced<T>(v: T, ms = 350): T {
  const [x, setX] = useState(v);
  useEffect(() => { const t = setTimeout(() => setX(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return x;
}
