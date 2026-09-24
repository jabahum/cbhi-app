# CBHI

Community-Based Health Insurance application with a Go API, TypeScript/React frontend, and PostgreSQL database.

## Start development

1. Optionally copy `.env.example` to `.env` and change the development credentials.
2. Start all services:

   ```sh
   docker compose up --build
   ```

3. Open the frontend at <http://localhost:3000>.

The API is available at <http://localhost:8080>, and its database-aware health endpoint is <http://localhost:8080/health>.

## Useful commands

```sh
docker compose ps
docker compose logs -f backend frontend database
docker compose down
```

PostgreSQL data is stored in the `postgres_data` Docker volume. The application does not run migrations or database initialization scripts; the API connects to the existing database and performs transactions directly.

To deliberately recreate the development database from scratch (this deletes local database data):

```sh
docker compose down --volumes
docker compose up --build
```

## Data flow

The browser requests `/api/*` from the Vite development server. Vite proxies those calls to the Go container. The Go API is the only application service that connects to PostgreSQL.

## Package service unit prices

Before running a backend version that saves package service unit prices, apply
`backend/migrations/20260914_policy_service_unit_price.sql` to the existing database.
Migrations are applied manually. Existing package services retain a NULL (unspecified)
unit price; new packages created through the form require a unit price for each service.
