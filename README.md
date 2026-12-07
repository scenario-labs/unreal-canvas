# Scenario for Unreal Canvas

Scenario comes with Unreal Canvas 1.2 and later, the canvas Epic ships with
Unreal Engine 5.9. You do not need this extension to use Scenario there:

- *Settings ▸ Providers ▸ Add provider ▸ Scenario* signs in with your Scenario
  account;
- *Browse models…*, in any Model menu, lists Scenario's whole catalog, and its
  models run on that sign-in;
- *Library*, location *Scenario*, shows your Scenario library and the credits
  you have left, with a project picker.

One thing is missing: a Scenario run does not use the project you pick. It
always goes to your default Scenario team and project. This extension only
keeps the team and project you pick, in its storage as `projectId`, ready for
Unreal Canvas to send with each run. Until Unreal Canvas does, it changes
nothing about where runs go.

**When Unreal Canvas sends the picked project with each Scenario run, this
extension has no use left, and we will retire it.**

It runs no code in Unreal Canvas: a sign-in profile and a panel page.

## Install

Unreal Canvas installs from a git repository with your computer's git, so
install [Git](https://git-scm.com/downloads) first if you don't have it.

1. In Unreal Canvas, open *Settings ▸ Extensions ▸ Install ▾ ▸ From a git
   repository*, enter `https://github.com/scenario-labs/unreal-canvas` and
   install. Leave the tag empty to get the newest release.
2. Press *Allow* on the Scenario row.
3. In *Settings ▸ Providers*, press *Sign in* on *Scenario panel*, under
   *Other connections*. Your browser opens Scenario's sign-in page.
4. Open the Scenario panel from the left rail and pick your team and project.

## Files

| Path | What |
| --- | --- |
| `extension.json` | The manifest: what the panel asks for and why, the host it reads, the sign-in it reads with, the panel |
| `schemas/auth/account.json` | *Scenario panel*, the sign-in the panel reads with (OAuth authorization code with PKCE, public client, port 38919) |
| `panel/` | The Scenario panel: the team and project picker |

`panel/unrealcanvas-bridge.js` is Unreal Canvas's bridge script, which every
extension page loads. It is Epic's file, copied unchanged from Unreal Canvas,
and this repository's license does not cover it.

`tools/` and `docs/` hold this repository's checks, build and design notes
([docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)). A git install copies them too,
but Unreal Canvas only reads what `extension.json` names.

## Development

The repository's root is the extension: the files at the top are the ones
Unreal Canvas loads.

```sh
python3 tools/canvas.py check                   # the rules Unreal Canvas loads an extension by
python3 -m unittest discover -s tools/tests     # the checks and the build
node --test tools/tests/*.test.js               # the panel's rules
```

To try a change, `python3 tools/canvas.py build --out <dir>` and copy
`<dir>/scenario.canvas` into Unreal Canvas's drafts folder
(`%APPDATA%\com.epicgames.unrealcanvas\extensions-dev\` on Windows). A draft
reloads on each save; a sign-in added while the app runs needs one restart.
`--env FILE.json` points the build at another Scenario environment (`{"api",
"issuer", "clientId", "hosts"}`); keep such files out of the repository.
`--zip` also writes the package that *Install ▾ ▸ From a package file* takes.

To release, raise `version` in `extension.json`, merge to `main`, then tag that
commit `v<version>` and push the tag. *Check for updates* finds it.

## Support

[help.scenario.com](https://help.scenario.com)

## License

MIT, see [LICENSE](LICENSE), except `panel/unrealcanvas-bridge.js`.
