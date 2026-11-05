import { useEffect, useRef, useState } from 'react';
import { Link } from 'wouter';
import { ArrowRight, CalendarDays, Check, Coins, ShoppingCart, Wallet, X } from 'lucide-react';
import type { Resource } from '@workspace/api-client-react';
import { Modal, photo } from '../lib/ui';
import './AthlonPurchaseModal.css';

export type AthlonPurchaseModalProps = {
  product: Resource;
  balance: number;
  pending: boolean;
  short: boolean;
  error: string;
  onConfirm: () => void;
  onCancel: () => void;
};

type ProductData = Record<string, unknown>;

const dataString = (value: unknown, fallback = '') =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;

const numeric = (value: unknown): number | undefined => {
  if (typeof value !== 'number' && typeof value !== 'string') return undefined;
  if (value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const money = (amount: number) => `FCFA ${amount.toLocaleString('en-US')}`;

function RunnerTrack() {
  return <svg className="atpm-track-art" viewBox="0 0 360 132" aria-hidden="true">
    <defs>
      <linearGradient id="atpm-track-fill" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#e8f8e8" />
        <stop offset="1" stopColor="#bfe9c5" />
      </linearGradient>
    </defs>
    <path d="M70 132Q160 34 360 18v114Z" fill="url(#atpm-track-fill)" />
    <path d="M105 132Q186 47 360 35M139 132Q212 62 360 51M176 132Q237 77 360 68" fill="none" stroke="#fff" strokeWidth="3" opacity=".9" />
    <path d="M0 119Q104 66 196 59" fill="none" stroke="#98dba3" strokeWidth="2" />
    <g fill="#087d32" stroke="#087d32" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="232" cy="37" r="6" stroke="none" />
      <path d="m230 47-9 19 12 7 7 20m-8-25-14 12-11 1m16-10 11-13 15 3m-17 31-12 17m16-18 13 14" fill="none" />
      <circle cx="286" cy="49" r="5.5" stroke="none" />
      <path d="m284 58-7 16 10 7 6 17m-7-19-12 10-9 1m13-9 10-10 13 2m-13 25-10 15m14-15 11 12" fill="none" />
    </g>
  </svg>;
}

function VipInsignia({ title }: { title: string }) {
  return <svg className="atpm-insignia" viewBox="0 0 210 232" role="img" aria-label={`Écusson ${title}`}>
    <defs>
      <linearGradient id="atpm-gold" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#fff2a8" />
        <stop offset=".25" stopColor="#d9a92e" />
        <stop offset=".5" stopColor="#fff0a2" />
        <stop offset=".76" stopColor="#b98115" />
        <stop offset="1" stopColor="#fff0a2" />
      </linearGradient>
      <linearGradient id="atpm-shield" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#087c32" />
        <stop offset="1" stopColor="#034522" />
      </linearGradient>
      <filter id="atpm-shadow" x="-30%" y="-25%" width="160%" height="160%">
        <feDropShadow dx="0" dy="7" stdDeviation="5" floodColor="#173f27" floodOpacity=".23" />
      </filter>
    </defs>
    <g filter="url(#atpm-shadow)">
      <path d="M105 8 190 49v73q-2 50-85 99-83-49-85-99V49Z" fill="url(#atpm-gold)" />
      <path d="M105 16 182 54v66q-2 44-77 87-75-43-77-87V54Z" fill="url(#atpm-shield)" stroke="#fff0a2" strokeWidth="2" />
      <path d="M105 22 176 58v60q-2 40-71 80-69-40-71-80V58Z" fill="none" stroke="#a8ff00" strokeOpacity=".48" />
      <g fill="none" stroke="url(#atpm-gold)" strokeWidth="3.4" strokeLinecap="round">
        <path d="M47 147c-18-17-20-41-9-58m10 55c-5-12-7-23-5-35m7 19c-8-9-13-20-13-32m14 52c10-13 13-28 11-43m-9 32c9-8 14-18 16-30" />
        <path d="M163 147c18-17 20-41 9-58m-10 55c5-12 7-23 5-35m-7 19c8-9 13-20 13-32m-14 52c-10-13-13-28-11-43m9 32c-9-8-14-18-16-30" />
      </g>
      <g fill="#f4d66e" stroke="#8c641b" strokeWidth="1.2">
        <path d="m83 65 5-19 16 14 16-14 6 19-8-4-3 10H94l-3-10Z" />
        <circle cx="88" cy="44" r="3" /><circle cx="105" cy="55" r="3" /><circle cx="122" cy="44" r="3" />
      </g>
      <path d="M75 82h60" stroke="#d8b54a" strokeOpacity=".65" />
      <text x="105" y="119" textAnchor="middle" fill="#fff" fontFamily="DM Sans, sans-serif" fontSize="25" fontWeight="800" letterSpacing=".3">{title}</text>
      <path d="M71 135h68" stroke="#a8ff00" strokeOpacity=".6" />
      <text x="105" y="157" textAnchor="middle" fill="#e7efdb" fontFamily="DM Sans, sans-serif" fontSize="8.5" fontWeight="700" letterSpacing="2.1">ATHLON WORLD</text>
    </g>
  </svg>;
}

export default function AthlonPurchaseModal({
  product, balance, pending, short, error, onConfirm, onCancel,
}: AthlonPurchaseModalProps) {
  const [closing, setClosing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelRef = useRef(onCancel);
  const pendingRef = useRef(pending);
  cancelRef.current = onCancel;
  pendingRef.current = pending;
  const locked = pending || closing;
  const productData = product.data as ProductData;
  const name = dataString(productData.name, 'Produit');
  const price = numeric(productData.price);
  const income = numeric(productData.daily_income);
  const duration = numeric(productData.duration_days);
  const tier = dataString(productData.vip_level ?? productData.tier ?? productData.level ?? productData.name, 'VIP');
  const tierNumber = tier.match(/^(?:VIP\s*)?(\d+)$/i) ?? name.match(/\bVIP\s*(\d+)/i);
  const safeTier = tierNumber ? `VIP${tierNumber[1]}` : 'VIP';

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const requestClose = () => {
    if (locked || timer.current) return;
    setClosing(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      if (pendingRef.current) {
        setClosing(false);
        return;
      }
      cancelRef.current();
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 350);
  };

  return <Modal onClose={requestClose} label="Confirmer l’achat" className="atpm-overlay">
    <section className={`atpm-card${closing ? ' atpm-is-closing' : ''}`} aria-busy={pending || undefined}>
      <header className="atpm-header">
        <img className="atpm-logo" src={photo('athlon-home-logo.png')} alt="ATHLON WORLD — Entreprise qui organise des courses" />
        <RunnerTrack />
        <button type="button" className="atpm-close" onClick={requestClose} disabled={locked} aria-label="Fermer" data-testid="button-close-purchase">
          <X size={25} strokeWidth={2.5} aria-hidden="true" />
        </button>
      </header>

      <div className="atpm-scroll">
        <div className="atpm-title">
          <span className="atpm-cart-icon"><ShoppingCart size={26} strokeWidth={2.4} aria-hidden="true" /></span>
          <h2>Confirmer l’achat</h2>
        </div>
        <p className="atpm-product-name">{name}</p>

        <section className="atpm-details" aria-label="Détails de l’achat">
          <div className="atpm-vip">
            <VipInsignia title={safeTier} />
          </div>
          <div className="atpm-facts">
            <div className="atpm-fact">
              <span className="atpm-fact-icon"><Coins size={21} strokeWidth={2.3} aria-hidden="true" /></span>
              <p>Prix : <strong data-testid="text-confirm-price">{price === undefined ? '—' : money(price)}</strong></p>
            </div>
            <div className="atpm-fact atpm-fact-income">
              <span className="atpm-fact-icon"><CalendarDays size={21} strokeWidth={2.3} aria-hidden="true" /></span>
              <p>
                Revenu : <strong>{income === undefined ? 'Non renseigné' : `${money(income)} par jour`}</strong>
                {income !== undefined && <> ; premier versement 24 h après l’achat{duration !== undefined && <> , pendant <strong>{duration.toLocaleString('fr-FR')} jours</strong></>}.</>}
                <span className="atpm-disclaimer">Les revenus sont indicatifs et ne sont pas garantis.</span>
              </p>
            </div>
            <div className="atpm-fact">
              <span className="atpm-fact-icon"><Wallet size={21} strokeWidth={2.3} aria-hidden="true" /></span>
              <p>Votre solde : <strong data-testid="text-balance">{money(balance)}</strong></p>
            </div>
          </div>
        </section>

        {short && <p className="atpm-shortfall" role="alert" data-testid="status-insufficient">Votre solde est insuffisant pour acheter ce produit. Rechargez votre compte pour continuer.</p>}
        {error && <p className="atpm-error" role="alert" data-testid="status-purchase-error">{error}</p>}
      </div>

      <footer className="atpm-actions">
        <button type="button" className="atpm-confirm" onClick={onConfirm} disabled={locked || short} data-testid="button-confirm-purchase">
          <span className="atpm-confirm-icon" aria-hidden="true"><Check size={31} strokeWidth={2.5} /></span>
          <span className="atpm-confirm-divider" aria-hidden="true" />
          <span className="atpm-confirm-label">{pending ? 'Achat en cours…' : 'Confirmer l’achat'}</span>
          <span className="atpm-confirm-arrow" aria-hidden="true"><ArrowRight size={24} strokeWidth={3} /></span>
        </button>
        {short && <Link
          href="/recharge"
          className={`atpm-recharge${pending ? ' is-disabled' : ''}`}
          aria-disabled={pending}
          tabIndex={pending ? -1 : 0}
          onClick={(event) => { if (pending) event.preventDefault(); }}
          data-testid="link-recharge"
        >Recharger mon compte <ArrowRight size={17} aria-hidden="true" /></Link>}
        <button type="button" className="atpm-cancel" onClick={requestClose} disabled={locked} data-testid="button-cancel-purchase">
          <span className="atpm-cancel-icon" aria-hidden="true"><X size={23} strokeWidth={2.5} /></span>
          <span>Annuler</span>
        </button>
      </footer>
    </section>
  </Modal>;
}
