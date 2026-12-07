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


ACCOUNT = "schemas/auth/account.json"


class CanvasPackageTest(unittest.TestCase):
    def setUp(self):
        self.tmp = pathlib.Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp)
        self.package = self.tmp / "scenario.canvas"
        shutil.copytree(canvas.PACKAGE, self.package, ignore=canvas.development_files(canvas.PACKAGE))

    def edit(self, relative, change):
        path = self.package / relative
        data = json.loads(path.read_text(encoding="utf-8"))
        change(data)
        path.write_text(json.dumps(data, indent=2), encoding="utf-8")

    def problems(self):
        return "\n".join(canvas.check(self.package))

    def test_the_shipped_package_is_valid(self):
        self.assertEqual(canvas.check(canvas.PACKAGE), [])

    def test_the_extension_brings_no_model_or_provider(self):
        # Scenario's models are Unreal Canvas's own: a provider of the extension's would duplicate or replace them.
        (self.package / "schemas" / "providers").mkdir(parents=True)
        (self.package / "schemas" / "providers" / "scenario.json").write_text(
            json.dumps({"kind": "provider", "id": "scenario", "displayName": "Scenario"}), encoding="utf-8")
        self.assertIn("brings only its sign-in", self.problems())

    def test_schemas_never_load_as_a_plugin(self):
        self.edit("extension.json", lambda d: d.update(schemas={"loadAs": "plugin"}))
        self.assertIn("schemas.loadAs", self.problems())

    def test_no_app_code(self):
        self.edit("extension.json", lambda d: d.update(appCode="code/main.js"))
        self.assertIn("rules out a default install", self.problems())

    def test_the_sign_in_sits_under_the_extension_id(self):
        self.edit(ACCOUNT, lambda d: d.update(id="scenario-account", credentialKey="scenario-account"))
        problems = self.problems()
        self.assertIn("id 'scenario-account' must start with 'scenario.canvas.'", problems)
        self.assertIn("credentialKey must start with 'scenario.canvas.'", problems)

    def test_an_unreadable_sign_in_is_a_problem_not_a_crash(self):
        (self.package / ACCOUNT).write_text("{", encoding="utf-8")
        self.assertIn("account.json: not valid JSON", self.problems())

    def test_a_sign_in_never_holds_a_secret(self):
        self.edit(ACCOUNT, lambda d: d["oauth"].update(clientSecret="x"))
        self.assertIn("never holds a client secret", self.problems())

    def test_a_sign_in_may_not_call_this_computer(self):
        self.edit(ACCOUNT, lambda d: d["oauth"].update(discoveryUrl="http://127.0.0.1:8080/.well-known/openid-configuration"))
        self.assertIn("address on this computer", self.problems())

    def test_at_most_eight_outbound_hosts(self):
        self.edit("extension.json", lambda d: d["networking"].update(outboundHosts=[f"h{i}.example.com" for i in range(9)]))
        self.assertIn("at most 8", self.problems())

    def test_menus_name_commands_the_extension_adds(self):
        self.edit("extension.json", lambda d: d["contributions"].update(menus={"app.toolbar": [{"command": "nope"}]}))
        self.assertIn("names command 'nope'", self.problems())

    def test_every_sign_in_is_one_the_panel_reads_with(self):
        account = json.loads((self.package / ACCOUNT).read_text(encoding="utf-8"))
        account.update(id="scenario.canvas.other", credentialKey="scenario.canvas.other")
        (self.package / "schemas" / "auth" / "other.json").write_text(json.dumps(account), encoding="utf-8")
        self.assertIn("sign-in scenario.canvas.other is not one the panel reads with", self.problems())

    def test_reads_with_sign_in_must_name_a_sign_in_of_the_package(self):
        self.edit("extension.json", lambda d: d["networking"].update(readsWithSignIn=["scenario-account"]))
        self.assertIn("readsWithSignIn names scenario-account", self.problems())

    def test_the_panel_needs_the_bridge(self):
        (self.package / canvas.BRIDGE).unlink()
        self.assertIn("unrealcanvas-bridge.js: missing", self.problems())

    def test_a_build_keeps_the_bridge_and_can_point_at_another_environment(self):
        env = {"api": "https://api.test.example.com/v1", "issuer": "https://id.test.example.com", "clientId": "client-test",
               "hosts": ["*.test.example.com"]}
        out, archive = canvas.build(self.tmp / "out", env, make_zip=True, package=self.package)
        self.assertTrue((out / "panel" / "unrealcanvas-bridge.js").is_file())
        account = json.loads((out / ACCOUNT).read_text(encoding="utf-8"))
        self.assertEqual(account["oauth"]["clientId"], "client-test")
        self.assertEqual(account["oauth"]["discoveryUrl"], "https://id.test.example.com/.well-known/openid-configuration")
        self.assertEqual(account["proxyOrigins"], ["https://api.test.example.com"])
        config = (out / "panel" / "config.js").read_text(encoding="utf-8")
        self.assertIn("api: 'https://api.test.example.com/v1'", config)
        manifest = json.loads((out / "extension.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["networking"]["outboundHosts"], ["*.test.example.com"])
        self.assertEqual(archive.name, f"scenario.canvas-{manifest['version']}.zip")
        with zipfile.ZipFile(archive) as zf:
            self.assertIn("extension.json", zf.namelist())
            self.assertIn("panel/unrealcanvas-bridge.js", zf.namelist())

    def test_a_build_leaves_the_repository_files_out(self):
        for relative in ("tools/canvas.py", "docs/ARCHITECTURE.md", "AGENTS.md", ".github/workflows/ci.yml", "panel/.DS_Store"):
            path = self.package / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("x", encoding="utf-8")
        out, _ = canvas.build(self.tmp / "out", package=self.package)
        for relative in ("tools", "docs", "AGENTS.md", ".github", "panel/.DS_Store"):
            self.assertFalse((out / relative).exists(), relative)
        for relative in ("extension.json", "README.md", "LICENSE", "panel/index.html", "schemas/auth/account.json"):
            self.assertTrue((out / relative).is_file(), relative)


if __name__ == "__main__":
    unittest.main()
