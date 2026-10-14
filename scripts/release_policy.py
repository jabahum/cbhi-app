#!/usr/bin/env python3
"""A final release requires a merged release/vX.Y.Z PR that changes VERSION."""
import argparse
import json
import subprocess
from pathlib import Path
from release_version import parse


def final_version(pulls, repository, commit, version, version_changed):
    for pull in pulls:
        base = pull.get("base", {})
        branch = pull.get("head", {}).get("ref", "")
        if not (pull.get("merged_at") and pull.get("merge_commit_sha") == commit and
                base.get("ref") == "main" and
                base.get("repo", {}).get("full_name", "").lower() == repository.lower() and
                branch.startswith("release/")):
            continue
        if not version_changed or parse(version) is None or branch != f"release/{version}":
            raise ValueError("merged release PR must change VERSION to the version in its release/vX.Y.Z branch name")
        return version
    return ""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pulls-file", required=True)
    parser.add_argument("--repo", required=True)
    parser.add_argument("--commit", required=True)
    args = parser.parse_args()
    version_file = Path("VERSION")
    version = version_file.read_text().strip() if version_file.exists() else ""
    changed = subprocess.run(["git", "diff", "--quiet", f"{args.commit}^", args.commit,
                              "--", "VERSION"], check=False).returncode
    if changed not in {0, 1}:
        parser.error("could not determine whether the merge changes VERSION")
    try:
        result = final_version(json.loads(Path(args.pulls_file).read_text()), args.repo,
                               args.commit, version, changed == 1)
    except ValueError as error:
        parser.error(str(error))
    if result:
        print(result)


if __name__ == "__main__":
    main()
