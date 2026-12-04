# Scenario for Unreal Canvas: design

This page covers what an Unreal Canvas extension can do (Unreal Canvas 0.24.0,
the version that ships with Unreal Engine 5.9), the shape of Scenario's
extension, and what is left to settle with Epic.

## What an extension can do

An extension is a folder with an `extension.json`. Most of it is data the app
reads. An installed extension runs nothing until the user allows it on its row
in *Settings ▸ Extensions*. That row lists, in plain words, every service the
extension asks for and why. A draft (the developer's own copy, in the drafts
folder) runs at once and reloads on each save.

| It can add | Where it shows | Scenario uses it for |
| --- | --- | --- |
| Models (`schemas/services`) and the provider, uploads and downloads they use | The Model menu of the toolshelf and of every generator card, under *Extension: \<name\>* | 14 Scenario models |
| A sign-in (`schemas/auth`, OAuth authorization code with PKCE, public client) | A row in *Settings ▸ Model providers* with *Sign in* | The Scenario account; no API key |
| Panels: sandboxed HTML pages | A button on a rail, the bottom dock, floating or full window | The Scenario panel |
| Commands in menus | Top bar, *Insert*, the empty canvas's and a card's right-click menus, the Viewer's toolbar | *Open Scenario*, *Send to Scenario*, *Add from Scenario library* |
| Tools for agents (Python, or answered by a panel) | Every agent: the in-app assistant, Claude Code or Codex through the app, MCP clients | Library search, add to canvas, send to Scenario, credits |
| Skills and help pages | The Toolbox, and the assistant's `search_help` | How to pick a Scenario model and use the library |
| Settings | A page of the extension's own in Settings | Not needed yet |
| Media tools, viewers, overlays, external editors | The Viewer and a card's *Edit ▸ Send to* | Later (see below) |
| Card types (code that runs in the app) | The *Insert* menu, graphs, the Inspector | The Scenario Project card, where the user picks a team and project |
| File types, value types, run observers, import routes | Graphs, the Library | Later |
| Python workers with their own packages | A model that runs on the user's computer | Not for Scenario, whose models run in the cloud |
| Scripts, graphs, workspaces | The Toolbox; the *Insert* menu | Later: starter canvases ("asset pack", "turnaround") |

A panel is limited, and those limits drive the design:

- **Network.**
  - It reaches only the hosts the manifest lists, up to 8.
  - Its own `fetch` may send an `Authorization` header but is subject to CORS. The Scenario API answers a page with no origin.
  - Requests through the app (`unrealcanvas.net`) bypass CORS but refuse `Authorization` and `Cookie`.
  - Images must be package files, `blob:` or `data:` URLs.
- **Storage.**
  - It keeps state only in `unrealcanvas.storage`: 64 KB per value, 1 MB in all, plain JSON in the app's data folder.
  - There is no keychain access.
- **Model sign-in.** It cannot use the app's sign-in: the app keeps that one for the extension's models.
- **Spending.**
  - The app asks the user before a panel starts a run that spends.
  - A panel answering an agent's tool call can never start a spending run.
- **Browser.** It opens the browser only right after a click, and only on declared hosts.

How an extension reaches users:

- **Folder, package or share code**: copied by the user from a folder, a `.zip` or a team share code.
- **Git repository**: `extension.json` at the root, tags `v<version>`. *Install from a git repository* takes the newest tag, and *Check for updates* finds newer ones.
- **Catalog**: a team folder or an `https://` index. An `https://` catalog is built from release tags by a catalog repository. Epic's own catalog can mark a version `installByDefault`, which installs it at first start, but only for versions that run no code. Models (plugin-loaded ones included), a sign-in, panels, commands, skills and help are fine; app code is not, so the Scenario Project card rules it out (see the questions below).
- **Included**: an `UnrealCanvasPlugins/<id>/` folder inside any enabled Unreal Engine plugin. Unreal Canvas loads it without asking for Allow. The Scenario plugin for Unreal can carry the extension this way.

## The Scenario extension

```
extension.json              manifest: capabilities, hosts, panel, commands, menus, agent tools
schemas/auth/               the Scenario sign-in (the app's OAuth, kept in the OS keystore)
schemas/providers/          "Scenario"
schemas/media/              upload of a card's input to Scenario (/uploads, then the asset id)
schemas/media-out/          download of a result (asset id -> /assets/{id} -> signed URL)
schemas/services/           one model each: POST /generate/custom/{model}, then GET /jobs/{id}
panel/                      the Scenario panel (sign-in, library, send, credits, models, tools)
skills/, help/              for agents and the assistant
code-src/, code/main.js     the Scenario Project card: source, and its build that the app loads
tools/, docs/               this repository's checks, build and notes (a build leaves them out)
```

### Two sign-ins, one account

1. **Models** use the app's sign-in (`schemas/auth/account.json`).
   - It is OAuth with PKCE as a public client: no secret ships in the package.
   - It signs in as the client "Scenario for Unreal Canvas", whose redirect is `http://127.0.0.1:38919/callback`. The development instance has a client of the same name, which staging builds use.
   - Unreal Canvas keeps the tokens in the system's credential store, renews them, and sends them as `Authorization: Bearer`.
   - The Scenario API takes these tokens as it takes the Unreal plugin's. Without a team or project, it bills the user's current team and its default project.
2. **The panel** signs in on its own, with the OAuth device code flow.
   - It has no way to borrow the app's session, so it keeps its own in the extension's storage.
   - It is the same account and the same client. It needs one more click in the browser, and Clerk remembers the browser session.

When Epic lets a panel make requests with its extension's own sign-in, the
panel drops its device flow. That is the first question for Epic below.

### Models

The models are static JSON that the app runs. The transport is the one
Epic's built-in Scenario routes use, so it is proven against our API.

