# CampusPass — Campus Event & Club Pass System with QR Check-In

**CampusPass** is a production-ready full-stack web application built for a 5th-semester college project. It enables campus clubs and organizers to manage fest events, enforces concurrency-safe seat reservations using PostgreSQL row-level locking (`SELECT ... FOR UPDATE`), issues HMAC-SHA256 signed digital QR passes, and provides a mobile-responsive Gate Scanner for real-time check-in verification.

---

## Tech Stack

- **Frontend:** React (Vite), Tailwind CSS, Lucide React icons, `qrcode.react`, `html5-qrcode`
- **Backend:** Node.js, Express.js, JWT (`httpOnly` cookies + `Authorization: Bearer` fallback), `bcryptjs`, Node `crypto` (HMAC-SHA256 + `timingSafeEqual`), `nodemailer` (SMTP with Ethereal/console fallback)
- **Database:** PostgreSQL + Prisma ORM
- **Containerization:** Docker & Docker Compose (local PostgreSQL + Express API + Nginx React frontend)

---

## Project Structure

```text
.
├── client/                  # React + Vite + Tailwind frontend & Nginx Dockerfile
│   ├── src/
│   │   ├── api/             # Fetch API client & CSV download helper
│   │   ├── components/      # Navbar, ProtectedRoute, EventModal, AttendeesModal
│   │   ├── context/         # AuthContext (cookie + Bearer JWT session)
│   │   └── pages/           # Login, Register, StudentDashboard, MyTickets, OrganizerDashboard, GateScanner
│   ├── Dockerfile
│   └── nginx.conf
├── server/                  # Express + Prisma backend & Dockerfile
│   ├── prisma/
│   │   ├── schema.prisma    # User, Event, Registration models
│   │   ├── migrations/      # Initial PostgreSQL migration SQL
│   │   └── seed.js          # Idempotent demo seed script (npm run seed)
│   ├── src/
│   │   ├── config/          # Environment loader
│   │   ├── lib/             # Prisma singleton, HMAC QR signer/verifier, Nodemailer fallback
│   │   ├── middleware/      # JWT auth & RBAC middleware
│   │   ├── routes/          # /api/auth, /api/events, /api/tickets
│   │   └── tests/           # Automated QR & API unit/integration tests
│   ├── Dockerfile
│   └── docker-entrypoint.sh
├── docker-compose.yml       # Full local stack (Postgres + Server + Client)
└── .env.example             # Environment variable template (Docker local or Neon/Supabase)
```

---

## Quick Start (One-Click Docker — Windows & macOS/Linux)

Run PostgreSQL, the Express backend, and the React frontend together locally with zero manual setup:

### Windows (Docker Desktop)
1. Install and open **Docker Desktop for Windows** (wait until it shows **Engine running**).
2. Double-click **`start.bat`** (or run `docker compose up --build` in PowerShell/CMD).
3. It automatically creates `.env`, builds all containers, runs Prisma migrations + demo seeding, waits for healthchecks, and opens **http://localhost:5173**!
- To stop: double-click **`stop.bat`** (or `docker compose down`).
- To wipe & re-seed fresh demo data before a presentation: double-click **`reset-db.bat`** (or `docker compose down -v && docker compose up --build`).

### macOS / Linux
```bash
./start.sh
# or directly:
docker compose up --build
```

What happens automatically on startup:
1. **PostgreSQL 16** starts on `localhost:5432` and passes its healthcheck.
2. **Backend API** (`http://localhost:5000`) runs `npx prisma migrate deploy`, automatically seeds the demo accounts and 3 fest events on an empty database, and starts Express.
3. **Frontend** (`http://localhost:5173`) serves the production React app via Nginx and proxies `/api/*` to the backend.

Open **http://localhost:5173** in your browser and click any of the **Quick Demo Login** buttons!

To stop everything:
```bash
docker-compose down
```
To reset the database volume completely:
```bash
docker-compose down -v
```

---

## Local Development Mode (Postgres in Docker + Hot-Reload Dev Servers)

If you prefer running Vite and Express directly on your machine with hot reload while keeping PostgreSQL in Docker:

