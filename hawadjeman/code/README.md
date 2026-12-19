# Hawa Djeman Prestige — Plateforme de réservation

Réservation en ligne et au guichet pour le complexe événementiel **Hawa Djeman Prestige** (Kalaban Adékéné, Bamako).

- **apps/api** : NestJS 10 + Prisma + PostgreSQL 17
- **apps/web** : Angular 16 (composants autonomes)
- Spécification : `../documents/cahier-des-charges.md` · Modèle : `../documents/diagramme-de-classes.html`

## Démarrage local

```bash
docker compose up -d                 # PostgreSQL (données conservées dans le volume postgres_data)
```

```bash
cd apps/api
cp .env.example .env                 # puis remplacez TOUS les mots de passe et secrets
npm install
npm run db:deploy                    # crée les tables et la protection anti-double réservation
npm run db:seed                      # espaces, types, prix de départ, comptes admin et caisse1
npm run start:dev                    # http://localhost:4100/api/v1
```

```bash
cd apps/web
npm install
npm start                            # http://localhost:4300
```

Les comptes créés par `db:seed` utilisent les mots de passe `SEED_ADMIN_PASSWORD` et `SEED_CAISSIERE_PASSWORD` du fichier `.env`.
Changez-les depuis **Gestion › Utilisateurs** après la première connexion.

## Pages

| Adresse | Pour qui | Rôle |
|---|---|---|
| `/` | public | Vitrine (textes et photos configurables) |
| `/reserver` | public | Réservation avec prix et disponibilité en direct, paiement intégral |
| `/reservation/:id` | client | Suivi, paiement mobile money, facture |
| `/mes-reservations` | client | Connexion par code SMS, historique et factures |
| `/gestion/guichet` | caissière | Réservation au guichet (acompte 50 % min.), alerte client |
| `/gestion/caisse` | caissière | Ouverture / clôture de caisse, écart |
| `/gestion/planning`, `/reservations`, `/a-percevoir` | caissière | Planning, recherche, soldes et cautions |
| `/gestion/admin/*` | admin | Tableau de bord, prix, photos, règles, fermetures, CGU, caisses, journal, utilisateurs |

## Photos

Envoyées depuis **Gestion › Photos & vitrine** (bannière d'accueil, espaces, types d'événements, galerie).
Chaque photo est pivotée selon l'appareil, nettoyée de ses métadonnées (GPS…) et convertie en WebP en 3 tailles (480, 1280, 2048 px) ;
le navigateur choisit la bonne taille (`srcset`). PostgreSQL ne garde que les noms de fichiers et les descriptions.

| `STORAGE_DRIVER` | Où sont les fichiers | Quand |
|---|---|---|
| `local` (défaut) | dossier `STORAGE_LOCAL_DIR` (`./uploads`), servi par l'API sous `/media` | développement, petit serveur unique (à sauvegarder avec la base) |
| `s3` | stockage objet compatible S3 : Cloudflare R2, Scaleway, AWS, MinIO | production (variables `S3_*`, `STORAGE_PUBLIC_URL` = URL publique du bucket ou du CDN) |

Changer de stockage ne demande aucune modification de code ; recopiez simplement le dossier `uploads/` dans le bucket.

## Paiements et SMS

- `PAYMENT_PROVIDER=simulator` : aucun opérateur réel. La page de suivi propose « Paiement accepté / refusé » pour tester.
  Les vrais connecteurs Orange Money, Moov Money et Wave s'ajoutent en implémentant `FournisseurPaiement`
  (`apps/api/src/modules/paiements/fournisseurs.ts`). Les notifications opérateur sont vérifiées par signature HMAC (`PAYMENT_WEBHOOK_SECRET`).
- `NOTIFICATION_DRIVER=log` : les SMS (confirmation, rappels, codes de connexion) sont écrits dans la console de l'API.

## Tâches automatiques (chaque minute)

Libération des créneaux non payés, expiration des paiements, annulation des soldes impayés à l'heure de l'événement,
passage en « Terminée », fermeture des caisses oubliées (20 h), envoi des SMS planifiés. `TACHES_DESACTIVEES=true` pour les couper.

## Tests

```bash
cd apps/api
npm test             # calcul des prix
npm run test:e2e     # critères d'acceptation CA-01 à CA-12, sur une base hawadjeman_test recréée à chaque fois
```

## Sauvegarde

```bash
docker exec hawadjeman-postgres pg_dump -U hawadjeman hawadjeman > sauvegarde-$(date +%F).sql
```

En stockage local, sauvegardez aussi `apps/api/uploads/`. Ne lancez jamais `docker compose down -v` : il efface la base.
