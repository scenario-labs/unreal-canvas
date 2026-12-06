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
| Models (`schemas/services`), a provider with a catalog reader, uploads and downloads | The Model menu of the toolshelf and of every generator card, and its *Browse models…* | Every public Scenario model, through the catalog reader of the provider it takes over |
| A sign-in (`schemas/auth`, OAuth authorization code with PKCE, public client) | A row in *Settings ▸ Model providers* with *Sign in* | The Scenario account; no API key |
| Panels: sandboxed HTML pages | A button on a rail, the bottom dock, floating or full window | The Scenario panel |
| Commands in menus | Top bar, *Insert*, the empty canvas's and a card's right-click menus, the Viewer's toolbar | *Open Scenario*, *Send to Scenario*, *Add from Scenario library* |
| Tools for agents (Python, or answered by a panel) | Every agent: the in-app assistant, Claude Code or Codex through the app, MCP clients | Library search, add to canvas, send to Scenario, credits |
| Skills and help pages | The Toolbox, and the assistant's `search_help` | How to pick a Scenario model and use the library |
| Settings | A page of the extension's own in Settings | Not needed yet |
| Media tools, viewers, overlays, external editors | The Viewer and a card's *Edit ▸ Send to* | Later (see below) |
| Card types (code that runs in the app) | The *Insert* menu, graphs, the Inspector | None: app code would rule out a default install (see Distribution) |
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
- **Catalog**: a team folder or an `https://` index. An `https://` catalog is built from release tags by a catalog repository. Epic's own catalog can mark a version `installByDefault`, which installs it at first start, but only for versions that run no code. Models (plugin-loaded ones included), a sign-in, panels, commands, skills and help are fine; app code is not. This extension runs none, so it qualifies.
- **Included**: an `UnrealCanvasPlugins/<id>/` folder inside any enabled Unreal Engine plugin. Unreal Canvas loads it without asking for Allow. The Scenario plugin for Unreal can carry the extension this way.

## The Scenario extension

```
extension.json              manifest: capabilities, hosts, panel, commands, menus, agent tools
schemas/auth/               the Scenario sign-in (the app's OAuth, kept in the OS keystore)
schemas/providers/          "Scenario"
schemas/media/              upload of a card's input to Scenario (/uploads, then the asset id)
schemas/media-out/          download of a result (asset id -> /assets/{id} -> signed URL)
panel/                      the Scenario panel (sign-in, library, send, credits, tools)
skills/, help/              for agents and the assistant
tools/, docs/               this repository's checks, build and notes (a build leaves them out)
```

### Two sign-ins, one account

1. **Models** use the app's sign-in (`schemas/auth/account.json`).
   - It is OAuth with PKCE as a public client: no secret ships in the package.
   - It signs in as the client "Scenario for Unreal Canvas", whose redirect is `http://127.0.0.1:38919/callback`. The development instance has a client of the same name, which staging builds use.
   - Unreal Canvas keeps the tokens in the system's credential store, renews them, and sends them as `Authorization: Bearer`.
   - The Scenario API takes these tokens as it takes the Unreal plugin's. Without a team or project, it bills the user's current team and its default project.
2. **The panel** reads with the app's sign-in from Unreal Canvas 1.3.0: `networking.readsWithSignIn` names it, and `unrealcanvas.net.fetch({ url, auth })` sends a GET with the token the page never sees. Teams, projects, credits and the library need nothing more.
   - Writes (*Send to Scenario*, text search) are not reads, so for those the panel still signs in on its own, with the OAuth device code flow. It keeps that session in memory only, as Epic asks of extensions.
   - On Unreal Canvas 0.24 the app sends no sign-in with a panel's reads: the panel signs in on its own for everything, and keeps that session in the extension's storage so it survives a restart.
   - It is the same account and the same client either way. The panel tries one read with the app's sign-in when it opens, and uses whichever works.

### Models

The extension ships no model of its own: *Browse models…* (in the Model menu,
or *Settings ▸ Model catalog*) reads Scenario's public catalog live, and one
pick adds a model, which runs on the extension's sign-in. The request is the
provider's (`schemas/providers/scenario.json`, `sync.call`), the one Epic's
built-in Scenario routes use, so it is proven against our API.

