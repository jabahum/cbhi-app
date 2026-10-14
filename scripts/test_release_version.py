import unittest
from release_version import select_version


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


if __name__ == "__main__":
    unittest.main()
