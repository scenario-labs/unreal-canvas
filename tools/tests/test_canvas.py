# Copyright (c) 2026 Scenario Inc. Licensed under the MIT License.
"""Tests of tools/canvas.py: the Unreal Canvas extension's checks and builds."""
import json
import pathlib
import shutil
import sys
import tempfile
import unittest
import zipfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import canvas  # noqa: E402


SAMPLE = "schemas/services/sample.json"
SAMPLE_SERVICE = {
    "kind": "service", "id": "scenario.canvas.sample", "label": "Sample", "category": "image-generator",
    "capabilities": ["txt2img"], "auth": "scenario.canvas.account", "provider": "scenario",
    "outputMediaRequirements": {"image": "provider-asset-id:scenario-basic"},
    "transport": {
        "kind": "rest-poll",
        "submit": {"url": "https://api.cloud.scenario.com/v1/generate/custom/model_sample", "method": "POST",
                   "body": {"prompt": "{{params.prompt}}"}},
        "poll": {"url": "https://api.cloud.scenario.com/v1/jobs/{{submit.job.jobId}}", "intervalMs": 3000,
                 "terminalSuccess": "job.status == 'success'", "terminalFailure": "job.status == 'failure'"},
        "outputs": {"image": "job.metadata.assetIds.0"},
    },
    "version": 1,
}


class CanvasPackageTest(unittest.TestCase):
    def setUp(self):
        self.tmp = pathlib.Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp)
        self.package = self.tmp / "scenario.canvas"
        shutil.copytree(canvas.PACKAGE, self.package, ignore=canvas.development_files(canvas.PACKAGE))
        # The package ships no model of its own (the catalog brings them): one to test the rules on.
        (self.package / "schemas" / "services").mkdir(parents=True, exist_ok=True)
        (self.package / SAMPLE).write_text(json.dumps(SAMPLE_SERVICE, indent=2), encoding="utf-8")

    def edit(self, relative, change):
        path = self.package / relative
        data = json.loads(path.read_text(encoding="utf-8"))
        change(data)
        path.write_text(json.dumps(data, indent=2), encoding="utf-8")

    def problems(self):
        return "\n".join(canvas.check(self.package))

    def test_the_shipped_package_is_valid(self):
        self.assertEqual(canvas.check(canvas.PACKAGE), [])

    def test_ids_must_sit_under_the_extension_id(self):
        self.edit("extension.json", lambda d: d.pop("schemas"))  # an extension's rules
        self.edit(SAMPLE, lambda d: d.update(id="gpt-image"))
        self.assertIn("must start with 'scenario.canvas.'", self.problems())

    def test_a_service_may_only_name_the_extension_own_sign_in(self):
        self.edit("extension.json", lambda d: d.pop("schemas"))  # an extension's rules
        self.edit(SAMPLE, lambda d: d.update(auth="fal-key"))
        self.assertIn("names sign-in 'fal-key'", self.problems())

    def test_every_output_format_needs_a_download(self):
        self.edit(SAMPLE, lambda d: d.update(outputMediaRequirements={"mesh": "scenario-asset:usd"}))
        self.assertIn("no schemas/media-out file", self.problems())

    def test_a_sign_in_never_holds_a_secret(self):
        self.edit("schemas/auth/account.json", lambda d: d["oauth"].update(clientSecret="x"))
        self.assertIn("never holds a client secret", self.problems())

    def test_an_installed_copy_may_not_call_this_computer(self):
        self.edit(SAMPLE, lambda d: d["transport"]["submit"].update(url="http://127.0.0.1:8188/run"))
        self.assertIn("address on this computer", self.problems())

    def test_at_most_eight_outbound_hosts(self):
        self.edit("extension.json", lambda d: d["networking"].update(outboundHosts=[f"h{i}.example.com" for i in range(9)]))
        self.assertIn("at most 8", self.problems())

    def test_menus_name_commands_the_extension_adds(self):
        self.edit("extension.json", lambda d: d["contributions"]["menus"]["app.toolbar"].append({"command": "nope"}))
        self.assertIn("names command 'nope'", self.problems())

    def test_a_build_keeps_the_bridge_and_can_point_at_another_environment(self):
        env = {"api": "https://api.test.example.com/v1", "issuer": "https://id.test.example.com", "clientId": "client-test",
               "app": "https://app.test.example.com", "hosts": ["*.test.example.com"]}
        out, archive = canvas.build(self.tmp / "out", env, make_zip=True, package=self.package)
        self.assertTrue((out / "panel" / "unrealcanvas-bridge.js").is_file())
        account = json.loads((out / "schemas" / "auth" / "account.json").read_text(encoding="utf-8"))
        self.assertEqual(account["oauth"]["clientId"], "client-test")
        self.assertEqual(account["oauth"]["discoveryUrl"], "https://id.test.example.com/.well-known/openid-configuration")
        service = (out / SAMPLE).read_text(encoding="utf-8")
        self.assertIn("https://api.test.example.com/v1/generate/custom/", service)
        self.assertNotIn("api.cloud.scenario.com", service)
        config = (out / "panel" / "config.js").read_text(encoding="utf-8")
        self.assertIn("clientId: 'client-test'", config)
        self.assertIn("app: 'https://app.test.example.com'", config)
        manifest = json.loads((out / "extension.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["networking"]["outboundHosts"], ["*.test.example.com"])
        self.assertEqual(archive.name, f"scenario.canvas-{manifest['version']}.zip")
        with zipfile.ZipFile(archive) as zf:
            self.assertIn("extension.json", zf.namelist())
            self.assertIn("panel/unrealcanvas-bridge.js", zf.namelist())

    def test_reads_with_sign_in_must_name_a_sign_in_of_the_package(self):
        manifest = json.loads((self.package / "extension.json").read_text(encoding="utf-8"))
        manifest["networking"]["readsWithSignIn"] = ["someone.else"]
        (self.package / "extension.json").write_text(json.dumps(manifest), encoding="utf-8")
        self.assertIn("readsWithSignIn names someone.else", self.problems())

    def test_loading_as_a_plugin_allows_built_in_ids_and_order(self):
        self.assertIn('"id": "scenario"', (self.package / "schemas" / "providers" / "scenario.json").read_text(encoding="utf-8"))
        self.assertEqual(self.problems(), "")
        self.edit("extension.json", lambda d: d.pop("schemas"))
        problems = self.problems()
        self.assertIn("id 'scenario' must start with 'scenario.canvas.'", problems)
        self.assertIn("may not set order", problems)

    def test_the_panel_needs_the_bridge(self):
        (self.package / canvas.BRIDGE).unlink()
        self.assertIn("unrealcanvas-bridge.js: missing", self.problems())

    def test_a_build_leaves_the_repository_files_out(self):
        for relative in ("tools/canvas.py", "docs/ARCHITECTURE.md", "AGENTS.md", ".github/workflows/ci.yml", "panel/.DS_Store"):
            path = self.package / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("x", encoding="utf-8")
        out, _ = canvas.build(self.tmp / "out", package=self.package)
        for relative in ("tools", "docs", "AGENTS.md", ".github", "panel/.DS_Store"):
            self.assertFalse((out / relative).exists(), relative)
        for relative in ("extension.json", "README.md", "LICENSE", "panel/index.html", "skills/scenario-in-canvas/SKILL.md"):
            self.assertTrue((out / relative).is_file(), relative)


if __name__ == "__main__":
    unittest.main()
