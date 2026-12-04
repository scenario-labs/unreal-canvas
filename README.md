# Scenario for Unreal Canvas

Scenario's image, video, 3D and audio models in Unreal Canvas, the canvas Epic
ships with Unreal Engine 5.9, signed in with your Scenario account. It needs
Unreal Canvas 0.24.0 or later.

## Install

Unreal Canvas installs from a git repository with your computer's git, so
install [Git](https://git-scm.com/downloads) first if you don't have it.

1. In Unreal Canvas, open *Settings ▸ Extensions ▸ Install ▾ ▸ From a git
   repository*.
2. Enter `https://github.com/scenario-labs/unreal-canvas` and install. Leave
   the tag empty to get the newest release.
3. Press *Allow model definitions* on the Scenario row. Its models load as a
   plugin's: they take the place of Unreal Canvas's built-in Scenario provider
   (the row lists what that allows).
4. In *Settings ▸ Model providers*, press *Restart Unreal Canvas* on
   *Scenario account*: a sign-in added while the app runs needs one restart.
5. Press *Sign in* on *Scenario account*. Your browser opens Scenario's
   sign-in page. There is no API key to paste.
6. Open the Scenario panel from the left rail and sign in there too: a panel
   cannot use the app's sign-in yet.

*Check for updates* in *Settings ▸ Extensions* finds newer releases.

## What it adds

- **Every Scenario model, signed in.** The extension takes the place of
  Unreal Canvas's built-in Scenario provider: its models run on your Scenario
  account instead of an API key, and *Settings ▸ Model catalog ▸ Browse
  models…* lists Scenario's whole catalog, live. The built-in Scenario routes
  keep working with an API key.
- **Fourteen picked models, ready in the Model menu** under *Scenario*, in
  the toolshelf and in every generator card:
  - images, with reference pictures: GPT Image 2.5 Flare and Sunburst,
    Gemini 3.1, Seedream 5.0 Pro, Scenario Skybox GPT;
  - video, with start and end frames: P-Video 2 Pro, Gemini Omni 1.1 Flash,
    Seedance 2.5;
  - 3D: Meshy 7.1 and Tripo P2 from text, Hunyuan 3D 3.1 Pro and Tripo 3.1
    from a picture;
  - audio: ElevenLabs Sound Effects 2 and Music 2.5.

  They run on your Scenario account. Unreal Canvas makes the calls, keeps the
  sign-in in your system's credential store and asks before a run spends.
- **Scenario cards**: *Scenario Image*, *Scenario 3D*, *Scenario Video* and
  *Scenario Audio*, in the *Insert* menu under *Scenario* and in a graph's list
  of nodes. Each runs any Scenario model of its kind, picked from the whole
  catalog, in the Scenario team and project you pick in its Inspector. *Check
  price* shows a run's cost first. On a canvas, *Picture* takes the picture of
  another card (a reference, or the source of a 3D model); in a graph, wire it.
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
| `extension.json` | The manifest: capabilities with their reasons, outbound hosts, panel, commands, menus, agent tools |
| `schemas/auth/account.json` | The Scenario sign-in (OAuth authorization code with PKCE, public client, port 38919) |
| `schemas/providers/scenario.json` | The built-in Scenario provider, taken over: the sign-in, the catalog reader, the key link |
| `schemas/media/*.json` | How a card's input reaches Scenario: an upload, whose asset id goes in the request (`scenario-upload.json` takes the built-in one's place) |
| `schemas/media-out/*.json` | How a result becomes a file: the job's asset, then its download (`scenario-download.json` takes the built-in one's place) |
| `schemas/services/*.json` | One file per model |
| `code/main.js` | The Scenario cards, built from `code-src/` (`npm run build`) |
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
python3 tools/canvas.py models                  # after changing schemas/services: rewrites panel/models.json
python3 -m unittest discover -s tools/tests     # the checks and the build
npm ci && npm run build                         # after changing code-src/: rewrites code/main.js
node --test tools/tests/*.test.js tools/tests/*.test.mjs   # the panel's and the cards' rules
```

The Scenario cards are written in `code-src/` and call Scenario through
[`@scenario-labs/sdk`](https://www.npmjs.com/package/@scenario-labs/sdk).
`npm run build` bundles them into `code/main.js`, which is committed: Unreal
Canvas loads that file and installs nothing.

To try a change, `python3 tools/canvas.py build --out <dir>` and copy
`<dir>/scenario.canvas` into Unreal Canvas's drafts folder
(`%APPDATA%\com.epicgames.unrealcanvas\extensions-dev\` on Windows). A draft
reloads on each save; a sign-in added while the app runs needs one restart.
A draft's cards wait for *Allow card types* on its row, once.
`--env FILE.json` points the build at another Scenario environment
(`{"api", "issuer", "clientId", "app", "hosts", "modelPrefix"}`); keep such
files out of the repository. `--zip` also writes the package that *Install ▾ ▸
From a package file* takes.

To release, raise `version` in `extension.json`, merge to `main`, then tag that
commit `v<version>` and push the tag. *Check for updates* finds it.

## Support

[help.scenario.com](https://help.scenario.com)

## License

MIT, see [LICENSE](LICENSE), except `panel/unrealcanvas-bridge.js`.
