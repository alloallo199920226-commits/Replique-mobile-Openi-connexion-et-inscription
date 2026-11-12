# Openi — backend et état fonctionnel

## Architecture

Le serveur de l'artifact API lance **Python 3.13 / Flask / Gunicorn** sur le port
alloué par Replit. Le petit lanceur Node conserve le workflow et le contrat de
publication existants ; Express n'exécute plus les routes applicatives.

PostgreSQL est la base propre à ce projet. Aucune base du projet d'origine n'a
été raccordée. Le frontend React/Vite et ses photographies sont conservés.

Modules : `accounts.py` (comptes/sessions/équipes/historique/portefeuilles),
`security.py` (hachage, sessions, limites), `accounting.py` (registre et validation
commune), `sonarapay.py` (transport et suivi durable), `admin.py` (console),
`db.py` (transactions), `app.py` (HTTP et sécurité).

## État des fonctions

| Fonction | État |
|---|---|
| Inscription, connexion, déconnexion, sessions | Actif |
| Six pays et normalisation des téléphones | Actif ; aucun SMS ni vérification du téléphone |
| Bonus de bienvenue 1 500 FCFA, une seule écriture | Actif |
| Solde/historique issus exclusivement du registre | Actif |
| Équipe sur 3 niveaux, téléphones masqués | Actif |
| Commissions 40/2/1 %, premier dépôt approuvé seulement | Actif, transactionnel, arrondi inférieur |
| Dépôts manuels | Demandes par canal actif du pays, validation administrateur et réception réelle des fonds requises |
| SonaraPay Direct | SDK Payin v1, clé serveur `SONARAPAY_SDK_KEY`, crédit après consultation vérifiée ; Niger et Wave Côte d’Ivoire exclusivement manuels |
| Console indépendante | Construite ; **inaccessible sans secret administratif valide** |
| Produits, canaux, annonces, cadeaux | Configuration administrative active ; trois produits VIP ajoutés à la demande du propriétaire, aucun achat fictif |
| VIP gratuit, instantané, expiration, révocation | Actif en administration, aucun achat/dépôt/revenu |
| Portefeuilles de retrait | Pays du compte et canaux actifs administrés, aucun opérateur fictif |
| Retraits | Réservation atomique, minimum 1 500 FCFA, frais 20 %, virement manuel confirmé ou remboursement sur rejet |
| Achats clients, revenus des produits | Achats multiples idempotents, solde suffisant, instantané immuable, crédits toutes les 24 h |
| Présence/missions récompensées | 200 FCFA/jour UTC ; missions réclamées explicitement une fois par palier |
| Échange client de cadeaux | Actif : code administrateur, expiration, quota global, une fois par compte, crédit atomique |
| Blog/récompenses, demandes de support | Non activés |
| Annonces publiées | Visibles côté client ; brouillons, annonces retirées et inactives exclus |
| Notifications personnelles lu/non lu | Non activées |
| Modification du mot de passe | Active, ancien mot de passe requis, autres sessions révoquées |
| Récupération du mot de passe | Non activée |
| Contenus du site et liens du service client | Administrables dans Contenus, dernier réglage actif publié |

Les produits actifs peuvent être achetés au prix de la console. Un revenu absent
vaut explicitement zéro ; aucun rendement n'est extrapolé.
Les cadeaux actifs et non expirés sont utilisables dans la limite du quota défini.
Une demande SonaraPay en attente n'est pas un crédit.
Le circuit de retrait est manuel : aucune API de paiement externe n'est appelée.
Voir [FINANCE.md](FINANCE.md) pour les règles confirmées, états, arrondis et reprise.

## Règles financières

FCFA/XOF entiers, dépôt de **3 000 à 500 000 000 FCFA**. Bonus d'inscription
**1 500 FCFA**. Commissions de **40 %, 2 %, 1 %** uniquement lors du premier
dépôt effectivement approuvé ; aucun calcul rétroactif et aucune commission sur
un bonus ou un crédit administratif.

Le solde est `SUM(op_ledger.amount)`. Il n'existe pas de colonne de solde
indépendante à synchroniser. Les références de dépôts sont uniques et protégées
contre une réutilisation avec un autre compte ou montant. Les validations,
le crédit et les commissions sont atomiques. Les ajustements administratifs ont
une clé d'opération UUID et ne peuvent pas débiter au-delà du solde.

