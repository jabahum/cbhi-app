#!/usr/bin/env bash
# Runs on the GitHub runner. No database or JWT secrets leave the production host.
set -euo pipefail
: "${DEPLOY_HOST:?Configure production variable DEPLOY_HOST}"
: "${DEPLOY_USER:?Configure production variable DEPLOY_USER}"
: "${DEPLOY_SSH_KEY:?Configure production secret DEPLOY_SSH_KEY}"
: "${DEPLOY_KNOWN_HOSTS:?Configure production secret DEPLOY_KNOWN_HOSTS}"
: "${RELEASE_TAG:?}" "${GH_TOKEN:?}" "${GITHUB_ACTOR:?}" "${RUNNER_TEMP:?}"
DEPLOY_PORT=${DEPLOY_PORT:-22}
DEPLOY_PATH=${DEPLOY_PATH:-/opt/cbhi}
[[ "$DEPLOY_HOST" =~ ^[A-Za-z0-9][A-Za-z0-9.-]*$ ]]
[[ "$DEPLOY_USER" =~ ^[A-Za-z_][A-Za-z0-9_-]*$ ]]
[[ "$DEPLOY_PORT" =~ ^[0-9]{1,5}$ && "$DEPLOY_PORT" -ge 1 && "$DEPLOY_PORT" -le 65535 ]]
[[ "$DEPLOY_PATH" =~ ^/[A-Za-z0-9/_-]+$ && "$DEPLOY_PATH" != / && "$DEPLOY_PATH" != *..* ]]
ssh_dir=$(mktemp -d "$RUNNER_TEMP/cbhi-ssh.XXXXXXXX")
trap 'rm -rf "$ssh_dir"' EXIT
chmod 700 "$ssh_dir"
printf '%s\n' "$DEPLOY_SSH_KEY" > "$ssh_dir/key"
printf '%s\n' "$DEPLOY_KNOWN_HOSTS" > "$ssh_dir/known_hosts"
chmod 600 "$ssh_dir/key" "$ssh_dir/known_hosts"
options=(-i "$ssh_dir/key" -o "UserKnownHostsFile=$ssh_dir/known_hosts" \
  -o StrictHostKeyChecking=yes -o BatchMode=yes -o ConnectTimeout=15 -o ServerAliveInterval=15 -o ServerAliveCountMax=4)
destination="$DEPLOY_USER@$DEPLOY_HOST"
incoming=$(ssh "${options[@]}" -p "$DEPLOY_PORT" "$destination" \
  "test -d '$DEPLOY_PATH' && test -s '$DEPLOY_PATH/.env.production' && mktemp -d '$DEPLOY_PATH/.incoming.XXXXXXXX'")
[[ "$incoming" == "$DEPLOY_PATH/".incoming.* && "$incoming" =~ ^/[A-Za-z0-9/_.-]+$ ]]
scp "${options[@]}" -P "$DEPLOY_PORT" deployment-assets/compose.production.yaml \
  deployment-assets/compose.images.json deployment-assets/release.json database-init.sh scripts/deploy-production.sh "$destination:$incoming/"
printf -v command '%q ' bash "$incoming/deploy-production.sh" "$DEPLOY_PATH" "$RELEASE_TAG" \
  "$GITHUB_ACTOR" "$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT" "${DEPLOY_HEALTH_URL:-}"
printf '%s\n' "$GH_TOKEN" | ssh "${options[@]}" -p "$DEPLOY_PORT" "$destination" "$command"
