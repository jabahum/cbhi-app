# Development, production, and release guide

This guide follows the project from a fresh checkout to a verified production
deployment. Run commands at the repository root. Run `make help` to see every
target. `make` alone prints the same help and does not start services or releases.

## 1. Tools and repository access

For development, install Git, Docker with the Compose plugin, GNU Make, Python 3,
Node.js 22.12 or newer (prefer the Node 22 version used by the Dockerfile), npm,
and Go at the version required by `backend/go.mod` (currently at least 1.26.9).
The Go race detector also needs a C compiler on the native development machine.
Install GitHub CLI (`gh`) to manage PRs and releases.

```sh
git clone https://github.com/mohuganda/cbhi.git
cd cbhi
make doctor
gh auth login
gh auth status
```

If you work from your own fork, keep `origin` pointed at your fork and add the
official repository as `upstream`:

```sh
git remote add upstream https://github.com/mohuganda/cbhi.git
git remote -v
```

Skip `remote add` if `upstream` already exists. This checkout uses
`origin=https://github.com/jabahum/cbhi` and
`upstream=https://github.com/mohuganda/cbhi`. Make release commands default to
`REPO=mohuganda/cbhi`, regardless of the Git remote names.

## 2. Development configuration and database

```sh
make init
```

Edit `.env`. `make init` keeps an existing file and creates a new one with private
permissions. The development file contains `POSTGRES_USER`, `POSTGRES_PASSWORD`,
`POSTGRES_DB`, `JWT_SECRET`, `ACCESS_TOKEN_TTL`, `BACKEND_PORT`, and `FRONTEND_PORT`.
Keep real credentials in ignored env files, never in example files or commits.

Choose one database setup:

| Setup | Commands and connection |
| --- | --- |
| Existing development database | Default `make dev` connects to `host.docker.internal:5433` using `.env` credentials. Docker Desktop provides this host name; the Compose file adds its Linux host-gateway mapping. On Linux the database must accept connections from the Docker bridge, or use the local database option below. |
| Optional local development database | Run `make db-up`, install the schema, then `make dev DEV_DATABASE=local`. The Compose overlay points the backend directly at `database:5432` on the application network. PostgreSQL is also available on host loopback port 5433. |

If host port 5433 is already occupied, keep using that existing development
database instead of starting a second one. The optional database stores its data
in the `development_postgres_data` named volume. Its development credentials are
initialized on the first startup; changing `.env` later does not change database
roles or passwords inside an existing volume.

**The initial CBHI schema and historical migration SQL are absent from this
repository. Obtain the reviewed schema, migrations, required reference data,
and initial administrator setup from the database maintainer. An empty PostgreSQL
database passes the connection health check but cannot serve application data.**

For the optional development database, apply a reviewed SQL file with:

```sh
make db-import SQL_FILE=/absolute/path/to/cbhi-schema.sql
# Apply required migrations in their documented order using the same target.
make db-shell
make db-status
```

`db-import` stops at a SQL error, but statements already applied by a SQL file
without a transaction can remain applied. Use the maintainer's transaction and
retry instructions. These targets use the development Compose project and do
not use `.env.production`. Do not load production patient or member data into an
unapproved development environment.

## 3. Run and change the application

With an existing database:

```sh
make dev
```

With the optional local database:

```sh
make dev DEV_DATABASE=local
```

Open <http://localhost:3000>. The API listens at <http://localhost:8080> and
<http://localhost:8080/health> checks database connectivity. Vite proxies browser
requests under `/api/` to the backend container.

```sh
make dev-status
make dev-logs
make dev-logs SERVICE=backend
make dev-config
```

For the local database setup, add `DEV_DATABASE=local` to development targets
when you want them to use that overlay. React changes use Vite's live reload.
The Go development container runs `go run`; restart it after backend code changes:

```sh
docker compose --env-file .env -f compose.yaml restart backend
# For the optional database setup:
docker compose --env-file .env -f compose.yaml -f compose.database.yaml restart backend
```

Rebuild with `make dev` when Dockerfiles or dependencies change. Stop services
with `make dev-down`. `make dev-down DEV_DATABASE=local` stops the application
and optional database; named volumes remain. `make db-down` stops only the
optional database. No Make target deletes database volumes.

To save a development database backup before applying SQL changes:

```sh
make db-backup BACKUP_FILE=backups/before-migration.dump
```

This target covers only the optional local database. It creates a custom-format
PostgreSQL dump and refuses an existing destination. The `backups/` directory is
ignored by Git. Restore rehearsals should use a separate disposable database,
with `pg_restore` and the maintainer's instructions; do not restore over a running
application database by accident.

## 4. Validate changes before review

For native validation using the local Go and Node tools:

```sh
make check
```