Les montants de bienvenue/commissions sont des écritures de la plateforme,
pas la preuve que des fonds ont été reçus d'un prestataire. Seule une
vérification conforme de paiement déclenche un dépôt automatique.

## Configuration

Les dépendances sont déclarées à la racine dans `pyproject.toml` et verrouillées
dans `uv.lock`. La construction du serveur exécute `uv sync --frozen --no-dev`
dans l'environnement Python géré par Replit.

Secrets à saisir uniquement dans le gestionnaire sécurisé :

- `DATABASE_URL` : connexion PostgreSQL gérée par Replit (déjà disponible).
- `ADMIN_ACCESS_PASSWORD` : secret indépendant de **16 à 256 caractères**.
  Son changement invalide les sessions de console lors de l'utilisation de la
  nouvelle configuration. Aucun compte client n'est promu administrateur.
- `SONARAPAY_SDK_KEY` : clé **SDK Payin**, pas une clé Gopay. Ne jamais la mettre
  dans le navigateur ou dans un fichier versionné.

Variables non secrètes :

- `admin` : chemin de console, avec ou sans `/` initial, un segment de 3 à
  80 caractères (lettres, chiffres, tiret, underscore). Prioritaire sur
  l'ancien alias `ADMIN_PATH`. Par défaut : `/console`.

L'ancien `SESSION_SECRET` n'est pas utilisé pour signer les nouvelles sessions
opaques : seuls leurs SHA-256 sont en base.

Ne pas copier les valeurs des secrets dans cette documentation, les tests ou
les journaux. Redémarrer le workflow API après changement de configuration.

## SonaraPay Direct — SDK Payin v1

Le guide SDK fourni définit les champs `amount`, `currency`, `countryCode`,
`operatorId`, `customerPhone`, `description` et l'en-tête `Idempotency-Key`.
Le contrat est implémenté dans le serveur ; l'ancienne configuration
`SONARAPAY_CONTRACT` n'est plus utilisée.

Le flux automatique est activé pour le Bénin, le Togo, la Côte d’Ivoire
et le Cameroun, avec les opérateurs du catalogue documenté.
Le Burkina Faso utilise exclusivement le flux manuel ; le Niger et Wave
Côte d’Ivoire conservent leur parcours manuel d’origine.
Le Cameroun utilise XAF, les autres pays directs XOF.
Les demandes manuelles déjà enregistrées restent disponibles à la validation
administrative ; le changement de parcours ne crédite ni ne supprime ces demandes.

Une réponse `requiresOtp: true` ne crée pas de paiement. Le serveur renvoie
le code USSD au client, puis répète la même création avec la même clé
d'idempotence et le champ `otp`. Aucun endpoint OTP distinct n'est inventé.
Le code PIN n'est jamais demandé ; l'OTP n'est ni enregistré ni journalisé.

Le transport ne contacte que `https://sonarapay.app`, sans redirection, avec
`Api-Key` et un User-Agent honnête. Création :
`POST /api/public/v1/payments`. Vérification :
`GET /api/public/v1/payments/{reference}`.

Réponses de référence prises en charge : `{transaction: {...}}` ou
`{data: {transaction: {...}}}`. Le statut `transaction.status` doit être exactement `successful`,
la référence et le montant doivent correspondre, et la devise doit correspondre à celle de la demande.
Les champs optionnels pays/opérateur/téléphone/description sont également
comparés lorsqu'ils sont présents. Toute incohérence place la demande en
`review` sans crédit.

Les dix nouvelles demandes maximum par heure/utilisateur sont conservées en
base. Les vérifications sont espacées d'au moins cinq secondes ; le navigateur
consulte toutes les cinq secondes pendant trois minutes. Un thread serveur reprend toutes les minutes
les demandes non terminées ayant une référence, par lots de trente.
Des verrous expirants en base coordonnent les instances. Sur un déploiement qui
s'endort, cette reprise s'exécute à la prochaine instance active ; ce n'est pas
un ordonnanceur externe garanti disponible 24h/24.

