#!/usr/bin/env python3
# Copyright (c) 2026 Scenario Inc. Licensed under the MIT License.
"""The Scenario extension for Unreal Canvas (the root of this repository): checks and builds.

  check   the package follows the rules Unreal Canvas 1.2 loads extensions by,
          and this extension's own: no schema but the panel's sign-in, under
          the extension's id and never loaded as a plugin's; the files the
          manifest names; the bridge the panel loads; at most 8 outbound
          hosts. Stdlib only, so CI runs it.
  build   copies the package, without this repository's development files, into
          DIR/<id>, and can point the copy at another Scenario environment.
          --zip also writes DIR/<id>-<version>.zip, the form Install > From a
          package file takes.

Usage:
  python3 tools/canvas.py check
  python3 tools/canvas.py build --out DIR [--zip]
      [--env FILE.json] [--api URL] [--issuer URL] [--client-id ID] [--app URL] [--host NAME ...]

An --env file holds the same settings as JSON: {"api", "issuer", "clientId",
"app", "hosts": [...]}.
Keep files for internal environments out of the repository.
"""
import argparse
import json
import pathlib
import re
import shutil
import sys
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
PACKAGE = ROOT
BRIDGE = "panel/unrealcanvas-bridge.js"
# This repository's own files, which a build leaves out of the package. Dot
# paths go too: Unreal Canvas leaves them out of a release.
DEVELOPMENT = {"tools", "docs", "AGENTS.md", "CLAUDE.md", "__pycache__"}

PROD_API = "https://api.cloud.scenario.com/v1"
PROD_ISSUER = "https://clerk.scenario.com"
PROD_APP = "https://app.scenario.com"
DISCOVERY = "/.well-known/openid-configuration"

ID_RE = re.compile(r"^[a-z][a-z0-9]*(-[a-z0-9]+)*\.[a-z0-9]+(-[a-z0-9]+)*$")
CONTRIBUTION_ID_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
SCHEMA_ID_RE = re.compile(r"^[A-Za-z0-9._-]{1,128}$")
VERSION_RE = re.compile(r"^\d+\.\d+\.\d+$")
HOST_RE = re.compile(r"^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$")
PRIVATE_URL_RE = re.compile(r"https?://(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)")
MAX_HOSTS = 8
MENUS = {"app.toolbar", "canvas.insert", "canvas.pane", "card.context", "selection.context", "viewer.toolbar"}


def load_json(path, problems):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        problems.append(f"{path}: not valid JSON ({error})")
        return None


def rel(path, package):
    return path.relative_to(package).as_posix()


def walk_strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for item in value.values():
            yield from walk_strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from walk_strings(item)


