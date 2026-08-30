# Food & Diet — API (back-end)

API REST de l'application **Food & Diet**, une application mobile de suivi alimentaire
et de génération de menus avec analyse nutritionnelle assistée par IA.

Ce dépôt contient la partie back-end (API métier + accès aux données). Le client mobile
se trouve dans le dépôt [`front-food-and-diet`](../front-food-and-diet).

---

## 1. Stack technique

| Domaine | Technologie |
| --- | --- |
| Langage | TypeScript |
| Framework | [NestJS](https://nestjs.com/) |
| ORM | [Prisma](https://www.prisma.io/) |
| Base de données | PostgreSQL 16 |
| Authentification | JWT (`@nestjs/jwt`) |
| Hashing mots de passe | argon2 |
| Validation | `class-validator` + `class-transformer` |
| Internationalisation | `nestjs-i18n` (fr / en) |
| Emails | [Resend](https://resend.com/) |
| Stockage images | [Cloudinary](https://cloudinary.com/) |
| Analyse IA | [OpenRouter](https://openrouter.ai/) |
| Tests | Jest (unitaires) + Supertest (e2e) |
| Conteneurisation | Docker + Docker Compose |

---

## 2. Architecture

Architecture **multicouche** organisée par modules métier (convention NestJS).
Chaque module isole les trois couches :

```
src/
├── modules/
│   ├── users/          # Authentification, profil, régimes & allergies
│   ├── menus/          # Génération de menus
│   ├── diaryFood/      # Journal alimentaire
│   └── mealAnalysis/   # Analyse nutritionnelle des repas (IA)
│       ├── *.controller.ts   # Couche présentation (HTTP)
│       ├── *.service.ts      # Couche métier (logique applicative)
│       └── dto/              # Objets de transfert + validation
├── guards/             # jwt.guard.ts — protection des routes
├── middlewares/        # logger.middleware.ts
├── prisma/             # Service d'accès à la base (couche données)
├── i18n/               # Traductions fr / en
├── app.module.ts       # Configuration racine (ConfigModule, JWT…)
└── main.ts             # Bootstrap, pipe de validation globale

prisma/
├── schema.prisma       # Modèles de données
└── migrations/         # Historique des migrations
```

---

## 3. Prérequis

- [Node.js](https://nodejs.org/) 22+
- [pnpm](https://pnpm.io/) 10+
- [PostgreSQL](https://www.postgresql.org/) 16 (ou Docker)
- Comptes / clés API : Resend, Cloudinary, OpenRouter

---

## 4. Installation

```bash
# 1. Installer les dépendances
pnpm install

# 2. Créer le fichier d'environnement
cp .env.example .env
# puis renseigner les valeurs (voir section Variables d'environnement)

# 3. Générer le client Prisma
pnpm prisma generate

# 4. Appliquer les migrations sur la base
pnpm prisma migrate deploy
```

---

## 5. Variables d'environnement

Voir [`.env.example`](.env.example) pour le modèle complet.

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | URL de connexion PostgreSQL |
| `JWT_SECRET` | Secret de signature des tokens JWT |
| `PORT` | Port d'écoute de l'API (défaut : 3000) |
| `NODE_ENV` | `development` / `production` |
| `RESEND_API_KEY` | Clé API Resend (emails de réinitialisation) |
| `CLOUDINARY_CLOUD_NAME` | Nom du cloud Cloudinary |
| `CLOUDINARY_API_KEY` | Clé API Cloudinary |
| `CLOUDINARY_API_SECRET_KEY` | Secret API Cloudinary |
| `OPEN_ROUTER_API_KEY` | Clé API OpenRouter (analyse IA) |

---

## 6. Lancer le projet

```bash
# Développement (rechargement à chaud)
pnpm start:dev

# Production
pnpm build
pnpm start:prod
```

L'API est disponible sur `http://localhost:3000`.

### Avec Docker

```bash
# Environnement de développement (base seule)
docker compose -f docker-compose.dev.yml up

# Stack complète (API + base)
docker compose up --build
```

---

## 7. Tests

```bash
pnpm test           # Tests unitaires
pnpm test:watch     # Mode watch
pnpm test:cov       # Couverture
pnpm test:e2e       # Tests end-to-end (Supertest + PostgreSQL)
```

La stratégie de tests est documentée dans
[`front-food-and-diet/docs/strategie-de-tests.md`](../front-food-and-diet/docs/strategie-de-tests.md).

---

## 8. API — principaux endpoints

Toutes les routes protégées attendent un header `Authorization: Bearer <token>`.

### Users — `/users`
| Méthode | Route | Description |
| --- | --- | --- |
| POST | `/users/signup` | Inscription |
| POST | `/users/login` | Connexion (retourne un JWT) |
| POST | `/users/forgot-password` | Demande de réinitialisation |
| POST | `/users/reset-password` | Réinitialisation du mot de passe |
| PUT | `/users/:id` | Mise à jour du profil |
| GET | `/users/:id/diet-allergies` | Régimes & allergies |
| PUT | `/users/:id/diet-allergies` | Mise à jour régimes & allergies |
| DELETE | `/users/:id` | Suppression du compte |

### Menus — `/menus`
| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/menus/generate` | Génération d'un menu |

### Journal alimentaire — `/diary-food`
| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/diary-food` | Liste des entrées |
| POST | `/diary-food` | Ajout d'un repas |
| PATCH | `/diary-food/:id` | Modification d'un repas |
| DELETE | `/diary-food/:id` | Suppression d'un repas |

### Analyse de repas — `/meal-analysis`
| Méthode | Route | Description |
| --- | --- | --- |
| POST | `/meal-analysis/:diaryFoodId` | Lancer l'analyse IA d'un repas |
| GET | `/meal-analysis/:diaryFoodId` | Récupérer l'analyse d'un repas |

> Une collection **Postman** documente l'ensemble des requêtes (voir dossier `docs/`).

---

## 9. Sécurité

Mesures conformes aux recommandations ANSSI mises en place dans l'API :

- Mots de passe hachés avec **argon2**
- Authentification par **JWT** (`jwt.guard.ts`)
- Validation stricte des entrées via **DTO + `class-validator`** (pipe global
  `whitelist` / `forbidNonWhitelisted`)
- Tokens de réinitialisation de mot de passe à usage unique et expirants
- **En-têtes de sécurité HTTP** via [Helmet](https://helmetjs.github.io/)
  (anti-clickjacking, anti-sniffing, masquage de `X-Powered-By`…)
- **CORS** restreint : origines autorisées configurables via `CORS_ORIGIN`,
  méthodes et en-têtes (`Authorization`, `Content-Type`) explicitement déclarés
- **Rate limiting** (`@nestjs/throttler`) :
  - 100 requêtes / minute par IP (global)
  - 5 requêtes / minute sur les routes sensibles `login`, `forgot-password`,
    `reset-password` (protection contre le brute-force et le spam d'emails)
- Secrets isolés via variables d'environnement

---

## 10. Base de données

- SGBD : **PostgreSQL** (relationnel)
- ORM : **Prisma**
- Modèles : `User`, `PasswordResetToken`, `Dish`, `DiaryFood`, `IaAnalyse`,
  `MealAnalysisMetric`
- Migrations versionnées dans `prisma/migrations/`

```bash
pnpm prisma studio   # Explorer la base via l'interface Prisma
```

---

## 11. CI/CD

Pipeline GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) :
lint & build, tests unitaires, tests e2e (avec service PostgreSQL) à chaque push et
pull request sur `main`.

---

## 12. Déploiement — Northflank

Hébergeur : [Northflank](https://northflank.com) — build depuis le `Dockerfile`, addon PostgreSQL 16, redéploiement automatique à chaque push sur `main`.

```
GitHub (push main)
  └─► Northflank build (Dockerfile)
        └─► Release command : pnpm prisma migrate deploy
              └─► Démarrage : pnpm start:prod
```

Variables d'environnement à configurer : voir [`.env.example`](.env.example).  
Health check : `GET /health` → `{ "status": "ok" }`.
