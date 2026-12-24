# Smart Flour Mill Ordering & Delivery Management System (Alem Smart Flour Mill)

A full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) + **Socket.IO** + **Google Maps** + **Ethiopian Payment Gateway (Chapa / Telebirr)** application tailored for an Ethiopian flour mill business.

---

## Key Features

- **3 Role-Based Portals**:
  - **Customer**: Bilingual (English / Amharic) storefront, Product-First dynamic Custom Mill Builder (`Shiro ሽሮ`, `Beso በሶ`, `Kolo ቆሎ`, `Berbere በርበሬ`, plus admin-configured products), multi-ingredient KG mixing with live stock validation, Google Maps pin & road distance (KM) calculation, payment-first checkout, official receipts, and 10-stage real-time Socket.IO order tracking.
  - **Admin**: 11 live KPI metrics, Recharts revenue & grain/product analytics, dynamic Product & Product–Ingredient compatibility management, Grain inventory (KG) with atomic reservation/deduction & low-stock alerts, Grinding & Delivery rate configuration, Order & Delivery assignment with Google Maps route inspection, User & Fleet management, Payment receipts & refunds.
  - **Delivery Personnel**: Mobile-first assigned delivery queue, customer click-to-call, Google Maps turn-by-turn directions link, live delivery status progression (`Out for Delivery` → `Delivered`), and completed delivery history.
- **Payment-First & Inventory Consistency**:
  - Checkout atomically reserves stock (`availableKg = stockKg - reservedKg`).
  - Orders remain `Awaiting Payment` until backend webhook or server-to-server gateway verification succeeds (`Payment Successful` → `Order Confirmed`).
  - Expired or failed payments automatically release reserved stock via [reservationSweeper.js](backend/services/reservationSweeper.js).

---

## Project Structure

- `/backend` — Express REST API, Socket.IO server, 12 Mongoose schemas, services, controllers, routes, middleware, seed script, and automated tests.
- `/frontend` — React + Vite + Tailwind CSS + Recharts + Socket.IO client + Google Maps integration.

---

## Prerequisites

- **Node.js** `>= 20.x` (tested on `v24.16.0`)
- **MongoDB** `>= 6.0` (local `mongod` or MongoDB Atlas URI; replica set recommended for multi-document ACID transactions, with automatic atomic conditional fallback on standalone instances)

---

## Installation & Setup

### 1. Backend Setup
```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` with your credentials:
- `MONGO_URI` — MongoDB connection string (e.g. `mongodb://127.0.0.1:27017/smart_flour_mill`)
- `JWT_SECRET` — Strong random string (32+ chars)
- `GOOGLE_MAPS_API_KEY` — Google Maps Directions & Geocoding server API key *(if omitted, road distance uses a clearly flagged urban road-factor estimate)*
- `CHAPA_SECRET_KEY` & `CHAPA_WEBHOOK_SECRET` — Chapa API credentials *(in `development` mode without live keys, checkout offers an explicit server-verified sandbox flow)*
- `TELEBIRR_APP_ID`, `TELEBIRR_APP_KEY`, `TELEBIRR_PUBLIC_KEY`, `TELEBIRR_SHORT_CODE` — Optional Telebirr H5 credentials

Seed initial Ethiopian products, grains, mappings, grinding tiers, and demo accounts:
```powershell
npm run seed
```

Start the backend server:
```powershell
npm run dev
```

### 2. Frontend Setup
```powershell
cd frontend
npm install
Copy-Item .env.example .env
```

Edit `frontend/.env`:
- `VITE_API_URL=http://localhost:5000/api/v1`
- `VITE_SOCKET_URL=http://localhost:5000`
- `VITE_GOOGLE_MAPS_API_KEY` — Browser Google Maps JavaScript + Places + Geometry key

Start the frontend dev server:
```powershell
npm run dev
```

Open `http://localhost:5173`.

---

## Seeded Demo Accounts (after `npm run seed`)
- **Admin**: `admin@alemmill.et` / `Admin@1234`
- **Delivery Personnel**: `driver@alemmill.et` / `Driver@1234`
- **Customer**: `customer@alemmill.et` / `Customer@1234`

---

## Verification Commands

Backend tests:
```powershell
cd backend
npm run test:models
npm run test:phase2
npm run test:backend
```

Frontend production build check:
```powershell
cd frontend
npm run build
```
