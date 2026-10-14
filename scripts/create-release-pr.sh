#!/usr/bin/env bash
set -euo pipefail
repository="${REPO:-mohuganda/cbhi}"
release_file=$(mktemp)
body_file=$(mktemp)
trap 'rm -f "$release_file" "$body_file"' EXIT
gh api --paginate --slurp "repos/$repository/releases?per_page=100" > "$release_file"
version=$(python3 - "$release_file" "${BUMP:-patch}" "${VERSION:-}" <<'PY'
import json, sys
sys.path.insert(0, 'scripts')
from release_version import select_version
tags = [release['tag_name'] for page in json.load(open(sys.argv[1])) for release in page]
print(select_version(tags, [], sys.argv[2], sys.argv[3]))
PY
)
branch="release/$version"
base_sha=$(gh api "repos/$repository/git/ref/heads/main" --jq .object.sha)
if ! gh api "repos/$repository/git/ref/heads/$branch" >/dev/null 2>&1; then
  gh api "repos/$repository/git/refs" -f ref="refs/heads/$branch" -f sha="$base_sha" >/dev/null
fi
file_sha=$(gh api "repos/$repository/contents/VERSION?ref=$branch" --jq .sha)
current=$(gh api "repos/$repository/contents/VERSION?ref=$branch" --jq .content | python3 -c 'import base64,sys; print(base64.b64decode(sys.stdin.read()).decode().strip())')
if [ "$current" != "$version" ]; then
  content=$(printf '%s\n' "$version" | python3 -c 'import base64,sys; print(base64.b64encode(sys.stdin.buffer.read()).decode())')
  gh api --method PUT "repos/$repository/contents/VERSION" \
    -f message="Release $version" -f content="$content" -f sha="$file_sha" -f branch="$branch" >/dev/null
fi
cat > "$body_file" <<EOF
Release $version from main by updating the final version marker.

Review the candidate images and PR checks before merging. Merging this PR will
validate the merge commit, publish both final GHCR images, and create the final
GitHub release. Ordinary main pushes and manual release runs remain prereleases.

Candidate releases: https://github.com/$repository/releases
EOF
existing=$(gh pr list --repo "$repository" --head "$branch" --base main --state open --json url --jq '.[0].url // empty')
if [ -n "$existing" ]; then
  printf '%s\n' "$existing"
else
  gh pr create --repo "$repository" --base main --head "$branch" --title "Release $version" --body-file "$body_file"
fi