This downloads locked dependencies, runs Go race tests, frontend tests and release
version tests, runs `go vet`, scans Go and npm dependencies, builds the API under
`backend/bin/`, and builds frontend assets under `frontend/dist/`.

Individual targets are available when iterating:

```sh
make install
make test
make backend-test
make frontend-test
make release-test
make vet
make audit
make build
```

For the production container path:

```sh
make container-check
# Or, after building the images already:
make smoke
```

The smoke test creates an isolated temporary PostgreSQL instance, runs the API and
frontend as non-root users with read-only filesystems, checks database connectivity,
checks frontend routes, and verifies that an authenticated API endpoint returns
401 through Nginx. It cleans up its own test containers and network. It does not
connect to the application's configured database or test the missing CBHI schema.
Tests guarded by `CBHI_INTEGRATION_TESTS` or
`CBHI_SOFT_DELETE_TEST_DATABASE_URL` need the relevant isolated database fixtures;
the default unit and smoke tests do not establish production-schema compatibility.

The repository currently tracks some generated frontend files, including test
output and TypeScript build metadata. After native tests/builds, review `git status`
and avoid committing generated changes that are unrelated to your work.

## 5. Review and merge upstream

Create a feature branch from the latest official `main`:

```sh
git fetch upstream main
git switch -c feature/describe-your-change upstream/main
# Implement the change, then run make check and make container-check.
git diff --check
git status --short
git add path/to/changed/files
git commit -m "Describe the concrete change"
git push -u origin feature/describe-your-change
gh pr create --repo mohuganda/cbhi --base main --head YOUR_FORK_OWNER:feature/describe-your-change
```

If you cloned the official repository directly and do not have `upstream`, use
`origin/main` and push the feature branch there; use its branch name as `--head`.
Wait for the PR's `Production containers` checks and review before merging.
Authorized maintainers can push directly to upstream `main`, but that push
immediately starts an automatic release. Do not push incomplete release work to
`main` just to test a branch.

## 6. Automatic release

Every push or PR merge into official `main` starts `.github/workflows/release.yml`.
The workflow:

1. Selects a stable version and reserves it in a draft release. The first version
   is `v0.1.0`; later automatic releases increment the highest reserved stable
   version's patch number. Failed drafts can leave gaps in version numbering.
2. Validates the exact triggering commit using tests, static analysis, dependency
   scans, production builds, and container smoke tests.
3. Publishes backend and frontend images for `linux/amd64` and `linux/arm64`.
4. Reads the image digests and attaches deployment assets to the draft release.
5. Publishes the release and its source tag only after both images and all assets
   are ready.

The official images are `ghcr.io/mohuganda/cbhi-backend` and
`ghcr.io/mohuganda/cbhi-frontend`. Both receive the stable release tag,
`sha-<full commit SHA>`, and `latest` for a default-branch build. Deploy a stable
version or a specific SHA tag; `release.json` records the immutable image digests.
Registry publishing and release creation use the workflow's `GITHUB_TOKEN`;
no publishing PAT secret is required. GitHub Actions and organization package
policies must allow these operations.

```sh
make release-status
make release-watch RUN_ID=YOUR_RUN_ID
make release-show VERSION=v0.1.0
make release-download VERSION=v0.1.0
```

Release assets are downloaded into the ignored `release-assets/` directory. They
include Compose configuration, a version-specific production environment example,
README, the operations guide, and `release.json`. GitHub also provides source
archives for the release. A deployment host can use these Compose/env assets
without Go, Node, npm, or the source build tools.

## 7. Manual releases and failed runs

From the CLI:

```sh
make release                       # New patch release from upstream main
make release BUMP=minor            # New minor release
make release BUMP=major            # New major release
make release VERSION=v1.0.0        # Exact stable version; ignores the bump choice
```

Or open **Actions → Release → Run workflow**, select `main`, and choose the bump
or exact version. Only `main` is supported. A new manual bump can release the same
commit at a higher version. Exact new versions must increase monotonically.
Requesting the existing version for the same commit succeeds without rebuilding
or replacing the published images. Tags cannot be moved onto another commit.
To target a fork explicitly, set `REPO=owner/repository`.

Use `make release-status` to find the new run ID, then watch it. If a run fails:

```sh
gh run view YOUR_RUN_ID --repo mohuganda/cbhi --log-failed
make release-retry RUN_ID=YOUR_RUN_ID
```

Retry the original run to retain its reserved version. A new workflow dispatch is
a new run and can reserve a higher version. The run ID stored in release notes
allows retries to find their draft or completed release. A completed release is
not rebuilt on retry. If a code fix is needed, commit and merge the fix; a new
automatic release will validate that new commit. Keep failed drafts unpublished.
GitHub serializes release workflows with one running and one pending run; rapid
pushes can replace the older pending run with the newest commit.