1. *Submit*: `POST /v1/generate/custom/{modelId}`, one output per request. The app fans the card's count out into requests.
2. *Poll*: `GET /v1/jobs/{jobId}` until `job.status` is `success`, or `failed`/`failure`/`canceled`. Progress comes from `job.progress`.
3. *Result*: `job.metadata.assetIds.0`, looked up on `/v1/assets/{id}` for its signed URL, then downloaded with no credential.
4. *Inputs*: reference pictures, start and end frames, and the source picture of image-to-3D. They are uploaded first through `/v1/uploads`, and their asset ids go in the request.

The 14 models come from the Unreal plugin's lanes, with the settings that
matter most per model. `tools/canvas.py` checks every rule the app applies to
an extension's schemas; the app's own `get_extension_status` reported 14
routes, 1 provider, 1 sign-in, 1 upload and 4 downloads loaded, none refused.

The extension loads its schemas as a plugin's (`"schemas": { "loadAs": "plugin" }`
in `extension.json`), so its files may take the ids of Unreal Canvas's own.
`schemas/providers/scenario.json` takes the place of the built-in Scenario
provider: the same catalog reader (*Browse models…*, every public Scenario
model), run on the extension's sign-in, with the key link fixed and the
provider listed first. The built-in upload and download are taken over the
same way; the built-in routes keep the API key. The user allows this once
(*Allow model definitions*), unless the extension came with the
installation or a catalog installed it by default.

### Team and project

With an API key, the key's project was implied. With the sign-in, Scenario
needs a `projectId` on each request; without one it uses the user's first
team. Generation stays Unreal Canvas's own (prompt bar, Model menu, cards),
and every Scenario model runs through this extension's provider request
(`schemas/providers/scenario.json`, `call`).

- The Scenario Project card (`appCode`, `code/main.js`, *Insert ▸ Scenario
  Project*) lists the user's teams and projects and keeps the pick in Unreal
  Canvas's storage, for the next card and the next session.
- When the project has models of its own, a second list picks between
  Scenario's models and one of them. A trained model (LoRA, composition) runs
  on its base model: the request goes to the base model with `loras: [id]` or
  `modelId`.
- The provider request should then send `?projectId=` with the pick, and the
  trained model in the body. Unreal Canvas's request templates read only
  `params`, `inputs`, `model`, `submit`, `address` and `env`, and its catalog
  reader writes the body, so neither is possible yet: question 7 below.

The card reads teams and projects through `@scenario-labs/sdk` with its
`fetch` replaced: requests go through Unreal Canvas (`getPlatform().http.fetch`
with the extension's sign-in, which lists the API in its `proxyOrigins`), so
the card never sees a token.

### The panel

- **Library**:
  - the assets of the team and project picked in the ⋯ menu, newest first;
  - search (`/search/assets`) and kind filters;
  - thumbnails downloaded through the app.
- **Add to canvas**: downloads the files and imports them into the app's library, which places them on the canvas as cards in one undo step.
- **Send to Scenario**:
  - available from a card's right-click menu, a selection, the Viewer's toolbar, or the panel;
  - reads the card's result (`unrealcanvas.canvas.file`) and uploads it.
- **Credits**: computed from `/v1/teams/{id}/limits`, the way billing counts them. Pressing the number opens Scenario's plans page.
- **Agent tools**: `search-library`, `add-to-canvas`, `send-to-scenario` and `credits` answer from the panel, even hidden. None of them spends.

`scenario.js` holds the sign-in, the API calls and the rules, with the app's
services injected, so Node tests them without a browser.

### Distribution

| Step | How |
| --- | --- |
| Now | This repository: *Install from a git repository* takes the newest `v*` tag, and *Check for updates* finds newer ones. `tools/canvas.py build --zip` also makes a package anyone installs from a file |
| With the UE plugin | Copy a tagged package to `Plugins/Scenario/UnrealCanvasPlugins/scenario.canvas/`: every editor with the Scenario plugin gets it, with no Allow step |
| First launch | Epic lists it in its catalog with `installByDefault`, or bundles it, as Duncan described: picking Scenario as a provider installs it |

## Questions for Epic

1. Can a panel make requests with its own extension's sign-in? For example, `unrealcanvas.net.fetch({ auth: "<profile id>" })`. That would remove the panel's device-code sign-in and its token in plain JSON. Asked; open.
2. How does a new user get the extension? Today they type this repository's address. Epic may let the Scenario plugin for Unreal carry it; to be confirmed.
3. `unrealcanvas-bridge.js` has no license header. Epic will either license it MIT or drop the requirement; until then this repository ships it unchanged, outside its own license.
4. Could Epic's built-in Scenario provider sign in with our client, and *Add provider ▸ Scenario* offer *Sign in with Scenario* with the API key as fallback? Its routes and its catalog reader would then work without a key. Asked; open.
5. Extensions have no review: the app enforces its rules (credentials, network, spending).
6. Can a copy that comes with the installation, or one Epic's catalog installs by default, carry app code? `installByDefault` takes only versions that run no code, and the Scenario Project card is app code.
7. Can a provider's request read values the extension stores (for example `{{settings.projectId}}`), in the URL and the body, so the team and project the card picks, and a trained model (sent to its base model as `loras: [id]`), go with every Scenario request?

## Later

- An extension catalog of every Scenario model, once Epic lets an extension's provider use its own reader, or Scenario serves an OpenAPI document per model.
- Scenario workflows as cards (a card type that runs a workflow and shows its steps).
- Scenario's edit models (background removal, upscale, relight) as media tools in the Viewer.
- A *Getting started* workspace with Scenario starter prompts.
- Free credits for Unreal users, tied to Epic's sign-in (a business decision first).
