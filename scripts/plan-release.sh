#!/usr/bin/env bash
set -euo pipefail
: "${GH_REPO:?}" "${GITHUB_SHA:?}" "${GITHUB_RUN_ID:?}" "${GITHUB_OUTPUT:?}"
export RUN_MARKER="<!-- cbhi-release-run:$GITHUB_RUN_ID -->"
releases_file=$(mktemp)
pulls_file=$(mktemp)
trap 'rm -f "$releases_file" "$pulls_file"' EXIT
final_version=""
if [ "$GITHUB_EVENT_NAME" = push ]; then
  gh api "repos/$GH_REPO/commits/$GITHUB_SHA/pulls?per_page=100" > "$pulls_file"
  final_version=$(python3 scripts/release_policy.py --pulls-file "$pulls_file" --repo "$GH_REPO" --commit "$GITHUB_SHA")
fi
gh api --paginate --slurp "repos/$GH_REPO/releases?per_page=100" > "$releases_file"
export RELEASES_FILE="$releases_file"
export RESERVED_RELEASE_TAGS
RESERVED_RELEASE_TAGS=$(python3 - <<'PY'
import json, os
for page in json.load(open(os.environ['RELEASES_FILE'])):
    for release in page:
        print(release['tag_name'])
PY
)
tag=$(python3 - <<'PY'
import json, os
for page in json.load(open(os.environ['RELEASES_FILE'])):
    for release in page:
        if os.environ['RUN_MARKER'] in (release.get('body') or ''):
            print(release['tag_name'])
            raise SystemExit
PY
)
if [ -z "$tag" ]; then
  args=(--commit "$GITHUB_SHA" --bump "${BUMP:-patch}" --version "${VERSION:-}")
  if [ -n "$final_version" ]; then
    args=(--commit "$GITHUB_SHA" --version "$final_version")
  else
    args+=(--prerelease)
  fi
  if [ "$GITHUB_EVENT_NAME" = workflow_dispatch ]; then args+=(--new-release); fi
  selection=$(python3 scripts/release_version.py "${args[@]}")
  tag=${selection#tag=}
fi
echo "tag=$tag" >> "$GITHUB_OUTPUT"
prerelease=false
if [[ "$tag" == *-rc.* ]]; then prerelease=true; fi
echo "prerelease=$prerelease" >> "$GITHUB_OUTPUT"
draft=$(gh release view "$tag" --json isDraft --jq .isDraft 2>/dev/null || true)
if [ "$draft" = false ]; then
  echo "released=true" >> "$GITHUB_OUTPUT"
  echo "Release $tag already exists; keeping its images unchanged." >> "$GITHUB_STEP_SUMMARY"
else
  if [ -z "$draft" ]; then
    # A draft reserves the version for this run, but is never published before checks.
    gh release create "$tag" --draft --prerelease="$prerelease" --latest=false --target "$GITHUB_SHA" --title "$tag" --notes "$RUN_MARKER"
  fi
  echo "released=false" >> "$GITHUB_OUTPUT"
fi
