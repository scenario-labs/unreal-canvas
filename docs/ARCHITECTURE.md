# Scenario for Unreal Canvas: design

This page covers what an Unreal Canvas extension can do (Unreal Canvas 1.2,
the update Epic ships for Unreal Engine 5.9), the shape of Scenario's
extension, and what is left to settle with Epic.

## What an extension can do

An extension is a folder with an `extension.json`. Most of it is data the app
reads. An installed extension runs nothing until the user allows it on its row
in *Settings ▸ Extensions*. That row lists, in plain words, every service the
extension asks for and why. A draft (the developer's own copy, in the drafts
folder) runs at once and reloads on each save.

| It can add | Where it shows | Scenario uses it for |
| --- | --- | --- |
| Models (`schemas/services`), a provider with a catalog reader, uploads and downloads | The Model menu of the toolshelf and of every generator card, and its *Browse models…* | None: Unreal Canvas's own Scenario provider signs in and reads Scenario's catalog |
| A sign-in (`schemas/auth`, OAuth authorization code with PKCE, public client) | A row in *Settings ▸ Providers* with *Sign in* | *Scenario panel*, the sign-in the panel reads with; no API key |
| Panels: sandboxed HTML pages | A button on a rail, the bottom dock, floating or full window | The Scenario panel |
| Commands in menus | Top bar, *Insert*, the empty canvas's and a card's right-click menus, the Viewer's toolbar | *Open Scenario*, *Send to Scenario* |
| Tools for agents (Python, or answered by a panel) | Every agent: the in-app assistant, Claude Code or Codex through the app, MCP clients | Library search, add to canvas, send to Scenario, credits |
| Skills and help pages | The Toolbox, and the assistant's `search_help` | How to pick a Scenario model, find the library and send cards to Scenario |
| Settings | A page of the extension's own in Settings | Not needed yet |
| Media tools, viewers, overlays, external editors | The Viewer and a card's *Edit ▸ Send to* | None: they run code, which rules out a default install |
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
- **Sign-in.** Its reads (GET) can go out with one of the extension's own sign-ins (`networking.readsWithSignIn`), never with a built-in one such as Unreal Canvas's *Scenario account*; the page never sees the token.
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
schemas/auth/               "Scenario panel", the sign-in the panel reads with (kept in the OS keystore)
panel/                      the Scenario panel (team and project, library, send, credits, tools)
skills/, help/              for agents and the assistant
tools/, docs/               this repository's checks, build and notes (a build leaves them out)
```

### Models stay Unreal Canvas's

Unreal Canvas 1.2 ships a Scenario provider that signs in with the Scenario
account (the client "Scenario for Unreal Canvas", OAuth with PKCE, no API key),
reads Scenario's public catalog for *Browse models…*, and runs Epic's
pre-added Scenario models. The extension brings no provider and loads nothing
as a plugin's: a provider with the id `scenario`, loaded as a plugin's, would
take the built-in's place and leave none of its models runnable.
`tools/canvas.py check` refuses `schemas.loadAs`.

### Two sign-ins, one account

1. **Models** use Unreal Canvas's *Scenario account* row, which the app keeps in
   the system's credential store and renews. Without a team or project, the
   Scenario API bills the user's current team and its default project.
2. **The panel** reads with *Scenario panel*, the extension's own sign-in
   (`schemas/auth/account.json`, same client): `networking.readsWithSignIn`
   names it, and `unrealcanvas.net.fetch({ url, auth })` sends a GET with the
   token the page never sees. Teams, projects and credits need nothing more. An extension can only read with a sign-in it brings, so the
   panel cannot use *Scenario account*.
   - Writes (*Send to Scenario*, an agent's text search) are not reads, so for those the
     panel still signs in on its own, with the OAuth device code flow. It keeps
     that session in memory only, as Epic asks of extensions.
   - Signed out of *Scenario panel*, the panel signs in on its own for
     everything, and keeps that session in the extension's storage so it
     survives a restart. It tries one read with *Scenario panel* when it opens
     and when it gets focus, and uses it once it works.

### Team and project

- The panel lists the user's teams and projects at its top and keeps the pick
  in the extension's storage, for the next session: as `workspace`, and
  `projectId` on its own, the key a request file reads as
  `{{storage.projectId}}`.
- *Send to Scenario* and the agent tools use the pick. Model runs don't:
  `{{storage.<key>}}` works only in the extension's own request files, and
  Unreal Canvas's Scenario models don't read it, so they run in the user's
  default team and project. Open with Epic, below.

The picker is in the panel, not a card type: a card type is app code, which
would rule out a default install.

### The panel

It shows only what Unreal Canvas lacks: *Library*, location *Scenario*, already
lists the Scenario library and the credits left.

- **Team and project**: the pick at its top (see above).
- **Send to Scenario**:
  - available from a card's right-click menu (*More*), a selection, the Viewer's toolbar, or the panel;
  - reads the card's result (`unrealcanvas.canvas.file`) and uploads it to the picked project.
- **Agent tools**, answered from the panel, even hidden. None of them spends:
  - `search-library`: the library of the picked project, or a text search (`/search/assets`);
  - `add-to-canvas`: downloads the files and imports them into the app's library, which places them on the canvas as cards in one undo step;
  - `send-to-scenario`;
  - `credits`: computed from `/v1/teams/{id}/limits`, the way billing counts them.

`scenario.js` holds the sign-in, the API calls and the rules, with the app's
services injected, so Node tests them without a browser.

### Distribution

| Step | How |
| --- | --- |
| Now | This repository: *Install from a git repository* takes the newest `v*` tag, and *Check for updates* finds newer ones. `tools/canvas.py build --zip` also makes a package anyone installs from a file |
| With the UE plugin | Copy a tagged package to `Plugins/Scenario/UnrealCanvasPlugins/scenario.canvas/`: every editor with the Scenario plugin gets it, with no Allow step |
| First launch | Epic bundles it, or lists it in its catalog with `installByDefault`, which the extension qualifies for since it runs no code |

## With Epic

Settled:

- From 1.2, a panel reads (GET) with its extension's own sign-in:
  `networking.readsWithSignIn` and `unrealcanvas.net.fetch({ url, auth })`.
  Uploads still need the panel's own sign-in.
- From 1.2, the built-in Scenario provider signs in with the Scenario account,
  and its pre-added and catalog models run on that sign-in.
- `installByDefault` takes only versions that run no code. This extension runs
  none.
- Extensions have no review: the app enforces its rules (credentials, network,
  spending).

Open:

1. Default install: can Epic's catalog install this extension by default, or
   the Scenario plugin for Unreal carry it? Today a user types this
   repository's address.
2. Team and project for runs: can Unreal Canvas's Scenario models send the
   project the user picked, from the panel's `{{storage.projectId}}` or from
   the project picker of *Library ▸ Scenario*? `{{storage.<key>}}` works only
   in an extension's own request files.
3. `unrealcanvas-bridge.js` has no license header. Epic will either license it
   MIT or drop the requirement; until then this repository ships it unchanged,
   outside its own license.

## Later

- Starter canvases with Scenario prompts and models.
- Free credits for Unreal users, tied to Epic's sign-in (a business decision first).
