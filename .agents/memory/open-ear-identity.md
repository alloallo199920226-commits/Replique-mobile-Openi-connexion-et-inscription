---
name: ATHLON WORLD identity
description: ATHLON WORLD running identity, historical reference exceptions and preserved financial behavior.
---

The visible platform now uses **ATHLON WORLD** everywhere, including secondary account pages, notifications, payment presentation, administration labels, page titles and favicon. Payment presentation uses **ATHLON WORLD Pay**.

**Why:** After requesting every remaining page be harmonized, the user explicitly said Open-Ear should become ATHLON WORLD everywhere, with premium runner imagery and a corrected favicon. This supersedes earlier visual/name exclusions, not operational rules.

**How to apply:** Use the approved running identity consistently while preserving configured content/contact links, real data, authentication, financial rules and administrative workflows. Historical page-specific instructions below still apply where they do not conflict with this broader visual harmonization.

Pour les pages de paiement, garder leur forme initiale et les harmoniser uniquement avec le rebranding, sans ajouter d’options.

**Why:** L’utilisateur a corrigé explicitement la portée du rebranding : « garde sa forme initial puis tu l'harmonise juste avec la nouvelle rebranding » et signale des options qui n’existaient pas.

**How to apply:** Retrouver la présentation de référence avant de modifier ces pages. Ne pas inventer de sections ou de parcours, ni supprimer au hasard une vérification de paiement lorsque les options contestées ne sont pas identifiées.

Rechercher les ajouts dans les premières versions du projet plutôt que demander à l’utilisateur d’énumérer les anciennes options.

**Why:** À la demande de préciser les éléments ajoutés, l’utilisateur a répondu : « J’ignore tu devrai les retrouver ».

**How to apply:** Comparer l’historique de la page à sa première implémentation, pas uniquement à la dernière modification de marque. Distinguer les ajouts de présentation des contrôles de paiement présents dès l’origine.

La référence initiale du paiement manuel est l’archive HTML fournie, pas sa première adaptation React. L’utilisateur demande explicitement de retirer le formulaire de preuve/référence, les demandes récentes et l’avertissement inférieur de la confirmation, et de rétablir « Obtenir le résultat ». Sans USSD, remplacer entièrement le bloc USSD et ses boutons par les consignes : copier le numéro de réception, envoyer l’argent depuis l’application ou le menu Mobile Money du téléphone, revenir et cliquer sur « Obtenir le résultat ». Ne pas ajouter ces consignes sous « Code non configuré » ni présenter ce parcours comme bloqué par une configuration manquante.

**Why:** L’utilisateur a désigné précisément ces blocs sur une capture, après que la comparaison limitée à l’adaptation React les avait conservés à tort comme éléments d’origine. Il a ensuite précisé lui-même les instructions de transfert attendues en l’absence de code USSD.

**How to apply:** Préserver les contrôles côté serveur pour les demandes existantes ; ne jamais inventer de référence de transfert pour remplacer le formulaire supprimé. L’utilisateur a ensuite précisé que « Obtenir le résultat » doit réellement enregistrer la déclaration de dépôt dans l’administration puis rediriger vers l’accueil après 10 secondes. Déclencher ce délai uniquement après succès de l’enregistrement, rester sur place en cas d’erreur et conserver l’identité de la demande lors d’une relance. La déclaration est en attente : elle ne prouve pas le paiement et ne crédite jamais automatiquement le compte.

La référence d’une nouvelle déclaration manuelle sans reçu doit inclure le numéro du portefeuille qui effectue le paiement, avec un identifiant unique par demande.

**Why:** L’utilisateur précise : « La référence doit prend en compte le numéro du portefeuille qui effectue le paiement manuel ». Un numéro seul confondrait plusieurs dépôts du même portefeuille.

**How to apply:** Utiliser le numéro payeur de la demande, pas le téléphone d’inscription ou le compte marchand. Distinguer cette référence interne d’un reçu opérateur, préserver les références historiques et ne jamais recréditer une opération après un changement de présentation.

Les deux écrans ATHLON WORLD Pay de sélection et de confirmation ne doivent pas afficher les mentions « paiement manuel », « administrateur » ou « admin » côté client.

