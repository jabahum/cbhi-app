import copy
import unittest
from deployment_manifest import deployment_images


class DeploymentManifestTests(unittest.TestCase):
    def setUp(self):
        self.commit = "a" * 40
        self.manifest = {"version": "v1.2.3", "commit": self.commit, "prerelease": False, "images": {}}
        for service in ("backend", "frontend"):
            base = f"ghcr.io/mohuganda/cbhi-{service}"
            digest = "sha256:" + "b" * 64
            self.manifest["images"][service] = {
                "tag": f"{base}:v1.2.3", "digest": digest, "pinned": f"{base}@{digest}"}

    def validate(self, manifest=None, tag="v1.2.3", commit=None):
        return deployment_images(manifest or self.manifest, "mohuganda/cbhi", tag, commit or self.commit)

    def test_output_uses_only_verified_digests(self):
        override = self.validate()
        for service in ("backend", "frontend"):
            self.assertEqual(override["services"][service]["image"], self.manifest["images"][service]["pinned"])

    def test_legacy_final_manifest_is_supported(self):
        del self.manifest["prerelease"]
        self.validate()

    def test_prerelease_and_changed_identity_are_rejected(self):
        for field, value in [("prerelease", True), ("prerelease", "false"),
                             ("version", "v1.2.4"), ("commit", "c" * 40)]:
            manifest = copy.deepcopy(self.manifest)
            manifest[field] = value
            with self.subTest(field=field, value=value), self.assertRaises(ValueError):
                self.validate(manifest)
        with self.assertRaises(ValueError):
            self.validate(tag="v1.2.3-rc.1")

    def test_cross_repository_and_retagged_images_are_rejected(self):
        for field, value in [("tag", "ghcr.io/another/repo-backend:v1.2.3"),
                             ("digest", "sha256:invalid"), ("pinned", "ghcr.io/mohuganda/cbhi-backend:latest")]:
            manifest = copy.deepcopy(self.manifest)
            manifest["images"]["backend"][field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                self.validate(manifest)

    def test_both_service_images_are_required(self):
        del self.manifest["images"]["frontend"]
        with self.assertRaises(ValueError):
            self.validate()


if __name__ == "__main__":
    unittest.main()
