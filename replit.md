# Openi

Portail mobile francophone de comptes, registre financier et équipes, avec console d'administration indépendante.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `cd artifacts/api-server && python3 -m backend.migrate_dev` — appliquer les migrations versionnées, développement uniquement
- `cd artifacts/api-server && OPENI_DISABLE_RECONCILER=1 python3 -m unittest backend.tests.test_platform -v` — tests dans un schéma jetable isolé, sans paiements externes
- `node --test artifacts/openi-auth-preview/tests/idempotency.test.cjs` — reprise des demandes financières côté navigateur, sans navigateur ni paiement externe
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API : Python 3.13, Flask, Gunicorn ; le lanceur Node conserve l'artifact et le port existants
- DB : PostgreSQL, psycopg, migrations SQL Python versionnées
- Contrats : OpenAPI, clients et types Zod générés
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/api-server/backend/` : comptes, sécurité, comptabilité, SonaraPay, administration
- `artifacts/api-server/backend/migrations/` : schéma applicatif, développement uniquement
- `artifacts/api-server/backend/README.md` : configuration, contrats, sécurité, limites et fonctions non activées
- `artifacts/openi-auth-preview/src/` : frontend conservé et raccordé ; console dans `src/admin/`
- `lib/api-spec/openapi.yaml` : contrat API canonique

## Architecture decisions

- Conserver l'identité visuelle et la navigation existantes, conformément au cahier des charges fourni.
- Ne pas connecter la base du projet d'origine. Ne pas modifier les soldes dans une migration.
- Ne jamais lancer d'encaissement réel pendant les tests sans autorisation explicite.

## Product

Comptes réels et sessions sécurisées, bonus de bienvenue, historique du registre,
équipe sur trois niveaux, portefeuilles TOGOCEL, administration indépendante.
Achats VIP, revenus par instantané, présence, tâches et opérations manuelles :
voir `artifacts/api-server/backend/FINANCE.md` pour les règles approuvées.
SonaraPay reste explicitement désactivé, même avec clé et contrat configurés.
La console exige un secret administrateur dédié sans valeur par défaut.

## User preferences

Toujours vouvoyer l'utilisateur. Les captures sont des références, jamais des
arrière-plans contenant l'interface ; conserver de vrais éléments responsives.

## Gotchas

- **Ne pas exécuter `db push`** : le schéma Drizzle du template n'est pas la source du schéma applicatif Python.
- Aucune DDL au démarrage/build de production. Publish gère la différence des schémas de la base Replit.
- Les fonctions exclues restent indisponibles, jamais de simulation de succès présentée comme réelle.
- Aucune donnée financière fictive ne doit alimenter un compte réel.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
