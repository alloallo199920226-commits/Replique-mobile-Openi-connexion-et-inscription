# Achats et opérations manuelles

## Règles confirmées par le propriétaire

- Bonus de bienvenue : 1 500 FCFA à l'inscription ; commissions 40 / 2 / 1 % sur
  **le premier dépôt approuvé uniquement**. Aucun second jeu de commissions sur
  les achats, revenus, tâches, cadeaux ou crédits administratifs.
- Achats multiples autorisés. Le serveur choisit le compte depuis la session
  et le prix depuis le catalogue actif ; `expected_price` protège contre une
  modification pendant la confirmation.
- Instantané intégral de chaque produit, prix et conditions immuables.
  Les attributions VIP génèrent aussi les revenus quotidiens de leur instantané,
  sans devenir des achats pour les missions ou commissions. Les VIP existants
  encore actifs sont activés par le réconciliateur avec rattrapage des journées
  complètes depuis leur attribution. Les anciennes attributions déjà expirées
  ou révoquées avant cette activation restent sans revenu. Les nouvelles sont
  activées dès leur création ; l'expiration et la révocation bornent les revenus.
- Revenus au montant quotidien explicite du produit, premier versement après
  24 heures complètes, pendant `duration_days`. La migration reprend uniquement
  les prix/durées/noms VIP de référence correspondants : VIP3 3 150, VIP4 6 450,
  VIP5 14 300, VIP6 33 750, VIP7 80 500, VIP8 180 000, VIP9 375 000 FCFA/jour,
  durée de 150 jours. Elle ne crée aucun produit ni aucun mouvement de solde.
  Les autres produits nécessitent une valeur définie par l'administrateur
  (zéro si absente). Les modifications ne changent jamais un achat antérieur.
- Pointage explicite : 200 FCFA une fois par date **UTC** ; à minuit UTC une
  nouvelle présence peut être enregistrée. Pas de pointage rétroactif.
- Tâches : 3 / 10 / 30 investisseurs directs distincts ayant un achat réel
  donnent respectivement 800 / 2 000 / 4 000 FCFA. Une inscription seule, un
  dépôt seul ou un VIP offert ne compte pas comme investisseur.
- Achat VIP4 / VIP5 / VIP6 / VIP7 : 300 / 650 / 1 500 / 3 500 FCFA une fois
  chacun, pas à chaque exemplaire acheté.
- Volume d'achats réel des trois niveaux d'équipe : 300 000 / 700 000 /
  1 500 000 / 4 000 000 FCFA, récompenses respectives 400 / 800 / 2 000 /
  5 000 FCFA **une fois par palier**, cumulables. Le propriétaire a expressément
  remplacé les « salaires quotidiens » des captures par un versement unique.
- Dépôt : 500 à 500 000 000 FCFA, instructions provenant d'un canal actif du pays
  du compte. Aucune donnée bancaire fictive préchargée.
- Retrait (règles du ZIP adoptées par le propriétaire) : produit acheté encore
  valide ou VIP administratif actif obligatoire, minimum 1 500 FCFA, frais de 20 %.
  Aucun plafond commercial de montant ni limite de nombre de demandes :
  le solde disponible couvre chaque réservation, même en concurrence.
  Frais = montant × 20 // 100 ; net = montant − frais. Horaires normaux :
  10 h–00 h (minuit), heure du Nigeria (Africa/Lagos, UTC+1), sauf dérogation administrative auditée.
  Les demandes déjà enregistrées conservent leur net et leurs frais initiaux.
  Le montant brut est réservé dès la demande. Pas de rendement additionnel.
  Le compteur « Retiré » n'inclut que les retraits effectivement confirmés,
  jamais une simple réservation en attente.
- SonaraPay reste **explicitement désactivé** même si ses secrets sont configurés.
  Aucun décaissement ou encaissement externe n'est lancé par ces nouveaux flux.

## États et idempotence

