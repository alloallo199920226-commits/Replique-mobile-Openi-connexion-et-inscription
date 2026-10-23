import { Link } from 'wouter';
import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Bell, CircleCheck, Gift, X } from 'lucide-react';
import { FaWhatsapp, FaTelegramPlane } from 'react-icons/fa';
import { useGetAnnouncements } from '@workspace/api-client-react';
import { Modal } from '../lib/ui';
import { useConfig } from '../lib/session';
import './HomeNotification.css';

const https = (u?: unknown) => (typeof u === 'string' && /^https:\/\//i.test(u.trim()) ? u.trim() : '');

const CARDS: { title: string; body: string }[] = [
  { title: 'Bonus de bienvenue de 1,500 FCFA et commissions d’équipe de 40 % (niveau 1), 2 % (niveau 2) et 1 % (niveau 3) :', body: 'le bonus est crédité à l’inscription ; les commissions s’appliquent uniquement au premier dépôt approuvé de chaque membre. Les achats de produits ne génèrent aucune commission.' },
  { title: 'Bonus de présence quotidienne :', body: '200 FCFA, une fois par jour (jour UTC).' },
  { title: 'Vous pouvez acheter plusieurs produits.', body: 'Le premier revenu est versé après 24 heures complètes d’activation, puis toutes les 24 heures selon la durée et le revenu quotidien enregistrés sur la fiche du produit. Les revenus cessent à la fin de sa validité.' },
  { title: 'Retrait : minimum 1 500 FCFA, frais de 20 %.', body: 'Horaires normaux : 10 h–18 h, heure de Casablanca. Le montant est retenu, puis versé manuellement après vérification. Contactez le service client en cas de problème.' },
];

function Cta({ href, cls, icon, label, id }: { href: string; cls: string; icon: React.ReactNode; label: string; id: string }) {
  const inner = <>{icon}<span>{label}</span><ArrowRight size={18} className="ar" aria-hidden /></>;
  return href
    ? <a className={`sn-cta ${cls}`} href={href} target="_blank" rel="noopener noreferrer" data-testid={id}>{inner}</a>
    : <Link className={`sn-cta ${cls}`} href="/support" data-testid={id}>{inner}</Link>;
}

export default function HomeNotification({ onClose }: { onClose: () => void }) {
  const contentRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, height: undefined as number | undefined });
  const { data: cfg } = useConfig();
  const site = (cfg?.site || {}) as Record<string, unknown>;
  const wa = https(site.whatsapp_url);
  const tg = https(site.telegram_channel_url) || https(site.telegram_group_url);
  const ann = useGetAnnouncements();
  const list = (ann.data || []).map((x) => ({ id: String(x.id), title: String(x.data?.title ?? '').trim(), body: String(x.data?.body ?? '').trim() })).filter((x) => x.title || x.body);
  useLayoutEffect(() => {
    const content = contentRef.current;
    const footer = footerRef.current;
    if (!content || !footer) return;
    const measure = () => {
      const overlay = content.closest('.shokz-notification');
      const style = overlay ? getComputedStyle(overlay) : null;
      const margins = style ? parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) : 32;
      const height = Math.ceil(content.scrollHeight);
      const available = Math.max(1, (window.visualViewport?.height ?? window.innerHeight) - margins - footer.offsetHeight - 4);
      const scale = height ? Math.min(1, available / height) : 1;
      const fittedHeight = height * scale;
      setFit((old) => Math.abs(old.scale - scale) < 0.001 && old.height === fittedHeight ? old : { scale, height: fittedHeight });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    observer.observe(footer);
    window.visualViewport?.addEventListener('resize', measure);
    window.addEventListener('resize', measure);
    measure();
    return () => {
      observer.disconnect();
      window.visualViewport?.removeEventListener('resize', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);
  return (
    <Modal className="shokz-notification" label="Notifications SHOKZ" onClose={onClose}>
      <button type="button" className="sn-x" onClick={onClose} aria-label="Fermer" data-testid="button-close-notification"><X size={18} /></button>
      <div className="sn-fit-viewport" style={{ height: fit.height }}>
        <div ref={contentRef} className="sn-fit-content" style={{ transform: `scale(${fit.scale})` }}>
        <header className="sn-head">
          <div className="sn-medal"><Bell size={34} fill="currentColor" aria-hidden /></div>
          <h2 className="sn-title">NOTIFY</h2>
          <span className="sn-badge">SHOKZ</span>
        </header>
        <div className="sn-body">
          <p className="sn-intro"><Gift size={30} aria-hidden /><span><b>Rechargez, achetez un produit puis retirez vos gains</b><br /><small>(dépôt minimum {(cfg?.min_deposit ?? 3000).toLocaleString('fr-FR')} FCFA · retrait minimum 1 500 FCFA, frais de 20 %)</small></span></p>
          {CARDS.map((c, i) => (
            <section className="sn-card" key={i} data-testid={`card-rule-${i + 1}`}>
              <span className="sn-num" aria-hidden>{i + 1}</span>
              <p><b>{c.title}</b>{' '}{c.body}</p>
            </section>
          ))}
          {list.map((a, i) => (
            <section className="sn-card sn-ann" key={a.id} data-testid={`card-announcement-${i}`}>
              <p>{a.title && <b>{a.title}</b>}{a.title && a.body ? ' ' : ''}{a.body}</p>
            </section>
          ))}
        </div>
        </div>
      </div>
      <div className="sn-footer" ref={footerRef}>
          <div className="sn-row">
            <Cta href={wa} cls="wa" icon={<FaWhatsapp size={34} aria-hidden />} label="WhatsApp" id="link-whatsapp" />
            <Cta href={tg} cls="tg" icon={<FaTelegramPlane size={32} aria-hidden />} label="Telegram" id="link-telegram" />
          </div>
          <button type="button" className="sn-ok" onClick={onClose} data-testid="button-accept-notification"><CircleCheck size={26} aria-hidden />D’accord !</button>
      </div>
    </Modal>
  );
}
