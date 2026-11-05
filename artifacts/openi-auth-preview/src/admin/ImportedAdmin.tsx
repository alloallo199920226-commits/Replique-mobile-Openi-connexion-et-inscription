import { useState } from 'react';
import './imported-admin.css';
import { useTitle } from '../lib/ui';

export default function ImportedAdmin({ nativePath }: { nativePath: string }) {
  useTitle('Administration');
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  // A new administration visit must not reuse a cached iframe document.
  const [visit] = useState(() => Date.now().toString());
  const adminUrl = `${base}/imported-admin/index.html?visit=${visit}`;
  return (
    <div className="ia-shell">
      <div className="ia-bar">
        <span>ATHLON WORLD</span>
        <a href={`${base}${nativePath}`}>Console native (contenus et audit)</a>
        <a href={adminUrl} target="_blank" rel="noreferrer">Ouvrir l'administration originale</a>
      </div>
      <iframe className="ia-frame" title="Administration ATHLON WORLD" src={adminUrl} />
    </div>
  );
}
