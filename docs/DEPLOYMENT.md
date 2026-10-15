# Deploy final releases over SSH

The `Release` workflow calls `Deploy production` after publishing a final release
from a merged release PR. RC prereleases do not deploy. The deployment is called
directly as a reusable workflow because releases created with `GITHUB_TOKEN` do
not trigger a separate `release: published` workflow.

The pipeline downloads the final release's `release.json` and Compose file,
checks the published/final flags, verifies the tag's source commit, and validates
both image names and digests. It deploys the immutable digest references, not
`latest` or mutable version aliases. A dedicated SSH key and trusted host-key
entries authenticate the server. Database and JWT secrets stay on the server.

## 1. Prepare the production server

Use a Linux server with Bash, Docker with the Compose plugin, `flock`, `curl`,
GNU `mv` and `readlink`, and an SSH account that can use Docker without sudo.
The server must be reachable from the GitHub-hosted runner and able to pull from
GHCR. Use a hostname or IPv4 address in `DEPLOY_HOST`. Private-only servers need
a runner/network arrangement with connectivity before using this workflow.

Provision the CBHI database/schema and HTTPS reverse proxy as described in
[OPERATIONS.md](OPERATIONS.md). The pipeline does not initialize, migrate, back up,
or restore the database. Back up and verify database recovery before a release
that requires schema changes.

Create a deployment directory owned by the SSH account. For example, after an
administrator creates the `deploy` account and configures its Docker access:

```sh
sudo install -d -m 0750 -o deploy -g deploy /opt/cbhi
sudo install -m 0600 -o deploy -g deploy /path/to/prepared.env.production /opt/cbhi/.env.production
```

Prepare that env file using `.env.production.example`, with the real database URL,
a unique JWT secret, and the desired frontend port. Keep the `IMAGE_TAG` entry;
the pipeline overrides it for each deployment. The database must already contain
the required application tables, reference data, and accounts. The connection
health check does not establish schema compatibility.

Configure HTTPS to proxy to the frontend's loopback port, default
`127.0.0.1:3000`. Install the public half of a dedicated deployment SSH key in the
SSH account's `authorized_keys`. The automation key must work non-interactively;
this workflow does not unlock passphrase-protected private keys.

## 2. Configure GitHub's production environment

A repository administrator should create **Settings → Environments → production**
in `mohuganda/cbhi`. Add these environment variables:

| Variable | Required value |
| --- | --- |
| `DEPLOY_HOST` | Production SSH hostname or IPv4 address. |
| `DEPLOY_USER` | SSH account with Docker and deployment-directory access. |
| `DEPLOY_PORT` | Optional SSH port; default `22`. |
| `DEPLOY_PATH` | Optional absolute directory; default `/opt/cbhi`. Use letters, digits, `/`, `_`, and `-`; no spaces or `..`. |
| `DEPLOY_HEALTH_URL` | Optional public HTTPS health endpoint, such as `https://cbhi.example.org/healthz`. When set, deployment and rollback must pass this check too. |
| `PRODUCTION_URL` | Optional public app URL shown on GitHub's deployment record. |

Add these environment secrets:

| Secret | Contents |
| --- | --- |
| `DEPLOY_SSH_KEY` | Complete private deployment SSH key. |
| `DEPLOY_KNOWN_HOSTS` | Trusted OpenSSH known_hosts entries matching the hostname and port. |

Verify the SSH host fingerprint through the server administrator or another
trusted channel before storing the known_hosts entry. The pipeline enforces
strict host-key checks and never trusts a key scanned during deployment.
For a non-default port, the entry normally uses `[hostname]:port`.

The CLI equivalents, run by an account allowed to manage this environment, are:

```sh
gh variable set DEPLOY_HOST --repo mohuganda/cbhi --env production --body YOUR_SERVER_HOSTNAME
gh variable set DEPLOY_USER --repo mohuganda/cbhi --env production --body deploy
gh variable set DEPLOY_PATH --repo mohuganda/cbhi --env production --body /opt/cbhi
gh secret set DEPLOY_SSH_KEY --repo mohuganda/cbhi --env production < /path/to/private-key
gh secret set DEPLOY_KNOWN_HOSTS --repo mohuganda/cbhi --env production < /path/to/verified-known-hosts
```

