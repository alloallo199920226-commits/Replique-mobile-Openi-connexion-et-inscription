import './imported-admin.css';
import { useTitle } from '../lib/ui';

export default function ImportedAdmin({ nativePath }: { nativePath: string }) {
  useTitle('Administration');
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return (
    <div className="ia-shell">
      <div className="ia-bar">
        <span>Open-Ear</span>
        <a href={`${base}${nativePath}`}>Console native (contenus et audit)</a>
        <a href={`${base}/imported-admin/index.html`} target="_blank" rel="noreferrer">Ouvrir l'administration originale</a>
      </div>
      <iframe className="ia-frame" title="Administration Open-Ear" src={`${base}/imported-admin/index.html`} />
    </div>
  );
}
