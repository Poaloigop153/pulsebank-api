# PulseBank: Intelligent Online Banking & Fraud Prevention System

PulseBank is a backend prototype for a retail bank, built for **ITEC 116 (Systems Integration and Architecture 2)**. Customers open accounts, deposit, withdraw, transfer money and apply for loans. Every withdrawal and transfer is screened by a **real-time fraud detection engine**. Suspicious transactions are put **on hold** until a fraud officer reviews them.

![Architecture](docs/diagrams/architecture.png)

## Tech stack

| Layer | Technology |
|---|---|
| Backend framework | NestJS 11 (Node.js, TypeScript) |
| ORM | TypeORM 0.3 |
| Database | MySQL / MariaDB (tested on XAMPP MariaDB 10.4) |
| Authentication | JWT (`@nestjs/jwt`, `passport-jwt`), bcrypt password hashing |
| Validation & security | class-validator DTOs, Helmet, CORS, rate limiting (`@nestjs/throttler`) |
| API docs & testing | Swagger UI at `/api/docs`, Postman collection (70 requests, 142 assertions) |
| Frontend (bonus) | React 18 + Vite + React Router |

## Features

- **Auth**: register, login (JWT), profile, change password, plus role-based access for `CUSTOMER`, `STAFF` and `ADMIN`
- **Accounts**: open, view, update, freeze/unfreeze (staff), close, and account statement
- **Transactions**: deposit, withdraw and transfer, each inside one database transaction with row locks. Also history filters, memo edit and staff reversal
- **Fraud detection**: three rules (large amount, high velocity, new destination account). A flagged transaction returns `202 Accepted`, stays `ON_HOLD`, and the officer then clears or confirms it
- **Loans**: apply (with server-side amortization), edit while pending, approve/reject, disburse to account, withdraw application
- **36 REST endpoints** using GET, POST, PUT, PATCH and DELETE. See [docs/API.md](docs/API.md)

## Project structure

```
backend/     NestJS API (src/auth, users, accounts, transactions, fraud, loans, common, database)
frontend/    React web app (bonus)
postman/     Postman collection + environment
database/    pulsebank.sql (MySQL export of the seeded demo database)
docs/        API reference, diagrams, screenshots, video script
```

## Running locally

### Prerequisites
- Node.js 20+ and npm
- MySQL 8 or MariaDB 10.4+ (for example **XAMPP**: start *MySQL* in the XAMPP Control Panel)

### 1. Create the database
Create an empty database named `pulsebank` (phpMyAdmin → *New*, or SQL: `CREATE DATABASE pulsebank;`).
*Alternative:* import `database/pulsebank.sql` in phpMyAdmin to get the tables and demo data straight away.

### 2. Configure and start the backend
```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
# edit .env: set DB_PASSWORD if your MySQL root has one, and set a long random JWT_SECRET
npm run seed                # creates the tables and loads demo data (resets the database)
npm run start:dev           # http://localhost:3000/api   ·   Swagger: http://localhost:3000/api/docs
```

### 3. (Optional) Start the frontend
```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

### Demo accounts (local development only)

| Role | Email | Password |
|---|---|---|
| Admin | admin@pulsebank.test | Admin@1234 |
| Staff (fraud & loan officer) | officer@pulsebank.test | Officer@1234 |
| Customer | juan.delacruz@pulsebank.test | Customer@1234 |
| Customer | maria.santos@pulsebank.test | Customer@1234 |

The seed creates these users, so they only exist in your local database.

## Testing with Postman

1. Import `postman/PulseBank.postman_collection.json` (and optionally the environment file).
2. Run `npm run seed`, start the API, then run the collection top to bottom in the Collection Runner.
3. The login requests save JWTs into collection variables that the other requests use automatically.

From the command line: `npx newman run postman/PulseBank.postman_collection.json`

> The login route allows 10 attempts per minute. If you run the whole collection twice within a minute, wait a minute or restart the server.

## Environment variables (`backend/.env`)

| Variable | Purpose |
|---|---|
| `PORT` | API port (default 3000) |
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE` | MySQL connection |
| `DB_SYNC` | `true` lets TypeORM create or update tables from the entities (development only) |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Token signing secret and lifetime (e.g. `1h`) |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma separated |

`.env` is git-ignored. Never commit real secrets.
