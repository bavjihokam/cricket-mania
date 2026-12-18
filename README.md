# 🏏 Cricket Mania — Production Fantasy Cricket Platform

Cricket Mania is a full-stack, mobile-first Fantasy Cricket platform built exclusively with **JavaScript** (zero TypeScript), **Next.js App Router**, **Tailwind CSS**, **MongoDB Native Driver (`MongoClient`)**, **Firebase Authentication + Firebase Admin SDK**, **Socket.IO**, **Zustand**, **Zod**, and **Recharts**.

> **Wallet Policy:** Contests are played with a server-audited **INR (₹) wallet**. Deposits are manual UPI QR + UTR submission approved by an admin (no automated payment gateway or gambling integration). Withdrawals require KYC review, and prize/winning records carry TDS reporting. Bonus/DreamCoins are non-redeemable promotional balances.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, `--webpack`, JavaScript `.js`/`.jsx` ONLY)
- **Database:** MongoDB with official `mongodb` Node.js driver (single reused `MongoClient` in `lib/mongodb.js`, 24 collections with JSON Schema validation and unique indexes)
- **Authentication:** Firebase Auth (Email/Password, Google Sign-In, Password Reset) + Firebase Admin SDK server token verification (`app/api/auth/firebase-session/route.js`), plus automatic secure local `bcryptjs` + HMAC-SHA256 HTTP-only cookie fallback when Firebase env vars are not yet configured
- **Real-Time:** Custom Node HTTP server (`server.js`) hosting Next.js + Socket.IO (`server/socket.js`) for live scoreboards, leaderboard rank changes, and user notifications
- **State & Validation:** Zustand (`stores/`) + Zod (`lib/validations/schemas.js`)
- **Admin Analytics:** Recharts (`recharts`)

---

## Quick Start

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and configure:

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/cricket_mania?retryWrites=true&w=majority
MONGODB_DB=cricket_mania

# Firebase Client (optional during local dev; enables Google + Firebase Auth when set)
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

# Firebase Admin SDK (server only)
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

SESSION_SECRET=<64-char-random-hex>

# Sports Data API (server only; e.g. CricAPI / CricketData)
SPORTS_API_BASE_URL=
SPORTS_API_KEY=

NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3. Initialize All 24 Collections, Indexes & Seed Data
```bash
pnpm db:setup
pnpm db:seed
```

Seeded local accounts (when running in local dev fallback mode):
- **Super Admin:** `admin@cricketmania.app` / `Admin@12345`
- **Sample Player:** `player@cricketmania.app` / `Player@12345`

### 4. Run Locally (Next.js + Socket.IO)
```bash
pnpm dev
```

### 5. Run Verification Test Suite & Production Build
```bash
pnpm test:verify
pnpm build
pnpm start
```

---

## Sports Data Provider Integration (`lib/sports/`)

- `lib/sports/provider.js` — Configurable server-side adapter logging all calls & errors to `sportsApiLogs`
- `lib/sports/matches.js` — Syncs official fixtures when `SPORTS_API_BASE_URL` and `SPORTS_API_KEY` are configured
- `lib/sports/players.js` & `lib/sports/scorecard.js` — Squad and official scorecard sync adapters
- `lib/sports/normalizer.js` — Normalizes external payloads into Cricket Mania canonical documents
- **Transparency Guarantee:** Cricket Mania never fabricates live sports data. When no API key is configured, sample fixtures are clearly badged as `Sample / Demo Match`.

---

## Production Deployment Architecture

1. **MongoDB Atlas:** Use a replica set cluster (M0 free tier or higher) so atomic multi-document transactions operate natively on virtual coin entries and prize settlement.
2. **Firebase Authentication:** Enable Email/Password and Google providers in Firebase Console, add your production domain to Authorized Domains, and generate a Service Account private key for `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`.
3. **Socket.IO Hosting:** Because Socket.IO requires persistent WebSocket connections, deploy the custom `server.js` runtime on a Node-friendly host (e.g., Render, Railway, Fly.io, or VPS behind Nginx/Caddy with WebSocket upgrade headers), or pair a Next.js Vercel frontend with a dedicated Socket.IO service pointed via `NEXT_PUBLIC_APP_URL`.
