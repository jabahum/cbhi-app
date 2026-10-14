# CBHI

Community-Based Health Insurance application with a Go API, TypeScript/React frontend, and PostgreSQL database.

See [the development, production, and release guide](docs/OPERATIONS.md) for the
complete workflow. Run `make help` for development, database, validation,
production deployment, and release commands.

## Start development

1. Run `make init` to create `.env`, then edit the development database credentials.
2. Start all services:

   ```sh
   docker compose up --build
   ```

3. Open the frontend at <http://localhost:3000>.

The API is available at <http://localhost:8080>, and its database-aware health endpoint is <http://localhost:8080/health>.

## Useful commands

```sh
docker compose ps
docker compose logs -f backend frontend
docker compose down
```

Development connects to an existing PostgreSQL database on `host.docker.internal:5433`.
The application does not initialize the database or run migrations automatically.
The application Compose file does not manage the database. For a separate optional
development database, run `make db-up`, then `make dev DEV_DATABASE=local`; it uses
the `compose.database.yaml` overlay and a
persistent development-only volume. It still requires the maintainer-supplied CBHI
schema before the application can use its tables.

## Data flow

The browser requests `/api/*` from the Vite development server. Vite proxies those calls to the Go container. The Go API is the only application service that connects to PostgreSQL.

## Production images and GitHub Container Registry

The `Production containers` GitHub Actions workflow tests Go (with the race detector),
runs dependency vulnerability scans, frontend tests and its production build, and smoke tests both containers against
an isolated PostgreSQL instance. Pull requests run checks only. The `Release`
workflow automatically releases pushes to `main` and supports manual releases.
It calls the container workflow to publish these images after checks pass:

- `ghcr.io/mohuganda/cbhi-backend`
- `ghcr.io/mohuganda/cbhi-frontend`

Images support `linux/amd64` and `linux/arm64`, include source/revision labels,
SBOMs and build provenance, and use these tags:

- `sha-<full commit SHA>` for a specific build (recommended for deployment).
- `latest` for the current default branch.
- The exact release tag, such as `v1.0.0`, for tagged releases.

Publishing uses the workflow's `GITHUB_TOKEN` with `packages: write`; no publishing
PAT secret is needed. Actions must be enabled in the repository. Package visibility
is controlled separately in GitHub; retain private visibility for private deployments.
For a fork, image names follow its repository owner and name automatically; change
`GHCR_REPOSITORY` to match when deploying.

## Automatic and manual releases

Every push to `main` runs the `Release` workflow. The first release is `v0.1.0`;
subsequent automatic releases increment the highest stable version's patch number.
The pipeline reserves a version in a draft release, validates the exact triggering
commit, and publishes both versioned
container images before creating the GitHub release and tag. Releases become
visible only after their deployment assets have been uploaded.

For a manual release, open **Actions → Release → Run workflow**, select `main`,
and choose `patch`, `minor`, or `major`. Alternatively supply an exact stable
version such as `v1.0.0` (the bump selection is then ignored). A new manual bump
can release the same commit under a higher version. The CLI equivalent is:

```sh
gh workflow run release.yml --repo mohuganda/cbhi --ref main -f bump=minor
# Or select an exact version:
gh workflow run release.yml --repo mohuganda/cbhi --ref main -f version=v1.0.0
```

Manual releases run only from `main`. Exact versions must increase monotonically;
existing tags cannot be reassigned to different commits. Rerunning a completed
release keeps its version and images. The run ID in the release notes preserves
the selected version on retries. Failed runs can be retried, including after
a partial draft release. Workflows are serialized to avoid version collisions;
GitHub keeps one running and one pending release, so rapid pushes can replace
an older pending run with the newest commit.

Each release includes `compose.production.yaml`, `production.env.example`,
`README.md`, `OPERATIONS.md`, and `release.json` with the source commit, image names and immutable
digests. The environment example already contains the release version and registry
namespace. Configure its secrets and save it as `.env.production` to deploy.
The pipeline uses `GITHUB_TOKEN`; no personal access token is required to publish
containers or create releases. Bot-created tags do not trigger an additional
publishing run. Human-pushed `v*` tags and manual `Production containers` runs
remain available for container publishing without creating a GitHub release.

## Deploy production

1. Provision a PostgreSQL database with the existing CBHI schema and application
   database user. **This repository does not include the initial schema or the
   migrations referenced by earlier releases.** Obtain and verify those SQL files
   from the database maintainer before deploying. In particular, service unit prices
   and soft deletion require the appropriate `unit_price` and `is_current` columns.
   Existing-schema integration tests require a disposable copy of that schema and
   are not exercised by the empty-database container smoke test.
2. Copy `.env.production.example` to `.env.production`. Set `DATABASE_URL`, a unique
   `JWT_SECRET` generated with `openssl rand -hex 32`, and a published `IMAGE_TAG`.
   URL-encode special characters in database credentials. Use verified database TLS
   for remote connections. Keep this file private and out of source control.
3. For private packages, log in on the deployment host using a GitHub personal access
   token (classic) with `read:packages` and access to these packages:

   ```sh
   read -r -s GHCR_TOKEN
   printf '%s' "$GHCR_TOKEN" | docker login ghcr.io -u YOUR_GITHUB_USERNAME --password-stdin
   unset GHCR_TOKEN
   ```

4. Pull and start the versioned images:

   ```sh
   docker compose --env-file .env.production -f compose.production.yaml pull
   docker compose --env-file .env.production -f compose.production.yaml up -d --wait
   docker compose --env-file .env.production -f compose.production.yaml ps
   curl --fail http://127.0.0.1:3000/healthz
   ```

The frontend serves static files and proxies `/api/` to the private backend.
Both containers run as non-root users with read-only filesystems, dropped capabilities,
health checks, restart policies, and bounded logs. Only the frontend is published,
on loopback port 3000 by default. Put your HTTPS reverse proxy on that host in front
of it and configure your production domain and certificate before serving users.
`/healthz` checks Nginx; backend `/health` checks its database connection.

Before a release, back up the database and verify a restore. To roll back application
images, set `IMAGE_TAG` to a previously published SHA or release tag and repeat pull
and up. Database changes need a separate compatibility and rollback plan.

To validate containers locally without using the application database:

```sh
docker build --target production -t cbhi-backend:smoke backend
docker build --target production -t cbhi-frontend:smoke frontend
bash scripts/smoke-containers.sh
```