def check(package=PACKAGE):
    """Every problem with the package, as `path: message` lines (empty when it is fine)."""
    problems = []
    manifest_path = package / "extension.json"
    manifest = load_json(manifest_path, problems)
    if not isinstance(manifest, dict):
        return problems or [f"{manifest_path}: missing"]

    ext_id = manifest.get("id", "")
    where = "extension.json"
    if manifest.get("manifestVersion") != 1:
        problems.append(f"{where}: manifestVersion must be 1")
    if not ID_RE.match(ext_id):
        problems.append(f"{where}: id '{ext_id}' is not publisher.name in lowercase words")
    if not VERSION_RE.match(str(manifest.get("version", ""))):
        problems.append(f"{where}: version must be major.minor.patch")
    for key in ("name", "description"):
        if not manifest.get(key):
            problems.append(f"{where}: {key} is missing")
    icon = manifest.get("icon")
    if icon and not (package / icon).is_file():
        problems.append(f"{where}: icon {icon} is not in the package")

    for capability in manifest.get("capabilities", []):
        if not str(capability.get("service", "")).startswith("unrealcanvas."):
            problems.append(f"{where}: capability {capability.get('service')} is not an unrealcanvas.<service>")
        if not capability.get("reason"):
            problems.append(f"{where}: capability {capability.get('service')} has no reason for the user to read")

    # Unreal Canvas sends the panel's reads with these sign-ins (from 1.2): each must be one of the package's.
    auth_ids = set()
    for path in sorted((package / "schemas" / "auth").glob("*.json")):
        data = load_json(path, [])  # the schemas check below reports a file it cannot read
        if isinstance(data, dict) and isinstance(data.get("id"), str):
            auth_ids.add(data["id"])
    for sign_in in (manifest.get("networking") or {}).get("readsWithSignIn", []):
        if sign_in not in auth_ids:
            problems.append(f"{where}: networking.readsWithSignIn names {sign_in}, which no schemas/auth file declares")
    hosts = (manifest.get("networking") or {}).get("outboundHosts", [])
    if len(hosts) > MAX_HOSTS:
        problems.append(f"{where}: {len(hosts)} outbound hosts, at most {MAX_HOSTS}")
    for host in hosts:
        if not HOST_RE.match(host):
            problems.append(f"{where}: outbound host '{host}' is not a host name")

    contributions = manifest.get("contributions") or {}
    # Epic installs by default only an extension that runs no app code: UI goes in the panel.
    if manifest.get("appCode") or contributions.get("cards"):
        problems.append(f"{where}: appCode and card types run app code, which rules out a default install")
    for kind in ("panels", "commands", "tools"):
        seen = set()
        for item in contributions.get(kind, []):
            cid = item.get("id", "")
            if not CONTRIBUTION_ID_RE.match(cid) or len(cid) > 40:
                problems.append(f"{where}: {kind} id '{cid}' must be lowercase words joined by hyphens, up to 40 characters")
            if cid in seen:
                problems.append(f"{where}: {kind} id '{cid}' is used twice")
            seen.add(cid)
    panel_ids = {p.get("id") for p in contributions.get("panels", [])}
    if panel_ids and not (package / BRIDGE).is_file():
        problems.append(f"{BRIDGE}: missing, and every page of a panel loads it (copy it from any Unreal Canvas draft)")
    for panel in contributions.get("panels", []):
        for key in ("entry", "icon"):
            if panel.get(key) and not (package / panel[key]).is_file():
                problems.append(f"{where}: panel {panel.get('id')} {key} {panel[key]} is not in the package")
    command_ids = {c.get("id") for c in contributions.get("commands", [])}
    for command in contributions.get("commands", []):
        run = command.get("run") or {}
        target = run.get("panel") or (run.get("message") or {}).get("panel")
        if target and target not in panel_ids:
            problems.append(f"{where}: command {command.get('id')} opens panel '{target}' that the extension does not add")
        if len(command.get("title", "")) > 80:
            problems.append(f"{where}: command {command.get('id')} title is longer than 80 characters")
    for menu, entries in (contributions.get("menus") or {}).items():
        if menu not in MENUS:
            problems.append(f"{where}: menu '{menu}' is not one the app has")
        for entry in entries:
            if entry.get("command") not in command_ids:
                problems.append(f"{where}: menu {menu} names command '{entry.get('command')}' that the extension does not add")
    for tool in contributions.get("tools", []):
        run = tool.get("run") or {}
        if run.get("panel") and run["panel"] not in panel_ids:
            problems.append(f"{where}: tool {tool.get('id')} runs in panel '{run['panel']}' that the extension does not add")
        if not tool.get("description") or not isinstance(tool.get("inputSchema"), dict):
            problems.append(f"{where}: tool {tool.get('id')} needs a description and an inputSchema")

    # Schemas: only the sign-in the panel reads with. Scenario's models, provider, uploads and
    # downloads are Unreal Canvas's own. Loaded as a plugin's, an extension's schemas could take
    # their place, and Epic installs by default only an extension that adds.
    if (manifest.get("schemas") or {}).get("loadAs"):
        problems.append(f"{where}: schemas.loadAs would let the extension replace Unreal Canvas's own schemas; it only adds")
    schemas = package / "schemas"
    for path in sorted(schemas.rglob("*.json")) if schemas.is_dir() else []:
        name = rel(path, package)
        if path.parent != schemas / "auth":
            problems.append(f"{name}: the extension brings only its sign-in (schemas/auth); Scenario's models are Unreal Canvas's own")
            continue
        data = load_json(path, problems)
        if not isinstance(data, dict):
            continue
        if data.get("kind") != "auth":
            problems.append(f"{name}: kind is '{data.get('kind')}', schemas/auth holds 'auth'")
        for key in ("id", "scheme", "credentialKey"):
            if key not in data:
                problems.append(f"{name}: {key} is missing")
        sid = str(data.get("id", ""))
        if not SCHEMA_ID_RE.match(sid) or not sid.startswith(ext_id + "."):
            problems.append(f"{name}: id '{sid}' must start with '{ext_id}.'")
        if not str(data.get("credentialKey", "")).startswith(ext_id + "."):
            problems.append(f"{name}: credentialKey must start with '{ext_id}.'")
        for forbidden in ("order", "defaults", "group", "usagePolicy", "routes", "legacyCredentialNames", "signIn"):
            if forbidden in data:
                problems.append(f"{name}: an extension's sign-in may not set {forbidden}")
        oauth = data.get("oauth") or {}
        if data.get("scheme") == "oauth2-authcode-pkce":
            if not oauth.get("discoveryUrl") or not (oauth.get("clientId") or oauth.get("clientRegistration") == "public"):
                problems.append(f"{name}: a sign-in needs oauth.discoveryUrl and a public clientId")
            if "clientSecret" in oauth:
                problems.append(f"{name}: a sign-in profile never holds a client secret")
        for text in walk_strings(data):
            if PRIVATE_URL_RE.match(text):
                problems.append(f"{name}: names an address on this computer or a private network ({text})")
            elif text.startswith("http://"):
                problems.append(f"{name}: plain http address {text}")
    return problems


