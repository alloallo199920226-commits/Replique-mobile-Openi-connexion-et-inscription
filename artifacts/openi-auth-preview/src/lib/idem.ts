import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { uuid } from './api';

type Rec = { sig: string; id: string };
export class StoreError extends Error {
  constructor() { super("Le stockage de session du navigateur est indisponible : l'opération est bloquée par sécurité pour éviter tout doublon. Autorisez le stockage (hors navigation privée restreinte) puis réessayez."); }
}
const store = (): Storage => {
  try { const t = '__openi_probe'; sessionStorage.setItem(t, '1'); sessionStorage.removeItem(t); return sessionStorage; } catch { throw new StoreError(); }
};
// The full signature avoids collisions between two unresolved financial requests.
const k = (acct: string, kind: string, sig: string) => `openi:idem:${acct}:${kind}:${encodeURIComponent(sig)}`;
const prefix = (acct: string, kind: string) => `openi:idem:${acct}:${kind}:`;
/** Retained idempotency UUID per account+kind+exact payload. Throws StoreError (fail closed) if storage is unusable. */
export function idemId(acct: string, kind: string, sig: string): string {
  const st = store(); const key = k(acct, kind, sig);
  try {
    const raw = st.getItem(key);
    if (raw) {
      const r = JSON.parse(raw) as Rec;
      if (r.sig !== sig || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(r.id)) throw new StoreError();
      return r.id;
    }
  } catch { throw new StoreError(); }
  const id = uuid();
  try { st.setItem(key, JSON.stringify({ sig, id })); if (JSON.parse(st.getItem(key) || 'null')?.id !== id) throw new Error(); } catch { throw new StoreError(); }
  return id;
}
export function hasIdem(acct: string, kind: string): boolean {
  try { return Object.keys(sessionStorage).some((x) => x.startsWith(prefix(acct, kind))); } catch { return false; }
}
/** Only call after a KNOWN success, for the exact payload that succeeded. */
export function clearIdem(acct: string, kind: string, sig: string) { try { sessionStorage.removeItem(k(acct, kind, sig)); } catch { /* ignore */ } }
export const refreshAll = (qc: QueryClient) => qc.invalidateQueries();
export const useRefreshAll = () => { const qc = useQueryClient(); return () => refreshAll(qc); };

export type Draft = { amount: number; channel_id?: string; payer_phone?: string; direct_operator?: string; direct_request_id?: string; created_at: number };
export const DRAFT_TTL = 20 * 60 * 1000;
const dk = (acct: string) => `openi:deposit-draft:${acct}`;
/** Returns the draft (validated, TTL-checked) or an explicit error message. */
export function loadDraft(acct: string): { draft: Draft | null; error: string } {
  let st: Storage;
  try { st = store(); } catch (e) { return { draft: null, error: (e as Error).message }; }
  try {
    const raw = st.getItem(dk(acct)); if (!raw) return { draft: null, error: '' };
    const d = JSON.parse(raw) as Partial<Draft> | null;
    const okShape = !!d && Number.isInteger(d.amount) && (d.amount as number) > 0 && typeof d.created_at === 'number' && d.created_at <= Date.now() + 60_000
      && (d.channel_id === undefined || typeof d.channel_id === 'string') && (d.payer_phone === undefined || typeof d.payer_phone === 'string')
      && (d.direct_operator === undefined || typeof d.direct_operator === 'string')
      && (d.direct_request_id === undefined || (typeof d.direct_request_id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(d.direct_request_id)));
    const submittedDirect = !!(d?.direct_request_id && d.direct_operator && d.payer_phone);
    if (!okShape || (Date.now() - (d as Draft).created_at > DRAFT_TTL && !submittedDirect && !hasIdem(acct, 'deposit') && !hasIdem(acct, 'sonara'))) { st.removeItem(dk(acct)); return { draft: null, error: '' }; }
    return { draft: d as Draft, error: '' };
  } catch { try { st.removeItem(dk(acct)); } catch { /* ignore */ } return { draft: null, error: '' }; }
}
/** Throws StoreError when the draft cannot be persisted. */
export function writeDraft(acct: string, d: Draft) {
  const st = store();
  try { st.setItem(dk(acct), JSON.stringify(d)); } catch { throw new StoreError(); }
}
export function clearDraft(acct: string) { try { sessionStorage.removeItem(dk(acct)); } catch { /* ignore */ } }
