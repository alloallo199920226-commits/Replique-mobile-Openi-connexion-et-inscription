import { Link } from 'wouter';
import { ArrowRight, Bell, CalendarDays, CircleCheck, Gift, ShoppingCart, Users, WalletCards, X } from 'lucide-react';
import { FaWhatsapp, FaTelegramPlane } from 'react-icons/fa';
import { useGetAnnouncements } from '@workspace/api-client-react';
import { Modal, photo } from '../lib/ui';
import { useConfig } from '../lib/session';
import './HomeNotification.css';

const https = (u?: unknown) => (typeof u === 'string' && /^https:\/\//i.test(u.trim()) ? u.trim() : '');

const CARDS: { title: string; body: string; Icon: typeof Users }[] = [
  { title: 'Bonus de bienvenue de 1,500 FCFA et commissions d’équipe de 40 % (niveau 1), 2 % (niveau 2) et 1 % (niveau 3) :', body: 'le bonus est crédité à l’inscription ; les commissions s’appliquent uniquement au premier dépôt approuvé de chaque membre. Les achats de produits ne génèrent aucune commission.', Icon: Users },
  { title: 'Bonus de présence quotidienne :', body: '200 FCFA, une fois par jour (jour UTC).', Icon: CalendarDays },
  { title: 'Vous pouvez acheter plusieurs produits.', body: 'Le premier revenu est versé après 24 heures complètes d’activation, puis toutes les 24 heures selon la durée et le revenu quotidien enregistrés sur la fiche du produit. Les revenus cessent à la fin de sa validité.', Icon: ShoppingCart },
  { title: 'Retrait : minimum 1 500 FCFA, frais de 20 %.', body: 'Horaires normaux : 10 h–00 h (minuit), heure du Nigeria (UTC+1). Le montant est retenu, puis versé manuellement après vérification. Contactez le service client en cas de problème.', Icon: WalletCards },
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
  const tg = https(site.telegram_group_url) || https(site.telegram_channel_url);
  const ann = useGetAnnouncements();
  const list = (ann.data || []).map((x) => ({ id: String(x.id), title: String(x.data?.title ?? '').trim(), body: String(x.data?.body ?? '').trim() })).filter((x) => x.title || x.body);
  return (
    <Modal className="athlon-notification" label="Notifications ATHLON WORLD" onClose={onClose}>
      <button type="button" className="sn-x" onClick={onClose} aria-label="Fermer" data-testid="button-close-notification"><X size={18} /></button>
      <div className="sn-fit-viewport">
        <div className="sn-fit-content">
        <header className="sn-head">
          <div className="sn-brand">
            <img className="sn-logo" src={photo('athlon-home-logo.png')} alt="Athlon World — entreprise qui organise des courses" />
            <div className="sn-headline">
              <div className="sn-medal"><Bell size={28} fill="currentColor" aria-hidden /></div>
              <div><h2 className="sn-title">ACTUALITÉS</h2><span className="sn-badge">ATHLON WORLD</span></div>
            </div>
          </div>
        </header>
        <div className="sn-body">
          <p className="sn-intro"><Gift size={30} aria-hidden /><span><b>Rechargez, achetez un produit puis retirez vos gains</b><br /><small>(dépôt minimum {(cfg?.min_deposit ?? 3000).toLocaleString('fr-FR')} FCFA · retrait minimum 1 500 FCFA, frais de 20 %)</small></span></p>
          {CARDS.map((c, i) => (
            <section className="sn-card" key={i} data-testid={`card-rule-${i + 1}`}>
              <span className="sn-card-icon" aria-hidden><span className="sn-num">{i + 1}</span><c.Icon size={28} strokeWidth={2.4} /></span>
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
      <div className="sn-footer">
          <div className="sn-row">
            <Cta href={wa} cls="wa" icon={<FaWhatsapp size={34} aria-hidden />} label="WhatsApp" id="link-whatsapp" />
            <Cta href={tg} cls="tg" icon={<FaTelegramPlane size={32} aria-hidden />} label="Telegram" id="link-telegram" />
          </div>
          <button type="button" className="sn-ok" onClick={onClose} data-testid="button-accept-notification"><CircleCheck size={26} aria-hidden />D’accord !</button>
      </div>
    </Modal>
  );
}
