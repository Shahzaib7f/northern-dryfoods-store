# Northern Dryfoods

A full-stack storefront for Northern Dryfoods products. Customers can browse
the catalog, manage a cart, and place guest orders. Admins can manage products,
inventory, and orders.

## Features

- Product catalog with categories, pack sizes, prices, stock, origin regions,
  search, and category filtering.
- Persistent shopping cart and guest checkout.
- Admin sign-in and product create, edit, and archive controls.
- Admin order list, status updates, editing, and deletion.
- PostgreSQL transactions for checkout and order edits, including stock updates.

## Technology

- Frontend: React, Vite, Tailwind CSS, and DaisyUI.
- API: Node.js and Express.
- Database: PostgreSQL 16.
- Admin authentication: JSON Web Tokens.

## Project layout

```text
backend/       Express API and PostgreSQL access
database/      PostgreSQL schema and sample catalog data
frontend/      React storefront and admin screens
Images/        Product image assets
docker-compose.yml
```

## Requirements

- Node.js 20.19+ (or 22.12+).
- npm.
- Docker Desktop with Docker Compose, or a PostgreSQL server configured to use
  the database settings below.

## Run locally

Open three terminals from the project directory.

1. Make a private local environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

   Edit `.env` and replace the example database password and JWT secret. Never
   commit `.env`; `.env.example` contains placeholders only.

2. Start PostgreSQL and Adminer:

   ```powershell
   docker compose up -d db adminer
   ```

   The database is exposed at `localhost:5440`. On a new database volume,
   `database/init.sql` creates the tables and seeds the catalog. Adminer is
   available at `http://localhost:8080`.

3. Start the API:

   ```powershell
   Set-Location backend
   npm ci
   npm start
   ```

   The API listens at `http://localhost:3000`. Check database connectivity at
   `http://localhost:3000/api/health`.

4. In another terminal, start the storefront:

   ```powershell
   Set-Location frontend
   npm ci
   npm run dev
   ```

   Open the Vite URL (normally `http://localhost:5173`).

The database initialization script runs only when PostgreSQL creates a fresh
data volume. For an existing database, use a reviewed migration; do not delete
the volume to apply schema changes because that removes its data.

## Local demo admin

On a freshly initialized local database, sign in through **Admin login** with:

- Email: `admin@northerndryfoods.com`
- Password: `ChangeMe123!`

These are development seed credentials, not production credentials. The app
does not currently provide a password-change screen. Do not deploy the seeded
admin account as-is; configure a secure admin credential before deployment.
Customers do not use this admin login and can check out as guests.

## Database contents

`database/init.sql` defines users and login/activity logs, product categories,
regions, products, pack-size variants and stock, orders, and order items. It
seeds 15 products, 5 categories, and 8 regions, with 250 g, 500 g, and 1 kg
variants for each seeded product.

## API overview

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | API/database health |
| `GET` | `/api/products` | Active product cards |
| `GET` | `/api/products/:slug` | Product details and stock |
| `GET` | `/api/categories` | Product categories |
| `GET` | `/api/regions` | Product regions |
| `POST` | `/api/auth/login` | Admin sign-in |
| `POST` | `/api/orders` | Guest checkout |
| `POST` | `/api/products` | Admin: create a product |
| `PUT`, `DELETE` | `/api/products/:slug` | Admin: update or archive a product |
| `GET` | `/api/orders` | Admin: list orders |
| `GET` | `/api/orders/:id` | Admin: view an order |
| `GET` | `/api/order-options` | Admin: product sizes available for order edits |
| `PUT`, `PATCH`, `DELETE` | `/api/orders/:id` | Admin: edit, update status, or delete an order |

Admin endpoints require a valid admin bearer token.

## Checks

From `frontend`, run:

```powershell
npm run lint
npm run build
```

From `backend`, check JavaScript syntax with:

```powershell
node --check server.js
```

There is no automated backend test suite yet.

## Current scope

Checkout records orders and reserves stock; this project does not integrate a
payment provider. Customer accounts and customer order tracking are not
implemented. Replace demo contact details and credentials before deployment.
