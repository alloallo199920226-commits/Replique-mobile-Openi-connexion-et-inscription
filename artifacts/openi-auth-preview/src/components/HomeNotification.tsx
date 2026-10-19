import { Link } from 'wouter';
import { ArrowRight, Bell, CircleCheck, Gift, X } from 'lucide-react';
import { FaWhatsapp, FaTelegramPlane } from 'react-icons/fa';
import { useGetAnnouncements } from '@workspace/api-client-react';
import { Modal } from '../lib/ui';
import { useConfig } from '../lib/session';
import './HomeNotification.css';

const https = (u?: unknown) => (typeof u === 'string' && /^https:\/\//i.test(u.trim()) ? u.trim() : '');

const CARDS: { title: string; body: string }[] = [
  { title: 'Bonus de 2,300 FCFA et commissions d’équipe de 40 % (niveau 1), 2 % (niveau 2) et 1 % (niveau 3) :', body: 'uniquement sur le premier dépôt approuvé de chaque membre. Les achats de produits ne génèrent aucune commission.' },
  { title: 'Bonus de présence quotidienne :', body: '50 FCFA, une fois par jour (jour UTC).' },
  { title: 'Vous pouvez acheter plusieurs produits.', body: 'Le premier revenu est versé 24 heures après l’achat, puis toutes les 24 heures pendant la durée du produit (150 jours pour les produits de référence). Seuls les produits réellement achetés génèrent un revenu.' },
  { title: 'Retrait : minimum 2 200 FCFA, frais de 22 %.', body: 'Le montant demandé est retenu, puis le versement est effectué manuellement après vérification. En cas de problème, contactez le service client.' },
];

function Cta({ href, cls, icon, label, id }: { href: string; cls: string; icon: React.ReactNode; label: string; id: string }) {
  const inner = <>{icon}<span>{label}</span><ArrowRight size={18} className="ar" aria-hidden /></>;
  return href
    ? <a className={`sn-cta ${cls}`} href={href} target="_blank" rel="noopener noreferrer" data-testid={id}>{inner}</a>
    : <Link className={`sn-cta ${cls}`} href="/support" data-testid={id}>{inner}</Link>;
}

export default function HomeNotification({ onClose }: { onClose: () => void }) {
  const { data: cfg } = useConfig();
  const site = (cfg?.site || {}) as Record<string, unknown>;
  const wa = https(site.whatsapp_url);
  const tg = https(site.telegram_channel_url) || https(site.telegram_group_url);
  const ann = useGetAnnouncements();
  const list = (ann.data || []).map((x) => ({ id: String(x.id), title: String(x.data?.title ?? '').trim(), body: String(x.data?.body ?? '').trim() })).filter((x) => x.title || x.body);
  return (
    <Modal className="shokz-notification" label="Notifications SHOKZ" onClose={onClose}>
      <button type="button" className="sn-x" onClick={onClose} aria-label="Fermer" data-testid="button-close-notification"><X size={18} /></button>
      <div className="sn-scroll">
        <header className="sn-head">
          <div className="sn-medal"><Bell size={34} fill="currentColor" aria-hidden /></div>
          <h2 className="sn-title">NOTIFY</h2>
          <span className="sn-badge">SHOKZ</span>
        </header>
        <div className="sn-body">
          <p className="sn-intro"><Gift size={30} aria-hidden /><span><b>Rechargez, achetez un produit puis retirez vos gains</b><br /><small>(minimum 2 200 FCFA, frais de 22 %)</small></span></p>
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
          <div className="sn-row">
            <Cta href={wa} cls="wa" icon={<FaWhatsapp size={34} aria-hidden />} label="WhatsApp" id="link-whatsapp" />
            <Cta href={tg} cls="tg" icon={<FaTelegramPlane size={32} aria-hidden />} label="Telegram" id="link-telegram" />
          </div>
          <button type="button" className="sn-ok" onClick={onClose} data-testid="button-accept-notification"><CircleCheck size={26} aria-hidden />D’accord !</button>
        </div>
      </div>
    </Modal>
  );
}
