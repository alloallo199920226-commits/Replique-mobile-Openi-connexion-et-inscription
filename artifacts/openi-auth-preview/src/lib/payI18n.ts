import { useCallback, useSyncExternalStore } from 'react';

export type PayLang = 'fr' | 'en';
const KEY = 'oep-pay-lang';
const subs = new Set<() => void>();
let current: PayLang = 'fr';
try { const s = sessionStorage.getItem(KEY); if (s === 'en' || s === 'fr') current = s; } catch { /* storage unavailable: keep default */ }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function setPayLang(l: PayLang) { current = l; try { sessionStorage.setItem(KEY, l); } catch { /* ignore */ } subs.forEach((f) => f()); }

const fr = {
  fr: 'FR', en: 'EN', langLabel: 'Langue', frName: 'Français', enName: 'English',
  titleOp: 'Choisir un opérateur', titleConf: 'Confirmation du dépôt',
  svcInfo: 'Informations de service',
  a1: 'Vérification manuelle', a1s: 'Contrôlée par un administrateur',
  a2: 'Aucun débit ici', a2s: 'Vous réglez via votre opérateur',
  a3: 'Assistance', a3s: 'En cas de difficulté',
  topImg: 'Athlète participant à une course',
  subOp: 'Paiement manuel vérifié', subConf: 'Instructions de paiement manuel',
  tagline: 'Votre paiement en toute confiance', timeLeft: 'Temps restant', close: 'Fermer', backRecharge: 'Retour à la recharge',
  missingOp: "Votre montant de recharge n'a pas été sélectionné ou le brouillon a expiré (20 minutes).",
  missingConf: 'Brouillon de dépôt introuvable ou expiré (20 minutes). Les demandes déjà envoyées restent dans votre historique.',
  backToRecharge: 'Retourner à Recharger', seeRequests: 'Consulter mes demandes',
  amountLabel: 'Montant du paiement', pickMode: 'Veuillez sélectionner un mode de paiement', operatorGroup: 'Opérateur de paiement',
  channelsDown: 'Canaux indisponibles', retry: 'Réessayer', noChannel: "Aucun opérateur n'est configuré pour votre pays pour le moment.",
  phoneLabel: 'Numéro du portefeuille qui effectuera le paiement', phonePh: 'Votre numéro de téléphone',
  phoneWarn: 'Veuillez vérifier le numéro de téléphone avant de soumettre.', submit: 'Soumettre',
  noOperator: 'Aucun opérateur disponible.', phoneInvalid: (n?: number, p?: string) => `Saisissez un numéro valide${n ? ` de ${n} chiffres` : ''} (sans ${p}).`,
  noticeB: 'Paiement manuel.', notice: 'Coordonnées fournies par l’administration. Aucun paiement n’a été initié ou confirmé par cette page.',
  chooseFirst: "Choisissez d'abord un opérateur et votre numéro.", chooseOp: 'Choisir un opérateur',
  merchantName: 'Nom du marchand', merchantAcct: 'Compte marchand', amount: 'Montant', copy: 'Copier',
  cName: 'Nom', cAcct: 'Compte', cAmt: 'Montant', cCode: 'Code', copied: (l: string) => `${l} copié.`, copyDenied: 'Copie refusée : sélectionnez le texte manuellement.',
  appPayment: 'Paiement depuis votre application', appPaymentHow: 'Veuillez copier le numéro de réception, puis effectuer le transfert depuis votre application Mobile Money ou le menu Mobile Money de votre téléphone. Revenez ensuite sur cette page et cliquez sur « Obtenir le résultat ».',
  ussd: 'Code USSD', ussdHow: "Composez le code de votre opérateur et suivez les instructions à l'écran.", noCode: 'Code non configuré',
  dialError: 'Le code de transfert doit être configuré par l’administrateur.',
  result: 'Obtenir le résultat',
  requestRegistered: 'Votre demande de dépôt est enregistrée dans l’administration. Statut :',
  redirectHome: (seconds: number) => `Retour à l’accueil dans ${seconds} seconde${seconds > 1 ? 's' : ''}.`,
  noPayment: 'Aucun paiement n’a été lancé. Les coordonnées et la validation seront disponibles après configuration par l’administrateur.',
  manualDetails: 'Coordonnées fournies par l’administration. Aucun paiement n’a été initié ou confirmé par cette page.',
  dial: 'Composer le code', copyCode: 'Copier le code', noPin: 'Aucun code PIN ne vous sera demandé sur cette page. Ne le communiquez à personne.',
  valForm: 'Validation du dépôt', valInfo: 'Après votre transfert, saisissez la référence reçue dans le SMS de confirmation. Un administrateur vérifie le montant et la référence avant tout crédit.',
  refLabel: 'Référence du transfert', refPh: 'Référence de la transaction', sending: 'Envoi en cours…', sendProof: 'Envoyer ma preuve de paiement',
  refInvalid: 'Saisissez la référence réelle de votre transfert (3 caractères minimum).', retrySafe: 'Vous pouvez réessayer sans risque de doublon.',
  errPrefix: 'Détail du serveur', payerUsed: 'Numéro utilisé', modify: 'Modifier', recent: 'Mes demandes récentes', allRequests: 'Voir tout l\'historique',
  storageError: "Le stockage de session est indisponible. L’opération est bloquée pour éviter les doublons. Autorisez le stockage du navigateur puis réessayez.",
  manualB: 'Vérification manuelle.', manualN: 'Cliquer ou composer un code ne crédite jamais votre solde.',
  // history list
  stOk: 'Crédité', stNo: 'Rejeté', stWait: 'En attente de vérification', ref: 'Réf.', reason: 'Motif', noReq: 'Aucune demande de dépôt manuel.',
  reqDown: 'Demandes indisponibles', loading: 'Chargement…',
};
type Dict = typeof fr;
const en: Dict = {
  fr: 'FR', en: 'EN', langLabel: 'Language', frName: 'Français', enName: 'English',
  titleOp: 'Choose an operator', titleConf: 'Deposit confirmation',
  svcInfo: 'Service information',
  a1: 'Manual review', a1s: 'Checked by an administrator',
  a2: 'No charge here', a2s: 'You pay via your operator',
  a3: 'Support', a3s: 'If you need assistance',
  topImg: 'Athlete taking part in a race',
  subOp: 'Verified manual payment', subConf: 'Manual payment instructions',
  tagline: 'Your payment with confidence', timeLeft: 'Time left', close: 'Close', backRecharge: 'Back to top-up',
  missingOp: 'Your top-up amount was not selected or the draft expired (20 minutes).',
  missingConf: 'Deposit draft not found or expired (20 minutes). Requests already sent remain in your history.',
  backToRecharge: 'Back to Top up', seeRequests: 'View my requests',
  amountLabel: 'Payment amount', pickMode: 'Please select a payment method', operatorGroup: 'Payment operator',
  channelsDown: 'Channels unavailable', retry: 'Retry', noChannel: 'No operator is configured for your country at the moment.',
  phoneLabel: 'Number of the wallet that will make the payment', phonePh: 'Your phone number',
  phoneWarn: 'Please check the phone number before submitting.', submit: 'Submit',
  noOperator: 'No operator available.', phoneInvalid: (n?: number, p?: string) => `Enter a valid number${n ? ` of ${n} digits` : ''} (without ${p}).`,
  noticeB: 'Manual payment.', notice: 'Details provided by the administrator. No payment has been initiated or confirmed by this page.',
  chooseFirst: 'First choose an operator and your number.', chooseOp: 'Choose an operator',
  merchantName: 'Merchant name', merchantAcct: 'Merchant account', amount: 'Amount', copy: 'Copy',
  cName: 'Name', cAcct: 'Account', cAmt: 'Amount', cCode: 'Code', copied: (l: string) => `${l} copied.`, copyDenied: 'Copy denied: select the text manually.',
  appPayment: 'Pay using your app', appPaymentHow: 'Please copy the recipient number, then send the money using your Mobile Money app or your phone’s Mobile Money menu. Return to this page afterwards and click “Get the result”.',
  ussd: 'USSD code', ussdHow: "Dial your operator's code and follow the on-screen instructions.", noCode: 'Code not configured',
  dialError: 'The transfer code must be configured by the administrator.',
  result: 'Get the result',
  requestRegistered: 'Your deposit request has been saved for administration review. Status:',
  redirectHome: (seconds: number) => `Returning home in ${seconds} second${seconds === 1 ? '' : 's'}.`,
  noPayment: 'No payment has been initiated. Recipient details and verification will be available after administrator configuration.',
  manualDetails: 'Details provided by the administrator. No payment has been initiated or confirmed by this page.',
  dial: 'Dial the code', copyCode: 'Copy the code', noPin: 'No PIN will be requested on this page. Never share it with anyone.',
  valForm: 'Deposit validation', valInfo: 'After your transfer, enter the reference from the confirmation SMS. An administrator checks the amount and reference before any credit.',
  refLabel: 'Transfer reference', refPh: 'Transaction reference', sending: 'Sending…', sendProof: 'Send my proof of payment',
  refInvalid: 'Enter the real reference of your transfer (3 characters minimum).', retrySafe: 'You can retry safely, with no risk of duplicates.',
  errPrefix: 'Server detail', payerUsed: 'Number used', modify: 'Edit', recent: 'My recent requests', allRequests: 'See full history',
  storageError: 'Session storage is unavailable. The operation is blocked to prevent duplicates. Allow browser storage, then retry.',
  manualB: 'Manual review.', manualN: 'Clicking or dialing a code never credits your balance.',
  stOk: 'Credited', stNo: 'Rejected', stWait: 'Awaiting review', ref: 'Ref.', reason: 'Reason', noReq: 'No manual deposit requests.',
  reqDown: 'Requests unavailable', loading: 'Loading…',
};
export const DICT: Record<PayLang, Dict> = { fr, en };
export function usePayLang() {
  const lang = useSyncExternalStore(subscribe, () => current, () => 'fr' as PayLang);
  const set = useCallback((l: PayLang) => setPayLang(l), []);
  return { lang, setLang: set, t: DICT[lang] };
}