The workflow's short-lived `GITHUB_TOKEN` authenticates GHCR pulls on the server.
The token travels through encrypted SSH stdin and uses a temporary Docker config
that is deleted when the deployment script exits. No additional registry PAT or
database/JWT GitHub secret is required. The repository's package permissions must
allow this workflow to read both private GHCR images.

Environment approval rules, if configured by your organization, apply to the
deployment job. Without such rules the final-release deployment runs automatically.
Missing server settings or secrets cause an explicit deployment failure; they do
not silently skip deployment. Configure them before merging the next release PR.
Deployment runs support only `main`; configure the environment's allowed deployment
branches to match that policy.

## 3. Release and deploy

```sh
make release-pr VERSION=v0.1.2
# Review and merge the PR in GitHub.
make release-status
make release-watch RUN_ID=THE_RELEASE_RUN_ID
```

After tests, image publishing, and final release publication succeed, the same
Release run displays `deploy / deploy`. The deployment:

1. Rejects draft releases, RC tags, mismatched source commits, unexpected image
   repositories, and malformed digests.
2. Uploads a deployment bundle over SSH and locks the server deployment directory.
3. Pulls the digest-pinned images before changing running services.
4. Runs Compose with project name `cbhi-production`, waits for healthy containers,
   checks backend database connectivity and Nginx health, and optionally checks
   the configured public endpoint.
5. Atomically updates the `current` symlink after successful health checks and
   records the old managed deployment under `previous`.

The environment file is always `/opt/cbhi/.env.production` (or the chosen
`DEPLOY_PATH`). Deployment history is stored under `releases/<version>-<run>-<attempt>`.
History and failed bundles are retained for inspection; the workflow does not
prune old images, delete releases, or erase database volumes.

This replaces Compose services and is not a zero-downtime rolling deployment.
Plan a maintenance window when replacement downtime matters.

## 4. Manual deployment and rollback

To deploy an existing final release or intentionally restore an earlier final
version, run:

```sh
make deploy VERSION=v0.1.2
make deploy-status
make deploy-watch RUN_ID=THE_DEPLOYMENT_RUN_ID
```

Or use **Actions → Deploy production → Run workflow** on `main` and supply the
published final version. Prereleases are rejected even when manually dispatched.
Automatic deployments appear inside `Release`; standalone manual deployments
appear under `Deploy production`. Both use the same `production` environment,
SSH settings, digest validation, health checks, and deployment lock.

If startup or health checks fail after changing services, the script attempts to
restore the previous managed Compose snapshot and pinned images. It keeps the
workflow failed even if recovery succeeds, so the failed rollout remains visible.
Pull or configuration failures before startup leave the existing deployment alone.
On the very first managed deployment there is no previous pipeline snapshot, so
automatic rollback is unavailable. An existing manual deployment must have its
own recovery plan for that first transition.

A container rollback never reverses schema migrations or restores database data.
Recovery uses the server's current env file, including any rotated credentials.
Do not alternate the repository's local `make prod-deploy` command with pipeline
deployments against this project: local commands do not maintain this snapshot
history. Use `make deploy VERSION=...` once the server is pipeline-managed.

## 5. Validation and operational limits

```sh
make deploy-test
make deploy-smoke
```

The unit tests check final-release identity and digest validation. The Linux
integration fixture checks successful rollout, health-failure rollback, failed
pull behavior, symlink history, and temporary registry credential cleanup. Its
Docker commands are controlled fixtures; it does not prove SSH connectivity,
real server permissions, proxy certificates, database schema, or real application
behavior. A live deployment requires the configured production server and secrets.

Review the GitHub deployment record, public HTTPS endpoint, login, permissions,
and key workflows after deployment. If a deployment fails after the final release
was published, the release remains published. Fix connectivity/settings and retry
the deployment jobs, or use `make deploy VERSION=...`; there is no need to create
another final release just to retry deployment.
