#!/usr/bin/env python3
"""Select final or numbered release-candidate versions without moving tags."""
import argparse
import os
import re
import subprocess

VERSION = re.compile(r"v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\Z")
RC = re.compile(r"(v(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*))-rc\.([1-9][0-9]*)\Z")


def parse(tag):
    match = VERSION.fullmatch(tag)
    return tuple(map(int, match.groups())) if match else None


def select_version(tags, same_commit, bump="patch", requested=""):
    if bump not in {"patch", "minor", "major"}:
        raise ValueError("bump must be patch, minor, or major")
    versions = {tag: parse(tag) for tag in tags if parse(tag) is not None}
    if requested:
        version = parse(requested)
        if version is None:
            raise ValueError("version must be a stable tag such as v1.2.3")
        if requested in tags:
            if requested in same_commit:
                return requested
            raise ValueError("requested tag already belongs to a different commit")
        if versions and version <= max(versions.values()):
            raise ValueError("new version must be greater than existing stable versions")
        return requested
    existing = [tag for tag in same_commit if tag in versions]
    if existing:
        return max(existing, key=versions.get)
    if not versions:
        return "v1.0.0" if bump == "major" else "v0.1.0"
    major, minor, patch = max(versions.values())
    if bump == "major":
        major, minor, patch = major + 1, 0, 0
    elif bump == "minor":
        minor, patch = minor + 1, 0
    else:
        patch += 1
    return f"v{major}.{minor}.{patch}"


def select_prerelease(tags, same_commit, bump="patch", requested=""):
    base = select_version(tags, [], bump, requested)
    candidates = {tag: int(match.group(2)) for tag in tags
                  if (match := RC.fullmatch(tag)) and match.group(1) == base}
    existing = [tag for tag in same_commit if tag in candidates]
    if existing:
        return max(existing, key=candidates.get)
    return f"{base}-rc.{max(candidates.values(), default=0) + 1}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--commit", required=True)
    parser.add_argument("--bump", default="patch")
    parser.add_argument("--version", default="")
    parser.add_argument("--new-release", action="store_true")
    parser.add_argument("--prerelease", action="store_true")
    args = parser.parse_args()
    def git(*arguments):
        return subprocess.check_output(["git", *arguments], text=True).strip().splitlines()
    repository_tags = git("tag", "--list")
    tags = list(set(repository_tags + os.environ.get("RESERVED_RELEASE_TAGS", "").splitlines()))
    # Peeling tags also supports annotated tags created outside the pipeline.
    same_commit = [tag for tag in repository_tags if (parse(tag) is not None or RC.fullmatch(tag)) and
                   git("rev-parse", f"refs/tags/{tag}^{{commit}}") == [args.commit]]
    if args.new_release and not args.version:
        same_commit = []
    try:
        select = select_prerelease if args.prerelease else select_version
        tag = select(tags, same_commit, args.bump, args.version)
    except ValueError as error:
        parser.error(str(error))
    print(f"tag={tag}")


if __name__ == "__main__":
    main()
