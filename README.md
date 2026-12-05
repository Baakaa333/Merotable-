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

### 3. Install dependencies & seed demo data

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

## Demo Credentials (after `npm run seed`)

Restaurant: **Cozzy Garden** (`slug: cozzy-garden`)

| Role        | Email                      | Password      | Route          |
| ----------- | -------------------------- | ------------- | -------------- |
| Super Admin | `superadmin@merotable.com` | `Super@123`   | `/super-admin` |
| Admin       | `admin@cozzygarden.com`    | `Admin@123`   | `/admin`       |
| Kitchen     | `kitchen@cozzygarden.com`  | `Kitchen@123` | `/kitchen`     |
| Staff       | `staff@cozzygarden.com`    | `Staff@123`   | `/staff`       |

Customer QR links for all 5 seeded tables are printed by `npm run seed` and are also accessible from the Landing Page (`Try the customer demo`) or **Admin → Tables & QR**.
