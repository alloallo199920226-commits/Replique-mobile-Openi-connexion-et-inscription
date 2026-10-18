import type { ReactNode } from 'react';
import { errMsg } from '../lib/api';

export type Flash = { ok: boolean; t: string } | null;
export const FlashMsg = ({ f }: { f: Flash }) => f ? <div role={f.ok ? 'status' : 'alert'} className={`msg ${f.ok ? '' : 'e'}`} data-testid="admin-flash">{f.t}</div> : null;
export const flashErr = (e: unknown): Flash => ({ ok: false, t: errMsg(e) });
export const Panel = ({ title, children }: { title?: string; children: ReactNode }) => <section className="pn">{title && <h2>{title}</h2>}{children}</section>;
export const Skel = () => <div style={{ display: 'grid', gap: 8 }}><div className="skel" style={{ height: 20, width: '40%' }} /><div className="skel" style={{ height: 60 }} /></div>;
export const QErr = ({ e, retry }: { e: unknown; retry: () => void }) => <div role="alert" className="msg e">{errMsg(e)} <button className="b l" onClick={retry}>Réessayer</button></div>;
export const n = (v: unknown) => Number(v ?? 0);