def environment(args):
    env = {}
    if args.env:
        env.update(json.loads(pathlib.Path(args.env).read_text(encoding="utf-8")))
    for key, value in (("api", args.api), ("issuer", args.issuer), ("clientId", args.client_id), ("app", args.app)):
        if value:
            env[key] = value.rstrip("/")
    if args.host:
        env["hosts"] = list(args.host)
    return env


def origin(url):
    return "/".join(url.split("/")[:3])


def retarget(out, env):
    """Points a built copy at another Scenario environment."""
    replacements = []
    if env.get("api"):
        replacements.append((PROD_API, env["api"]))
        # The sign-in's proxyOrigins names the API's origin alone.
        replacements.append((origin(PROD_API), origin(env["api"])))
    if env.get("issuer"):
        replacements.append((PROD_ISSUER + DISCOVERY, env["issuer"] + DISCOVERY))
        replacements.append((PROD_ISSUER, env["issuer"]))
    if env.get("app"):
        replacements.append((PROD_APP, env["app"]))
    for path in list((out / "schemas").rglob("*.json")) + [out / "panel" / "config.js"]:
        text = path.read_text(encoding="utf-8")
        for old, new in replacements:
            text = text.replace(old, new)
        path.write_text(text, encoding="utf-8")
    if env.get("clientId"):
        for path in (out / "schemas" / "auth").glob("*.json"):
            data = json.loads(path.read_text(encoding="utf-8"))
            if "oauth" in data:
                data["oauth"]["clientId"] = env["clientId"]
                path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
        config = out / "panel" / "config.js"
        config.write_text(re.sub(r"clientId: '[^']*'", f"clientId: '{env['clientId']}'", config.read_text(encoding="utf-8")), encoding="utf-8")
    if env.get("hosts"):
        manifest_path = out / "extension.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        manifest.setdefault("networking", {})["outboundHosts"] = env["hosts"]
        manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


def development_files(package):
    """What a build of `package` leaves out: dot paths everywhere, this repository's own files at its root."""
    root = pathlib.Path(package).resolve()

    def ignore(directory, names):
        top = pathlib.Path(directory).resolve() == root
        return [n for n in names if n.startswith(".") or n in {"__pycache__", "node_modules"} or (top and n in DEVELOPMENT)]
    return ignore


def build(out_dir, env=None, make_zip=False, package=PACKAGE):
    """Copies the package to out_dir/<id>; returns that folder (and the zip when asked)."""
    manifest = json.loads((package / "extension.json").read_text(encoding="utf-8"))
    out = pathlib.Path(out_dir) / manifest["id"]
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(package, out, ignore=development_files(package))
    if env:
        retarget(out, env)
    archive = None
    if make_zip:
        archive = pathlib.Path(out_dir) / f"{manifest['id']}-{manifest['version']}.zip"
        with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as zf:
            for path in sorted(out.rglob("*")):
                if path.is_file():
                    zf.write(path, path.relative_to(out).as_posix())
    return out, archive


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("check")
    b = sub.add_parser("build")
    b.add_argument("--out", required=True)
    b.add_argument("--zip", action="store_true")
    b.add_argument("--env")
    b.add_argument("--api")
    b.add_argument("--issuer")
    b.add_argument("--client-id")
    b.add_argument("--app")
    b.add_argument("--host", action="append")
    args = parser.parse_args(argv)

    if args.command == "check":
        problems = check()
        for problem in problems:
            print(problem)
        print("scenario.canvas: " + ("ok" if not problems else f"{len(problems)} problem(s)"))
        return 1 if problems else 0
    problems = check()
    if problems:
        print("\n".join(problems))
        return 1
    out, archive = build(args.out, environment(args), args.zip)
    print(out)
    if archive:
        print(archive)
    return 0


if __name__ == "__main__":
    sys.exit(main())