**Why:** Le protocole de reconstruction fourni par l’utilisateur l’interdit explicitement, tout en demandant de préserver les fonctions réelles.

**How to apply:** Présenter le paiement via l’opérateur et l’attente de vérification avec des mots destinés au client. Conserver la vérification effective, la séparation entre déclaration et paiement confirmé, les données réelles et le comportement d’enregistrement suivi du retour à l’accueil.

The “Mon équipe” member-detail screen also follows the supplied ATHLON WORLD reference: level selection, masked members and a stadium-track end state, without replacing real values with the reference's examples.

**Why:** The user supplied a separate member-detail reconstruction protocol, explicitly preserving existing API data and business rules.

**How to apply:** Keep member deposit totals distinct from referral commissions. Decorative laurels must yield space to large real amounts; do not invent a member-profile route when the existing service provides no member identifier.

The Service client page follows the supplied ATHLON WORLD headset-adviser reference, while actual configured contact destinations and handles remain authoritative.

**Why:** The user's support reconstruction protocol explicitly says to preserve existing contact URLs and never fabricate them; the screenshot's example handle is not a contact-change instruction.

**How to apply:** Keep optional channels, configured availability and custom service imagery. Preserve both password-safety tips and do not extend this rebrand to payment or notification pages.

The account-linking page is an ATHLON WORLD visual exception too, following the supplied “Lier une carte bancaire” reference with real withdrawal-recipient functionality.

**Why:** The user explicitly supplied a page-specific reconstruction protocol requiring existing linking, validation, and deletion behavior to remain functional.

**How to apply:** Keep the five independent Mobile Money operator choices and national-number validation. Require confirmation before deletion, show success only after server confirmation, and never request PIN, CVV or OTP.

The login, registration, home, product, “Moi”, “Équipe”, recharge, presence, withdrawal and history pages are explicit exceptions: reproduce the supplied **ATHLON WORLD** marathon references, retaining existing authentication and operational functions.

**Why:** The user chose “Remplacer la connexion Openi”, then supplied registration, home, VIP catalog, account, team, withdrawal and history references with instructions to preserve all real financial data and actions.

The withdrawal reference specifically uses **ENTREPRISE QUI ORGANISE DES COURSES** in its header. Its pictured balance and recipient are examples, never replacements for actual account data. Keep every withdrawal instruction and existing eligibility, fee, account-selection, idempotency and manual-verification rule unchanged.

**Why:** The withdrawal reconstruction protocol explicitly prioritizes financial integrity over screenshot sample values.

**How to apply:** Scope that tagline to the withdrawal page; use marathon imagery without headphones and retain the real withdrawal and history flows.

The history reconstruction also uses **ENTREPRISE QUI ORGANISE DES COURSES** and the exact global labels **Recharges, Retraits, Solde**. Preserve real amounts, dates, channels, references and statuses; never turn a pending or unknown record into a success for visual fidelity.

**Why:** The user explicitly supplied this history-specific protocol and prohibited changes to financial records or existing history functionality.

**How to apply:** Apply the sporting presentation to all three history destinations while retaining manual-deposit requests, balance entries, existing filters, pagination, errors and empty/loading states.

The Présence reference uses the courses signature, a female runner portrait and a medal-shaped daily reward. Its pictured 200 FCFA and one day must never replace actual attendance data.

**Why:** The user explicitly requested this reconstruction and required live statistics, server-confirmed rewards, one check-in per UTC day, and verification against the supplied image.

**How to apply:** Preserve the existing attendance API and UTC policy. Do not show a successful reward before server confirmation or let visual changes enable repeated requests. Preserve honest loading, retry and error states.

**How to apply:** Scope the sporting identity to login, registration, home, products, “Moi”, “Équipe” and withdrawals. Product, account, team and withdrawal imagery must show running/marathons only, without earphones or electronics, including the owned-products destination reached after purchase; this supersedes the older clip-on imagery rule on those surfaces. Keep real API-derived VIP prices, incomes and durations rather than screenshot example values, and never label income guaranteed. Account balances, income, phone and invitation code must remain real session data. Team codes, invitation URLs, aggregates, level counts and rewards must remain live data, with real clipboard feedback and the existing team-detail destinations. The team redesign must not change the 40/2/1 first-approved-deposit commission policy or add retroactive rewards. Keep Dépôt, Retrait, Présence and Assistance linked to their actual existing functions on home, and preserve Recharge, Retrait, Historique and every existing service label on “Moi”. Keep exactly Accueil, Produit, Équipe and Moi in that order; the user's new shared navigation styling applies across pages. Do not create event bookings, rename other features, alter payments or introduce new authentication. Preserve referral-code handling, account creation, catalog-backed search, logout/session reset and notification behavior.

