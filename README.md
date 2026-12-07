# Scenario for Unreal Canvas

What Unreal Canvas, the canvas Epic ships with Unreal Engine 5.9, does not do
with Scenario yet: pick the Scenario team and project to work in, send cards
to your Scenario library, and let agents reach that library. It needs Unreal
Canvas 1.2.0 or later.

Scenario itself comes with Unreal Canvas: in *Settings ▸ Providers*, *Add
provider ▸ Scenario* signs in with your Scenario account, *Browse models…* in
any Model menu lists Scenario's whole catalog, and *Library*, location
*Scenario*, shows your Scenario library and credits. The extension adds no
model and leaves all of that as Epic ships it.

It is also a working example of a codeless extension: no app code, only Unreal
Canvas's own building blocks (a sign-in profile, a panel page, commands in the
app's menus, agent tools, a skill and a help page).

## Install

Unreal Canvas installs from a git repository with your computer's git, so
install [Git](https://git-scm.com/downloads) first if you don't have it.

1. In Unreal Canvas, open *Settings ▸ Extensions ▸ Install ▾ ▸ From a git
   repository*.
2. Enter `https://github.com/scenario-labs/unreal-canvas` and install. Leave
   the tag empty to get the newest release.
3. Press *Allow* on the Scenario row. The row lists what the panel asks for
   and why.
4. In *Settings ▸ Providers*, press *Sign in* on *Scenario panel* (under
   *Other connections*). Your browser opens Scenario's sign-in page. There is
   no API key to paste.
5. Open the Scenario panel from the left rail and pick your team and project.
   Sending cards to Scenario asks the panel to sign in too.

*Check for updates* in *Settings ▸ Extensions* finds newer releases.

## What it adds

- **The Scenario panel** (left rail, and a button in the top bar):
  - the Scenario team and project to work in, kept for your next sessions.
    *Send to Scenario* and the agent tools use them. Model runs don't yet:
    Unreal Canvas's Scenario models run in your default Scenario team, in its
    default project ([docs/ARCHITECTURE.md](docs/ARCHITECTURE.md));
  - *Send to Scenario*, also on a card's right-click menu (*More*), on a
    selection and in the Viewer.
- **Tools for agents**: `search-library`, `add-to-canvas`,
  `send-to-scenario` and `credits`. The in-app assistant, Claude Code, Codex
  and MCP clients can reach your Scenario library through them. None of them
  spends credits.

## Files

| Path | What |
| --- | --- |
| `extension.json` | The manifest: capabilities with their reasons, outbound hosts, the sign-in the panel reads with, panel, commands, menus, agent tools |
| `schemas/auth/account.json` | *Scenario panel*, the sign-in the panel reads with (OAuth authorization code with PKCE, public client, port 38919) |
| `panel/` | The Scenario panel |
| `skills/`, `help/` | A skill and a help page the assistant can look up |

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
"issuer", "clientId", "app", "hosts"}`); keep such files out of the
repository. `--zip` also writes the package that *Install ▾ ▸ From a package
file* takes.

To release, raise `version` in `extension.json`, merge to `main`, then tag that
commit `v<version>` and push the tag. *Check for updates* finds it.

## Support

[help.scenario.com](https://help.scenario.com)

## License

MIT, see [LICENSE](LICENSE), except `panel/unrealcanvas-bridge.js`.
