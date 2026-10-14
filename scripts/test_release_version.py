import unittest
from release_version import select_version, select_prerelease
from release_policy import final_version


class ReleaseVersionTests(unittest.TestCase):
    def test_first_release(self):
        self.assertEqual(select_version([], []), "v0.1.0")
        self.assertEqual(select_version([], [], "major"), "v1.0.0")

    def test_numeric_order_and_bumps(self):
        tags = ["v1.9.0", "v1.10.3", "v2.0.0-rc.1", "unrelated"]
        for bump, expected in [("patch", "v1.10.4"), ("minor", "v1.11.0"), ("major", "v2.0.0")]:
            self.assertEqual(select_version(tags, [], bump), expected)

    def test_rerun_keeps_existing_commit_version(self):
        self.assertEqual(select_version(["v0.1.0", "v0.1.1"], ["v0.1.0"]), "v0.1.0")
        self.assertEqual(select_version(["v1.0.0"], ["v1.0.0"], requested="v1.0.0"), "v1.0.0")

    def test_exact_version(self):
        self.assertEqual(select_version(["v0.1.0"], [], requested="v1.0.0"), "v1.0.0")

    def test_rejects_collision_regression_and_invalid_versions(self):
        for tag in ["v1.0.0", "v0.9.0", "1.1.0", "v01.1.0", "v1.1.0-rc.1", "v1.1.0\n", "$(command)"]:
            with self.subTest(tag=tag), self.assertRaises(ValueError):
                select_version(["v1.0.0"], [], requested=tag)

    def test_candidates_increment_without_advancing_final_base(self):
        self.assertEqual(select_prerelease([], []), "v0.1.0-rc.1")
        tags = ["v0.1.1", "v0.1.2-rc.9", "v0.1.2-rc.10"]
        self.assertEqual(select_prerelease(tags, []), "v0.1.2-rc.11")
        self.assertEqual(select_prerelease(tags, ["v0.1.2-rc.9"]), "v0.1.2-rc.9")

    def test_candidate_manual_bumps_and_final_promotion(self):
        tags = ["v0.1.1", "v0.1.2-rc.1"]
        self.assertEqual(select_prerelease(tags, [], "minor"), "v0.2.0-rc.1")
        self.assertEqual(select_prerelease(tags, [], requested="v1.0.0"), "v1.0.0-rc.1")
        self.assertEqual(select_version(tags, [], requested="v0.1.2"), "v0.1.2")
        self.assertEqual(select_prerelease(tags + ["v0.1.2"], []), "v0.1.3-rc.1")
        with self.assertRaises(ValueError):
            select_prerelease(tags, [], requested="v0.1.1")


class ReleasePolicyTests(unittest.TestCase):
    def pull(self, **overrides):
        result = {"merged_at": "2026-10-14", "merge_commit_sha": "commit",
                  "head": {"ref": "release/v0.1.2"},
                  "base": {"ref": "main", "repo": {"full_name": "mohuganda/cbhi"}}}
        result.update(overrides)
        return result

    def test_merged_release_pr_selects_final(self):
        self.assertEqual(final_version([self.pull()], "mohuganda/cbhi", "commit", "v0.1.2", True), "v0.1.2")

    def test_other_pushes_and_unmerged_prs_stay_prereleases(self):
        for pulls in [[], [self.pull(merged_at=None)], [self.pull(merge_commit_sha="another")],
                      [self.pull(head={"ref": "feature/change"})],
                      [self.pull(base={"ref": "other", "repo": {"full_name": "mohuganda/cbhi"}})]]:
            self.assertEqual(final_version(pulls, "mohuganda/cbhi", "commit", "v0.1.2", True), "")

    def test_release_branch_cannot_finalize_wrong_or_unchanged_version(self):
        for version, changed in [("v0.1.3", True), ("v0.1.2", False), ("v0.1.2-rc.1", True)]:
            with self.assertRaises(ValueError):
                final_version([self.pull()], "mohuganda/cbhi", "commit", version, changed)


if __name__ == "__main__":
    unittest.main()
