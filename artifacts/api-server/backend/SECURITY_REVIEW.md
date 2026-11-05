# Revue historique des crédits et des secrets

> Le rapport courant du 5 novembre 2026 est disponible dans
> [reports/security-audit-2026-11-05.html](../../../reports/security-audit-2026-11-05.html),
> avec les corrections, tests, scans finaux et écarts encore présents en production.
> Les observations ci-dessous sont historiques : notamment, les anciennes limites
> de dépendances ne décrivent plus le lockfile actuel.

## Vérifications effectuées

- Les routes administratives natives et importées exigent une session administrateur distincte. Une session utilisateur ne peut pas servir de session administrateur.
- Le client ne choisit ni le solde ni le rôle à l'inscription.
- Une référence manuelle soumise par un utilisateur reste en attente, sans crédit. La réception réelle des fonds doit être confirmée par un administrateur.
- Une confirmation automatique fournie par le navigateur ne fait pas foi. Le serveur consulte le prestataire avec sa clé privée et vérifie la transaction avant le crédit.
- Les paiements sont rattachés au compte connecté. Une tentative d'accès au paiement d'un autre compte est refusée avant tout appel au prestataire.
- Les états en attente, inconnus, échoués ou incompatibles ne créditent pas le compte. Les contrôles de non-double-crédit sont couverts par les tests comptables existants.
- Les erreurs ne renvoient pas les exceptions internes, les en-têtes d'authentification ou les réponses brutes du prestataire.
- Le bundle public a été contrôlé pour les identifiants des secrets serveur et les blocs de clés privées, sans lire les valeurs des secrets de l'environnement.

## Renforcements

- Liste explicite des champs de configuration autorisés dans la réponse publique.
- Politique restrictive sur les réponses API, absence de cache et en-têtes de sécurité.
- Blocage des fichiers backend, archives téléversées, fichiers de clés et répertoires internes dans les deux serveurs d'aperçu.
- Exclusion des fichiers `.env` et des clés privées du suivi et des publications futures.
- Mises à jour des dépendances signalées, notamment le magasin de certificats TLS, le serveur de développement et les dépendances d'outillage.

## Limites de l'analyse

Les tests utilisent des comptes et un schéma de base jetables, avec les appels de paiement simulés. Aucun encaissement réel n'a été lancé et aucune donnée de production n'a été modifiée.

Les alertes critiques de dépendances ont été corrigées. Deux alertes d'outillage restent identifiées : `braces` utilisé par le sandbox (épuisement de pile par motif imbriqué ; aucune version corrigée disponible lors de cette revue), et `postcss-selector-parser` utilisé à la compilation par la typographie Tailwind (complexité de traitement de sélecteurs). Ces bibliothèques ne prennent pas en charge les crédits du backend Python ; cette distinction ne constitue pas une garantie d'absence de vulnérabilité.

L'alerte statique sur `Object.assign` dans le pont d'administration a été examinée : elle fusionne les options d'un appel fetch local avec un en-tête CSRF, pas une charge JSON reçue du client au serveur. Elle ne fournit aucun privilège de crédit et les routes cibles vérifient leur propre authentification.

Une revue ne garantit jamais une sécurité absolue. Ces modifications doivent être republiées pour protéger la version en ligne. Si une clé réelle a été diffusée antérieurement hors de l'application, elle doit être remplacée auprès du prestataire.