Une initiation incertaine n'est pas automatiquement recommencée. La reprise
explicite conserve l'identifiant d'idempotence et est limitée à trois tentatives.
Une rotation de clé bloque la demande sous l'autre identité d'intégration.
Il n'existe aucun webhook supposé actif. OTP temporaire uniquement, jamais de
PIN Mobile Money, aucune conservation ni journalisation du code.

## API

Contrat canonique : `lib/api-spec/openapi.yaml`, également disponible en lecture
sur `GET /api/openapi`. Les clients React Query sont générés par :

```sh
pnpm --filter @workspace/api-spec run codegen
```

Toutes les API utilisent des réponses JSON, sauf le téléchargement du contrat
YAML. Les comptes et consoles emploient des cookies différents, `HttpOnly`,
`Secure`, chemin `/`, respectivement `SameSite=Lax` et `SameSite=Strict`.
Le client doit utiliser HTTPS, `credentials: include`, et pour toute requête
POST/PATCH/DELETE :

```text
Content-Type: application/json
X-Openi-Request: 1
```

Même une déconnexion/suppression sans paramètres doit envoyer `{}`.
L'Origin, s'il existe, doit correspondre à l'hôte. Aucun accès CORS intersite
n'est accordé. La configuration de proxy fait confiance à un seul saut Replit ;
elle doit être revue si l'application est déplacée derrière d'autres proxies.

Réponses d'erreur : `{error: "message français", code?: "code_controle"}`.
Codes : 400 validation/JSON, 401 session absente ou identifiants incorrects,
403 compte bloqué/origine ou périmètre interdit, 404 ressource absente ou non
possédée, 405 méthode, 409 conflit/référence/débit impossible, 413 corps >16K,
415 JSON requis, 429 limite de tentatives, 503 service/configuration indisponible.

### API client

- `GET /api/countries` : six `{code,name,length}`.
- `POST /api/auth/register` : `{country,phone,password,referral_code?}`.
  Le téléphone normalisé est unique. Confirmation du mot de passe côté UI.
  Compte, bonus et session (un jour) sont une seule transaction.
- `POST /api/auth/login` : `{country,phone,password,remember?}`.
  Un jour par défaut ; sept jours si `remember:true`.
- `POST /api/auth/logout`, `GET /api/me`.
- `GET /api/team` : effectifs/commissions par niveau et membres masqués.
- `GET /api/tasks` : progression des invitations directes et achats VIP, sans crédit automatique.
- `POST /api/tasks/{taskId}/claim` : réclamer une fois un palier atteint, sous verrou du compte. Invitations 3/10/30 : 1 000/3 000/10 000 FCFA ; achats VIP4–VIP9 : 500/1 000/2 500/5 000/10 000/20 000 FCFA.

Les missions identifient le niveau VIP dans le nom du **snapshot d'achat** (`VIP4`, `VIP5`, etc.).
Configurer ces noms dans l'administration lors de la création des produits ; aucun produit
n'est créé par les missions. Un filleul direct compte une seule fois après un achat VIP
effectif ; les dépôts seuls, les inscriptions, les petits-filleuls et les VIP offerts
administrativement ne comptent pas. Les anciens crédits de mission restent acquis et
un palier déjà payé ne peut pas être payé une seconde fois ; aucun complément rétroactif.
  Chaque membre inclut `deposit_amount`, somme de ses seuls dépôts confirmés,
  sans bonus ni ajustements administratifs.
- `GET /api/activity?page=1&kind=withdrawal` : `{items,total,page}` ; `kind`
  facultatif ; trente écritures/page. Dépôts en attente séparés de cet historique.
- `GET /api/products` : catalogue actif ; `POST /api/purchases` pour acheter.
- `GET /api/owned-products` : achats enregistrés et VIP générateurs de revenus du compte connecté (y compris terminés pour conserver leur historique) ;
  `{items,quantity,income}`. Nom, prix et durée restent ceux de l'instantané
  d'achat. Les revenus sont uniquement les écritures `product_income` liées
  à cet achat ou à ce VIP, jamais une projection. Les deux origines gardent des
  références distinctes côté serveur ; l'interface n'affiche pas l'origine administrative.