1. **Start only PostgreSQL in Docker:**
   ```bash
   cp .env.example .env
   cp .env.example server/.env
   docker-compose up -d postgres
   ```

2. **Setup & start the Backend (`/server`):**
   ```bash
   cd server
   npm install
   npx prisma generate
   npx prisma migrate deploy
   npm run seed
   npm run dev
   ```

3. **Start the Frontend (`/client`):**
   ```bash
   cd client
   npm install
   npm run dev
   ```

4. Visit **http://localhost:5173**.

> **Using Neon / Supabase instead of local Docker Postgres?**  
> Replace `DATABASE_URL` in `server/.env` with your Neon/Supabase connection string (`?sslmode=require`), run `npx prisma migrate deploy` and `npm run seed`, and start `server` and `client`.

---

## Demo Accounts (`npm run seed`)

| Role | Name | Email | Password | Roll Number |
| :--- | :--- | :--- | :--- | :--- |
| `ORGANIZER` | Priya Sharma | `organizer@campuspass.edu` | `Organizer@123` | — |
| `STUDENT` | Aarav Mehta | `aarav@campuspass.edu` | `Student@123` | `CS23B1001` |
| `STUDENT` | Diya Nair | `diya@campuspass.edu` | `Student@123` | `EC23B1042` |

`npm run seed` also creates 3 upcoming college fest events and 1 pre-issued QR ticket for Aarav so you can test **My Tickets**, **Attendees CSV Export**, and the **Gate Scanner** immediately.

---

## Core API Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a `STUDENT` or `ORGANIZER` account |
| `POST` | `/api/auth/login` | Public | Login & set `httpOnly` JWT cookie + return Bearer token |
| `POST` | `/api/auth/logout` | Public | Clear auth cookie |
| `GET` | `/api/auth/me` | Authenticated | Return current logged-in user profile |
| `GET` | `/api/events` | Public / Optional Auth | List events with live `remainingSeats` & registration status |
| `POST` | `/api/events` | `ORGANIZER` | Create a new event |
| `PUT` | `/api/events/:id` | `ORGANIZER` (owner) | Edit event details or capacity |
| `DELETE` | `/api/events/:id` | `ORGANIZER` (owner) | Delete an event |
| `GET` | `/api/events/:id/attendees` | `ORGANIZER` (owner) | Live registration/check-in stats & searchable attendee list |
| `GET` | `/api/events/:id/export` | `ORGANIZER` (owner) | Download attendee list as CSV |
| `POST` | `/api/events/:id/register` | `STUDENT` | Concurrency-safe registration (`SELECT ... FOR UPDATE`) + HMAC QR pass |
| `DELETE` | `/api/events/:id/register` | `STUDENT` | Cancel registration (if not yet checked in) |
| `GET` | `/api/tickets/my` | `STUDENT` | Fetch all personal QR tickets |
| `POST` | `/api/tickets/verify` | `ORGANIZER` (owner) | Verify HMAC QR signature, event match & atomic gate check-in |

---

## How Concurrency & QR Security Work

1. **Row-Level Locking (`SELECT ... FOR UPDATE`)**:
   Inside `POST /api/events/:id/register`, Prisma opens a PostgreSQL transaction and locks the target `events` row with `SELECT ... FOR UPDATE`. Concurrent requests for the last seat serialize cleanly on the database row lock, ensuring `registered_count` can never exceed `capacity`.
2. **HMAC-SHA256 Signed QR Tickets**:
   Every registration generates `{ registrationId, eventId, userId, signature }` where `signature = HMAC_SHA256(QR_HMAC_SECRET, "${registrationId}:${eventId}:${userId}")`. Gate verification uses `crypto.timingSafeEqual` and an atomic `SELECT ... FOR UPDATE` on `registrations` to return:
   - **Green (`VALID`)**: First valid check-in (displays student name & roll number).
   - **Yellow (`ALREADY_CHECKED_IN`)**: Duplicate scan (displays original check-in timestamp).
   - **Red (`INVALID` / `WRONG_EVENT`)**: Tampered signature, malformed payload, or wrong event.
