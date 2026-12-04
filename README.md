# Scenario for Unreal Canvas

Every Scenario model in Unreal Canvas, the canvas Epic ships with Unreal Engine
5.9, signed in with your Scenario account: images, video, 3D and audio, from
Unreal Canvas's own prompt bar, Model menu and cards. It needs Unreal Canvas
0.24.0 or later.

## Install

Unreal Canvas installs from a git repository with your computer's git, so
install [Git](https://git-scm.com/downloads) first if you don't have it.

1. In Unreal Canvas, open *Settings ▸ Extensions ▸ Install ▾ ▸ From a git
   repository*.
2. Enter `https://github.com/scenario-labs/unreal-canvas` and install. Leave
   the tag empty to get the newest release.
3. Press *Allow* on the Scenario row. The row lists what it allows: Scenario's
   models load in place of Unreal Canvas's built-in Scenario provider, and the
   extension adds the Scenario Project card.
4. In *Settings ▸ Model providers*, press *Restart Unreal Canvas* on
   *Scenario account*: a sign-in added while the app runs needs one restart.
5. Press *Sign in* on *Scenario account*. Your browser opens Scenario's
   sign-in page. There is no API key to paste.
6. Open the Scenario panel from the left rail and sign in there too: a panel
   cannot use the app's sign-in yet.

*Check for updates* in *Settings ▸ Extensions* finds newer releases.

## What it adds

- **Every Scenario model, signed in.** In the Model menu of the prompt bar or
  of a card, *Browse models…* (also in *Settings ▸ Model catalog*) lists
  Scenario's whole public catalog, live, by kind: images, video, 3D, audio and
  rigging. One pick adds a model to the Model menu, and it runs on your
  Scenario account: Unreal Canvas makes the calls, keeps the sign-in in your
  system's credential store and asks before a run spends. Unreal Canvas's own
  pre-added Scenario models still use a Scenario API key.
- **The Scenario Project card** (*Insert ▸ Scenario Project*): pick the
  Scenario team and project to work in. Unreal Canvas keeps the pick for your
  next cards and sessions. Sending it with each run needs a change in Unreal
  Canvas ([docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)); until then a run
  spends the credits of your first Scenario team, in its default project.
- **The Scenario panel** (left rail, and a button in the top bar):
  - your Scenario library, searchable by text and kind; *Add to canvas*
    brings assets in as cards;
  - *Send to Scenario* on a card's right-click menu, on a selection and in
    the Viewer;
  - the credits left, with a link to Scenario's plans;
  - the team and project the panel works in.
- **Tools for agents**: `search-library`, `add-to-canvas`,
  `send-to-scenario` and `credits`. The in-app assistant, Claude Code, Codex
  and MCP clients can reach your Scenario library through them. None of them
  spends credits.

## Files

| Path | What |
| --- | --- |
| `extension.json` | The manifest: capabilities with their reasons, outbound hosts, panel, commands, menus, agent tools, the card's code |
| `schemas/auth/account.json` | The Scenario sign-in (OAuth authorization code with PKCE, public client, port 38919) |
| `schemas/providers/scenario.json` | The built-in Scenario provider, taken over: the sign-in, the catalog reader and the request every model sends, the key link |
| `schemas/media/scenario-upload.json` | How a card's input reaches Scenario: an upload, whose asset id goes in the request (in place of the built-in one) |
| `schemas/media-out/scenario-download.json` | How a result becomes a file: the job's asset, then its download (in place of the built-in one) |
| `code/main.js` | The Scenario Project card, built from `code-src/` (`npm run build`) |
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
npm ci && npm run build                         # after changing code-src/: rewrites code/main.js
node --test tools/tests/*.test.js tools/tests/*.test.mjs   # the panel's and the card's rules
```

The Scenario Project card is written in `code-src/` and reads your teams and
projects through [`@scenario-labs/sdk`](https://www.npmjs.com/package/@scenario-labs/sdk).
`npm run build` bundles it into `code/main.js`, which is committed: Unreal
Canvas loads that file and installs nothing.

To try a change, `python3 tools/canvas.py build --out <dir>` and copy
`<dir>/scenario.canvas` into Unreal Canvas's drafts folder
(`%APPDATA%\com.epicgames.unrealcanvas\extensions-dev\` on Windows). A draft
reloads on each save; a sign-in added while the app runs needs one restart.
A draft waits for *Allow model definitions* and *Allow card types* on its row,
once each. `--env FILE.json` points the build at another Scenario environment
(`{"api", "issuer", "clientId", "app", "hosts"}`); keep such
files out of the repository. `--zip` also writes the package that *Install ▾ ▸
From a package file* takes.

To release, raise `version` in `extension.json`, merge to `main`, then tag that
commit `v<version>` and push the tag. *Check for updates* finds it.

## Support

[help.scenario.com](https://help.scenario.com)

## License

MIT, see [LICENSE](LICENSE), except `panel/unrealcanvas-bridge.js`.
