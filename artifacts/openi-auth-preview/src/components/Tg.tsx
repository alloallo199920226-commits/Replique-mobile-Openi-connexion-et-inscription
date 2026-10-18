import { ChevronRight, Send } from 'lucide-react';
export const TgIcon = ({ s = 36 }: { s?: number }) => <span style={{ width: s, height: s, borderRadius: '50%', background: '#1a9ad6', display: 'grid', placeItems: 'center', color: '#fff', flex: 'none' }}><Send size={s * 0.5} /></span>;
export function TgRow({ label, onClick, bg = '#f6f6f6' }: { label: string; onClick: () => void; bg?: string }) {
  return <button type="button" onClick={onClick} data-testid={`tg-${label}`} style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', padding: 12, background: bg, border: 0, borderRadius: 12, cursor: 'pointer', fontSize: 16, color: '#555', textAlign: 'left', fontFamily: 'inherit' }}>
    <TgIcon /><span style={{ flex: 1 }}>{label}</span><ChevronRight size={20} /></button>;
}