Human-pushed `v*` tags and manual `Production containers` workflow runs can publish
containers independently. Use the `Release` workflow when you need the GitHub
release, deployment assets, and version-selection behavior as well.

## 8. Prepare the production host

Install Docker with Compose on the production host. If using this checkout's Make
targets, also install Make; production targets do not require Go or Node.
Provision the existing CBHI database schema, required migrations, reference data,
and initial account. Back up the database and verify a restore before changes.
Use a dedicated application database role and verified TLS for remote database
connections. Production Compose does not create or migrate the database.

```sh
make prod-init
```

Edit `.env.production` with:

| Variable | Value |
| --- | --- |
| `GHCR_REPOSITORY` | `mohuganda/cbhi` for the official release. |
| `IMAGE_TAG` | A published version such as `v0.1.0` or `sha-<full commit SHA>`, identical for both services. |
| `DATABASE_URL` | Existing production PostgreSQL URL; URL-encode special characters in credentials. Prefer `sslmode=verify-full` and configure trusted CA certificates as required. |
| `JWT_SECRET` | A unique random secret of at least 32 characters. Generate with `openssl rand -hex 32`. |
| `ACCESS_TOKEN_TTL` | Positive duration; default is `15m`. |
| `FRONTEND_PORT` | Loopback HTTP port behind your HTTPS proxy; default is `3000`. |

Replace every `REPLACE_...` placeholder, protect the file (`chmod 600
.env.production`), and keep it out of source control. `prod-config` checks Compose
syntax and required substitutions; it does not prove that credentials, secrets,
the database schema, or TLS certificates are correct.

For private images, log into GHCR with a classic GitHub PAT that has
`read:packages` and access to these packages (authorize organization SSO where
required):

```sh
make prod-login
```

Provide your GitHub username and use the PAT as the password when prompted. Do not
paste tokens into a Make command or a committed env example. Configure your
production domain and an HTTPS reverse proxy on this host that forwards to
`http://127.0.0.1:3000`. The application binds HTTP only on loopback, and the API
has no public host port in production. Configure the proxy's certificates and
operational monitoring before serving users.

## 9. Deploy and verify production

Run these targets **on the intended deployment host**:

```sh
make prod-config
make prod-deploy
make prod-status
make prod-logs SERVICE=backend
```

`prod-deploy` validates Compose, pulls the selected version, starts containers,
waits for healthy services, and checks API database connectivity and Nginx health.
It does not perform a rolling deployment or automatically roll back a failed
startup. Plan a maintenance window if replacement downtime matters.

Verify the configured public HTTPS endpoint, login, permissions, and key workflows
using approved test accounts and data. For default local port 3000:

```sh
curl --fail http://127.0.0.1:3000/healthz
curl --fail https://YOUR_PRODUCTION_DOMAIN/healthz
```

Nginx `/healthz` is a frontend health check; the backend `/health` also queries the
database connection. The Make health checks do not validate all tables or complete
business workflows. Keep application logs, error monitoring, database monitoring,
and backup/restore rehearsals in the deployment process.

If you are deploying from downloaded release assets without the checkout:

```sh
cp production.env.example .env.production
chmod 600 .env.production
# Edit .env.production with the real database URL and unique secret first.
docker login ghcr.io
docker compose --env-file .env.production -f compose.production.yaml config --quiet
docker compose --env-file .env.production -f compose.production.yaml pull
docker compose --env-file .env.production -f compose.production.yaml up -d --wait
docker compose --env-file .env.production -f compose.production.yaml ps
```

## 10. Upgrade, rollback, and stop

Before upgrading, back up and rehearse restoring the production database through
the database provider or maintainer's tools. Review any required schema migrations
and compatibility with the current and new application versions. Apply reviewed
production migrations through your database change process; `make db-import`
is exclusively for the optional development database.

Set `IMAGE_TAG` in `.env.production` to the new published version, then run
`make prod-deploy` and verify the public workflows. To roll back the application,
set `IMAGE_TAG` to the previous known-good version and run `make prod-deploy`
again. A container rollback does not reverse database migrations or restore data.
Use the agreed migration rollback/restore plan if database compatibility changed.

`make prod-down` stops the production application. It does not manage or delete
the production database. The development, optional database, and production
commands use separate Compose file selections and env files; check them before
running operational commands on a host with several environments.

## Common overrides

```sh
make dev DEV_ENV=.env.team DEV_DATABASE=local
make prod-deploy PROD_ENV=.env.production.staging
make release-status REPO=YOUR_FORK_OWNER/cbhi
make release BUMP=minor REPO=mohuganda/cbhi
```

The Makefile does not source env files into your shell. Docker Compose loads them
for the selected environment. Use the same env-file override consistently for
start, status, logs, and stop commands. Values passed to Make are local command
arguments; never use them to carry secrets.
