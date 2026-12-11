# Hawa Djeman Prestige — Plateforme de Gestion & Réservation

Application web évolutive (Angular + NestJS + MongoDB) pour le complexe événementiel **Hawa Djeman Prestige** (Kalaban Adékéné, Bamako – Mali).

## Architecture & Documentation
- Document d'architecture global : [ARCHITECTURE_HAWA_DJEMAN_PRESTIGE.pdf](docs/ARCHITECTURE_HAWA_DJEMAN_PRESTIGE.pdf)
- Pour régénérer le PDF après une mise à jour de `docs/ARCHITECTURE.html` :
  ```bash
  ./scripts/build-docs.sh
  ```

## Démarrage local

### 1. Base de données (MongoDB Replica Set)
```bash
docker compose up -d
```
*(Ou utilisez votre instance MongoDB locale sur `mongodb://localhost:27017/hawadjeman`.)*

### 2. Backend NestJS (`apps/api`)
```bash
cd apps/api
cp .env.example .env
npm install
npm run start:dev
```
L'API démarre sur `http://localhost:3001/api/v1`.

### 3. Frontend Angular (`apps/web`)
```bash
cd apps/web
npm install
npm start
```
L'application web démarre sur `http://localhost:4200`.
