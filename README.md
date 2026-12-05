# MeroTable — Multi-Tenant SaaS QR Restaurant Ordering & Table Management

Built with the **MERN stack** (MongoDB, Express.js, React + Vite + Tailwind CSS, Node.js) and **Socket.io** for real-time synchronization across Customers, Kitchen Display, Floor Staff, Restaurant Admin, and Super Admin.

## Project Structure

```
MeroTable/
├── server/   # Express REST API, Mongoose models, JWT + RBAC, Socket.io, seed.js
└── client/   # React + Vite, Tailwind CSS, Zustand, Socket.io-client, Lucide icons
```

## Quick Start

### 1. Prerequisites
- Node.js 18+
- MongoDB running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas URI

### 2. Configure environment variables
Copy `.env.example` to `.env` in both `/server` and `/client`:

```bash
# In server/
cp .env.example .env

# In client/
cp .env.example .env
```

### 3. Install dependencies & create Super Admin

```bash
cd server
npm install
npm run seed
npm run dev
```

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`.

## Initial Setup
1. Sign in at `/super-admin` with `superadmin@merotable.com` / `Super@123`.
2. Create a restaurant and its Admin account.
3. Sign in at `/admin` to add tables (auto-generating scannable QR codes), menu items, and kitchen/staff team accounts.
4. Guests scan any table QR code to open the zero-login menu directly at `/r/:slug/t/:qrToken`.