- `GET /api/transaction-history?kind=deposit|withdrawal&page=1` :
  `{items,total,page}`, trente opérations par page. Les recharges comprennent
  les demandes en attente/échouées et les dépôts approuvés sans double comptage.
  Une demande marquée réussie mais non créditée reste en traitement.
  Les retraits consultent les écritures existantes : aucun montant net ni
  succès de versement externe n'est déduit d'un simple débit. Ces routes
  n'initient aucune opération financière et ne renvoient que le compte connecté.
- `GET|POST /api/wallets`, `DELETE /api/wallets/{uuid}` :
  création `{phone,holder,channel_id}`, opérateur issu du canal actif du pays.
- `GET /api/payment-channels/me` : canaux actifs triés par ordre, filtrés sur le
  pays du compte, y compris le Bénin si un canal a été configuré.
- SDK direct `GET /api/sonarapay/operators` et `GET|POST /api/sonarapay/payments` : création
  `{client_request_id:UUID,amount:entier,operator,payer_phone}` ; opérateur filtré par pays,
  `mtn_bj|moov_bj|celtiis_bj`, téléphone `+22901` + huit chiffres.
- `GET /api/sonarapay/payments/{uuid}`,
  `POST /api/sonarapay/payments/{uuid}/retry` avec `{otp?}`.

### API administration

`GET|POST|DELETE /api/admin/session`. Connexion `{password}`.
Console à mot de passe partagé, **pas** un système de rôles nominatifs.

- `GET /api/admin/summary`, `/users?q=&page=`, `/users/{uuid}`.
- `PATCH /api/admin/users/{uuid}` :
  `{blocked?,banned?,withdrawals_blocked?}` (booléens). Blocage/bannissement
  révoquent les sessions clients existantes.
- `POST /api/admin/adjustments` :
  `{user_id,amount,direction:"credit"|"debit",operation_id:UUID}`.
- `POST /api/admin/deposits` :
  `{phone:international,amount,reference,funds_received:true}`.
  Togo/Côte d'Ivoire seulement. Ne pas utiliser avec une fausse réception de fonds.
- `GET|POST /api/admin/resources/{kind}`,
  `PATCH|DELETE /api/admin/resources/{kind}/{uuid}` :
  `{data:{...},active:bool}` ; kind =
  `products|channels|announcements|gifts`.
  Suppression définitive limitée aux produits sans achat ni attribution liée,
  même révoquée. Sinon désactivation.
- `POST /api/admin/vip` : `{user_id,product_id,operation_id:UUID}`.
  Durée définie par le produit, instantané immuable.
  `DELETE /api/admin/vip/{uuid}` : révocation.
- `GET /api/admin/audit?page=1` : trente événements/page.

Champs `data` des ressources :

- Produit : `name`, `price` entier positif, `duration_days` (1–3650).
- Canal : `country` indicatif autorisé hors Bénin, `operator`, `beneficiary`,
  `merchant_account`, `logo` HTTPS facultatif, `ussd_template` (variables
  `{amount}` et `{account}`), `order` entier 0–10000.
- Annonce : `title`, `body`, `state` = `draft|published|withdrawn`.
- Cadeau : `code` unique, `amount` positif, `expires_at` ISO avec fuseau,
  `limit` entier positif. Aucun échange client actuellement.

## Sécurité et limites

PBKDF2-HMAC-SHA256, 310 000 itérations, sel aléatoire propre à chaque compte.
Mot de passe 8–256 caractères / 1024 octets maximum.
Jetons opaques aléatoires, seule leur empreinte SHA-256 est en base.
Sessions clients vérifiées à chaque requête privée ; session admin dix heures
liée à l'empreinte du secret administratif courant.

Huit échecs clients dans quinze minutes, limites séparées par IP hachée et
téléphone haché, partagées entre instances via PostgreSQL. Les réservations
en cours comptent ; une réussite supprime sa propre réservation.
Console : cinq échecs par IP dans quinze minutes ; tentatives persistantes.
Inscription : huit requêtes par IP dans quinze minutes, y compris les succès.
Les messages de connexion ne distinguent pas un numéro inexistant d'un mauvais
mot de passe. Les téléphones ne sont pas prétendus vérifiés.

Aucun mécanisme de récupération non sécurisé, aucune promotion client vers
admin, aucune clé de secours. SQL paramétré, contraintes et verrous financiers.
Les journaux HTTP ne contiennent que méthode/chemin/statut ; aucun corps,
en-tête d'authentification, cookie, mot de passe, OTP ou réponse brute du
prestataire n'est journalisé.