1. *Submit*: `POST /v1/generate/custom/{modelId}`, one output per request. The app fans the card's count out into requests.
2. *Poll*: `GET /v1/jobs/{jobId}` until `job.status` is `success`, or `failed`/`failure`/`canceled`. Progress comes from `job.progress`.
3. *Result*: `job.metadata.assetIds.0`, looked up on `/v1/assets/{id}` for its signed URL, then downloaded with no credential.
4. *Inputs*: reference pictures, start and end frames, and the source picture of image-to-3D. They are uploaded first through `/v1/uploads`, and their asset ids go in the request.

`tools/canvas.py` checks every rule the app applies to an extension's
schemas. Unreal Canvas adds a model only on the user's pick: it has no way for
an extension to put the whole catalog in the Model menu. Its own pre-added
Scenario routes keep Epic's API-key sign-in.

The extension loads its schemas as a plugin's (`"schemas": { "loadAs": "plugin" }`
in `extension.json`), so its files may take the ids of Unreal Canvas's own.
`schemas/providers/scenario.json` takes the place of the built-in Scenario
provider: the same catalog reader (*Browse models…*, every public Scenario
model), run on the extension's sign-in, with the key link fixed and the
provider listed first. The built-in upload and download are taken over the
same way; the built-in routes keep the API key. The user allows this once on
the extension's row, unless the extension came with the
installation or a catalog installed it by default.

### Team and project

With an API key, the key's project was implied. With the sign-in, Scenario
needs a `projectId` on each request; without one it uses the user's first
team. Generation stays Unreal Canvas's own (prompt bar, Model menu, cards),
and every Scenario model runs through this extension's provider request
(`schemas/providers/scenario.json`, `call`).

- The panel lists the user's teams and projects at its top and keeps the pick
  in the extension's storage, for the next session: as `workspace`, and
  `projectId` on its own, the key a request file reads as
  `{{storage.projectId}}` from Unreal Canvas 1.3.0.
- The provider request should then send `?projectId=` with the pick. In 0.24,
  request templates read only `params`, `inputs`, `model`, `submit`, `address`
  and `env`; 1.3.0 adds `storage`, but only in the extension's own request
  files, and catalog models don't read it: question 7 below.

The picker used to be a card type. A panel does the same job without app code,
which keeps the extension eligible for a default install.

### The panel

- **Library**:
  - the assets of the team and project picked at the top of the panel, newest first;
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
| First launch | Epic bundles it, or lists it in its catalog with `installByDefault`, which the extension qualifies for since it runs no code |

## Questions for Epic

1. Can a panel make requests with its own extension's sign-in? From 1.3.0, reads (GET to the API) can: `networking.readsWithSignIn` and `unrealcanvas.net.fetch({ url, auth })`. Uploads still need the panel's own sign-in.
2. How does a new user get the extension? Today they type this repository's address. Epic may let the Scenario plugin for Unreal carry it; to be confirmed.
3. `unrealcanvas-bridge.js` has no license header. Epic will either license it MIT or drop the requirement; until then this repository ships it unchanged, outside its own license.
4. Could *Add provider ▸ Scenario* offer *Sign in with Scenario*, with the API key as fallback, and could Epic's own pre-added Scenario models (Nanobanana, GPT Image, Meshy…) use that sign-in? They keep the API-key profile (`scenario-basic`), so a user who only signed in cannot run them; the catalog's models already run on the sign-in. Asked; open.
5. Extensions have no review: the app enforces its rules (credentials, network, spending).
6. Can a copy that comes with the installation, or one Epic's catalog installs by default, carry app code? No: `installByDefault` takes only versions that run no code. The extension runs none since its team and project picker moved from a card to the panel.
7. Can a provider's request template read a value the extension stores, so the team and project picked in the panel is sent with every Scenario request? From 1.3.0, `{{storage.<key>}}` works in the extension's own request files; catalog models don't read it. Open for catalog models.

## Later

- Scenario workflows as cards (a card type that runs a workflow and shows its steps).
- Scenario's edit models (background removal, upscale, relight) as media tools in the Viewer.
- A *Getting started* workspace with Scenario starter prompts.
- Free credits for Unreal users, tied to Epic's sign-in (a business decision first).