Do not display the payment provider's SonaraPay name anywhere in the frontend; use **Open-Ear Pay**, including administration labels and notifications.

**Why:** The user explicitly requested that SonaraPay not appear in the frontend.

**How to apply:** Change visible wording only. Preserve provider identifiers, API routes, credentials, reconciliation and payment behavior.

The Recharge page now follows the supplied **ATHLON WORLD** marathon reference, with the signature **ENTREPRISE QUI ORGANISE DES COURSES** and sporting imagery. This supersedes the earlier turquoise photograph of people wearing headphones.

**Why:** The user supplied a later recharge-specific reconstruction protocol and reference while explicitly requiring the existing financial flow to remain intact.

**How to apply:** Preserve editable amounts, backend-configured limits with the existing 3,000 FCFA minimum fallback, preset choices, manual requests, account-scoped drafts and operator selection. Keep this change scoped to Recharge; do not propagate it to the payment steps or notification.

The profile should follow the user's ivory/black/orange reference, with a warm-lit headphone banner and no notification or account icons at the top.

**Why:** The user supplied a specific profile reference and explicitly removed those two icons.

**How to apply:** Keep the Open-Ear name and real account data rather than the reference's typo and example figures. This profile-specific headphone imagery supersedes the general clip-on rule on this page only.

**Why:** The user explicitly requested this brand and imagery change.

**How to apply:** The later explicit Athlon homepage request supersedes the previous instruction to leave the home appearance unchanged. The existing notification remains unchanged, including its images, content and operational behavior. Preserve payment functionality and actual operator branding while changing platform presentation.

The two payment steps should share the user's navy/cyan/blue-neon reference, including its premium headphone imagery.

**Why:** The user subsequently supplied this payment-specific visual reference and asked for consistency on the following payment step; it supersedes the earlier ivory/teal payment presentation.

**How to apply:** Keep the real name Open-Ear Pay despite the generated reference's “Open-Far” lettering. Reproduce its visual styling with real responsive components, while retaining truthful manual-verification messaging rather than instant-processing or round-the-clock support claims.

Both payment steps must be compact in width and height and fit without scrolling, like the notification. Their language control must actually switch the content between French and English, with French as the default.

**Why:** The user explicitly requested compact, non-scrolling payment steps and a functional English/French translation button.

**How to apply:** Keep all payment controls and instructions reachable when fitting the viewport, including after validation and keyboard changes. Preserve entered form values when switching language; carry the choice between the two steps without changing other pages.

The direct Mobile Money payment states are a later visual exception: use the approved **SHOKZ INDUSTRIE eyewear** composition with the **Open-Ear Pay** payment block.

**Why:** The user supplied four eyewear-based references, reviewed their canvas mockups, and requested integration into the real payment journey. This supersedes headphone/clip-on imagery for these direct-payment screens only.

**How to apply:** Keep the rest of the platform's identity and manual-payment rules unchanged. Never copy prototype disclosures, fake references, simulated success, or cosmetic state controls into the real payment journey; only a confirmed server credit can show success.

Browser page titles must use the spelling **Openi Ear**, with a hyphen separator, for example **Accueil - Openi Ear**.

**Why:** The user explicitly supplied this spelling and format for page titles after the general Open-Ear naming decision.

**How to apply:** Apply this to every page title, including administration. This title-specific request does not itself rename the visible platform or payment branding throughout the interface.

The home-page rebrand exclusion does not exclude explicitly requested navigation changes.

**Why:** The user pointed out that the requested product/cart icon had been changed elsewhere but missed on home.

**How to apply:** Include the home navigation when the user asks for navigation-wide icon changes, while preserving unrelated home artwork and layout.