## Migrations et exécution

Migration versionnée : `migrations/001_initial.sql` ; historique
`op_schema_migrations`. **Développement seulement** :

```sh
cd artifacts/api-server
python3 -m backend.migrate_dev
```

Ce script ne doit jamais être attaché à la construction ou au démarrage de
production. La publication Replit applique la différence du schéma de
développement vers sa base de production gérée, avec les confirmations du
Publish UI. Il n'existe pas de script maison de migration de production.

Le schéma applicatif est géré par les migrations SQL Python, pas par le schéma
Drizzle vide du template. **Ne pas lancer `db push` sur ce projet.**

Lancer/redémarrer le workflow géré `artifacts/api-server: API Server` et le
workflow web existant. Aucune seconde API ni aucun workflow en doublon.

## Vérification

```sh
cd artifacts/api-server
OPENI_DISABLE_RECONCILER=1 python3 -m unittest backend.tests.test_platform -v
```

Les tests créent un schéma PostgreSQL `test_openi_<UUID>` isolé, y appliquent la
migration, puis détruisent uniquement ce schéma. Ils n'effacent ni comptes ni
soldes applicatifs existants. Le transport HTTP SonaraPay est remplacé par un
faux transport pour tous les tests de paiement : **aucun encaissement réel**.

Couverture : six pays, doublons/erreurs, sessions et cookies/expiration/logout,
limites de tentatives, blocage/bannissement, isolation des portefeuilles et
demandes, bonus unique, comptabilité, trois niveaux de commissions,
idempotence concurrente, conflits de référence, crédits admin sans commission,
débit au-delà du solde refusé, portée manuelle, VIP sans argent et instantané,
canaux pays, paiement en attente/réussi/OTP, montant/devise/référence incohérents,
délais réseau, reprise avec même clé d'idempotence, rotation de clé, HTML de
passerelle distinct d'une erreur JSON d'authentification, panne entre le crédit
et l'enregistrement du suivi avec annulation atomique.

## Différences et blocages par rapport au backend d'origine

1. Aucune source du backend original n'a été fournie : les contrats décrits
   dans le document sont implémentés, pas une copie binaire ni une garantie de
   compatibilité avec des réponses originales non documentées.
2. L'API SonaraPay est limitée aux encaissements. Aucun retrait automatique n'est proposé ; Niger et Wave Côte d’Ivoire restent manuels.
   Aucun paiement réel confirmé dans ce projet pendant le développement.
3. Console à activer par secret ; aucun mot de passe par défaut.
4. Pas de canaux/annonces/cadeaux arbitrairement préchargés. Le catalogue de
   développement contient les produits demandés VIP3, VIP4 et VIP5 : prix
   respectifs de 15 000, 30 000 et 65 000 FCFA, durée de 150 jours issue de la
   référence. Ils restent modifiables dans la console ; achats et revenus sont
   maintenant actifs selon FINANCE.md. Cet ajout de données en développement
   ne remplit pas automatiquement un catalogue de production distinct.
5. Modification du mot de passe active ; aucune récupération de mot de passe.
6. Les pages clientes ne montrent plus de textes pédagogiques de démonstration.
   Aucune fonction non raccordée ne doit néanmoins simuler une écriture ou un succès.

## Contenus et opérations client

- `POST /api/auth/password` : `{old_password,new_password}`. Vérification de l'ancien
  secret, renouvellement du sel et du hash, révocation atomique de toutes les
  anciennes sessions et nouvelle session pour le navigateur courant.
- `POST /api/gifts/redeem` : `{code}`. Cadeau actif et non expiré, quota global
  verrouillé, référence financière unique par cadeau et compte, aucune commission.
- `GET /api/announcements` : annonces actives et publiées seulement, session client requise.
- Ressource administrative `settings` : liens HTTPS `support_url`,
  `whatsapp_url`, `telegram_group_url`, `telegram_channel_url`, `app_url`, `service_image_url` ;
  textes bruts `about_text`, `rules_text`, `support_hours`. Le dernier réglage
  actif alimente le champ `site` de `/api/config`, sans rendu HTML arbitraire.
