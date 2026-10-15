#!/usr/bin/env bash
set -euo pipefail
: "${GH_REPO:?}" "${RELEASE_TAG:?}" "${SOURCE_SHA:?}" "${GH_TOKEN:?}"
: "${IS_PRERELEASE:?}"
[[ "$IS_PRERELEASE" == true || "$IS_PRERELEASE" == false ]]
repository="${GH_REPO,,}"
mkdir -p release-assets
export BACKEND_IMAGE="ghcr.io/$repository-backend:$RELEASE_TAG"
export FRONTEND_IMAGE="ghcr.io/$repository-frontend:$RELEASE_TAG"
export BACKEND_DIGEST FRONTEND_DIGEST
BACKEND_DIGEST=$(docker buildx imagetools inspect "$BACKEND_IMAGE" --format '{{.Manifest.Digest}}')
FRONTEND_DIGEST=$(docker buildx imagetools inspect "$FRONTEND_IMAGE" --format '{{.Manifest.Digest}}')
[[ "$BACKEND_DIGEST" =~ ^sha256:[a-f0-9]{64}$ ]]
[[ "$FRONTEND_DIGEST" =~ ^sha256:[a-f0-9]{64}$ ]]
cp compose.production.yaml release-assets/compose.production.yaml
cp README.md release-assets/README.md
cp docs/OPERATIONS.md release-assets/OPERATIONS.md
cp docs/DEPLOYMENT.md release-assets/DEPLOYMENT.md
cp database-init.sh release-assets/database-init.sh
cp docs/PRODUCTION_DATABASE.md release-assets/PRODUCTION_DATABASE.md
python3 - <<'PY'
import json
import os
import re
from pathlib import Path
repository = os.environ['GH_REPO'].lower()
tag = os.environ['RELEASE_TAG']
example = Path('.env.production.example').read_text()
example = re.sub(r'^GHCR_REPOSITORY=.*$', f'GHCR_REPOSITORY={repository}', example, flags=re.MULTILINE)
example = example.replace('IMAGE_TAG=sha-REPLACE_WITH_PUBLISHED_COMMIT', f'IMAGE_TAG={tag}')
Path('release-assets/production.env.example').write_text(example)
readme = Path('release-assets/README.md')
readme.write_text(readme.read_text().replace('docs/OPERATIONS.md', 'OPERATIONS.md').replace('docs/DEPLOYMENT.md', 'DEPLOYMENT.md').replace('docs/PRODUCTION_DATABASE.md', 'PRODUCTION_DATABASE.md'))
manifest = {'version': tag, 'prerelease': os.environ['IS_PRERELEASE'] == 'true',
            'commit': os.environ['SOURCE_SHA'], 'images': {}}
for service in ['backend', 'frontend']:
    image = os.environ[f'{service.upper()}_IMAGE']
    digest = os.environ[f'{service.upper()}_DIGEST']
    manifest['images'][service] = {'tag': image, 'digest': digest,
                                 'pinned': f'{image.rsplit(":", 1)[0]}@{digest}'}
Path('release-assets/release.json').write_text(json.dumps(manifest, indent=2) + '\n')
Path('release-assets/notes.md').write_text(
    f'Validated production containers for commit `{manifest["commit"]}`.\n\n'
    f'- Backend: `{os.environ["BACKEND_IMAGE"]}`\n'
    f'- Frontend: `{os.environ["FRONTEND_IMAGE"]}`\n\n'
    'Both images support AMD64 and ARM64. See `release.json` for immutable digests.\n'
    'See `OPERATIONS.md` for development, production, and release steps.\n'
    'Download the deployment assets, configure the database and secret in '
    '`production.env.example`, then follow `README.md`.\n'
)
PY
# Refuse to reuse a tag for another commit, including on a partial-run retry.
git fetch origin --tags
if git show-ref --verify --quiet "refs/tags/$RELEASE_TAG"; then
  test "$(git rev-parse "$RELEASE_TAG^{commit}")" = "$SOURCE_SHA"
fi
if gh release view "$RELEASE_TAG" >/dev/null 2>&1; then
  test "$(gh release view "$RELEASE_TAG" --json targetCommitish --jq .targetCommitish)" = "$SOURCE_SHA"
  gh release upload "$RELEASE_TAG" release-assets/compose.production.yaml \
    release-assets/production.env.example release-assets/README.md release-assets/OPERATIONS.md release-assets/DEPLOYMENT.md release-assets/database-init.sh release-assets/PRODUCTION_DATABASE.md release-assets/release.json --clobber
else
  gh release create "$RELEASE_TAG" --draft --prerelease="$IS_PRERELEASE" --latest=false --target "$SOURCE_SHA" --title "$RELEASE_TAG" \
    --generate-notes --notes-file release-assets/notes.md \
    release-assets/compose.production.yaml release-assets/production.env.example \
    release-assets/README.md release-assets/OPERATIONS.md release-assets/DEPLOYMENT.md release-assets/database-init.sh release-assets/PRODUCTION_DATABASE.md release-assets/release.json
fi
# Preserve the run marker so retries find the original version even for manual bumps.
notes_file=$(mktemp)
trap 'rm -f "$notes_file"' EXIT
printf '<!-- cbhi-release-run:%s -->\n\n' "$GITHUB_RUN_ID" > "$notes_file"
cat release-assets/notes.md >> "$notes_file"
gh api "repos/$GH_REPO/releases/generate-notes" -f tag_name="$RELEASE_TAG" \
  -f target_commitish="$SOURCE_SHA" --jq .body >> "$notes_file"
gh release edit "$RELEASE_TAG" --notes-file "$notes_file"
if [ "$IS_PRERELEASE" = true ]; then
  gh release edit "$RELEASE_TAG" --draft=false --prerelease --latest=false
else
  gh release edit "$RELEASE_TAG" --draft=false --prerelease=false --latest
fi
echo "Released [$RELEASE_TAG](https://github.com/$GH_REPO/releases/tag/$RELEASE_TAG)" >> "$GITHUB_STEP_SUMMARY"