`POST /api/purchases` reçoit `{product_id,client_request_id,expected_price?}`.
La clé UUID est unique par compte : même clé et même contenu renvoient l'achat
initial ; un autre contenu donne 409. Vérification du solde, débit et achat
sont dans une transaction unique sous verrou `account:<id>`, commun aux autres
débits. Le catalogue est verrouillé en lecture pendant l'instantané.

`POST /api/manual-deposits` reçoit
`{client_request_id,channel_id,amount,payer_phone,receipt_reference}`.
Le serveur ne crédite rien : une demande `pending` conserve le canal et la
référence réelle du transfert. Une référence de preuve est unique ; elle est
insensible à la casse pour éviter la double validation par les deux parcours.

`POST /api/admin/manual-deposits/<id>` nécessite une session administrateur
indépendante et `{decision:"approve",funds_received:true}` après vérification
réelle du montant et de la référence. La validation réutilise le service de
comptabilisation commun : dépôt, crédit et premières commissions atomiques,
une seule fois. Un rejet exige une note et ne touche pas le solde.

`POST /api/withdrawals` reçoit `{client_request_id,wallet_id,amount}`.
Le portefeuille doit appartenir au compte et référencer un canal encore actif
du pays. Ses données sont conservées même après suppression du portefeuille.
Le débit réservé et la demande `pending` sont atomiques.

`POST /api/admin/withdrawals/<id>` :
- approbation : `decision:"approve",payout_sent:true,payout_reference:"..."`.
  Confirmer seulement **après** le virement manuel réel. La référence externe
  est facultative ; si fournie, elle reste unique. Aucun commentaire n'est
  requis pour approuver. Le net apparaît dans l'historique uniquement après confirmation ;
  cette confirmation reste possible si le compte a été bloqué depuis la demande
  ou après le virement. Elle enregistre un fait déjà survenu, elle n'autorise ni
  n'envoie un nouveau paiement. Les restrictions empêchent les nouvelles demandes ;
  la console affiche les restrictions actuelles et l'audit les conserve au règlement ;
- rejet : `decision:"reject",note:"..."`. Le brut est recrédité une seule fois,
  même si le compte a été bloqué entre-temps. Aucun frais n'est conservé ;
- répéter une même décision ne répète aucun mouvement. Inverser une décision
  finale est refusé. Toute décision administrative est auditée.

Les UUID des trois parcours sont conservés côté navigateur par compte et contenu
pour les reprises après panne réseau. Un clic, un USSD, une référence saisie ou
une capture ne prouve jamais que l'argent a été reçu.

`GET /api/admin/finance?page=1` donne achats et instantanés, dépôts et retraits
avec les comptes concernés. Chaque liste est paginée à 30 éléments.
Les historiques personnels conservent strictement leur isolation par compte.

## Reprise des revenus et des récompenses

Le serveur réconcilie chaque minute les comptes actifs, par lots bornés. Les
requêtes `/me`, `/owned-products` et `/tasks` réconcilient aussi le compte pour
ne pas dépendre d'un navigateur resté ouvert. Après un arrêt, les journées
complètes manquantes sont rattrapées et plafonnées à la durée de l'instantané.
Chaque achat et VIP générateur de revenus conserve le nombre de journées déjà créditées ; les références
du registre garantissent l'unicité même avec plusieurs workers.

Les récompenses du client et de ses trois ascendants sont vérifiées immédiatement
après un achat confirmé et reprises par le même réconciliateur si nécessaire.
Les comptes bloqués ne reçoivent pas de nouveaux crédits de récompense avant
leur déblocage. Aucun intérêt sur intérêt ni remboursement de capital automatique.

## Vérifications sans argent fictif dans les comptes réels

Les tests Python créent puis détruisent un schéma PostgreSQL jetable. Les fixtures
de soldes et reçus ne touchent jamais aux comptes réels. Les anciens tests de
l'adaptateur SonaraPay l'activent uniquement dans le processus de test avec un
transport simulé. Aucun test n'appelle un service de paiement.

Appliquer les migrations **en développement seulement** :
`cd artifacts/api-server && python3 -m backend.migrate_dev`.
Pas de DDL au démarrage ; la migration ne modifie aucun solde.
