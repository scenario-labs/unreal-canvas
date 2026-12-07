# Scenario for Unreal Canvas: design

What the extension does, why it is this small, and when it retires.

## Scenario in Unreal Canvas

From Unreal Canvas 1.2, Epic ships Scenario as a built-in provider, made of
JSON definitions that call Scenario's public API with the user's sign-in:

- **Sign-in**: *Scenario account* in *Settings ▸ Providers*, OAuth with PKCE as
  the public client "Scenario for Unreal Canvas", or a Scenario API key.
- **Models**: Epic's pre-added Scenario models, and *Browse models…*, which
  reads Scenario's public catalog live (`GET /v1/models`, then
  `GET /v1/models/{id}` for a model's form). A run is
  `POST /v1/generate/custom/{modelId}`, then `GET /v1/jobs/{jobId}` until done.
- **Library ▸ Scenario**: the user's teams and projects (`GET /v1/teams`),
  the assets of the picked one (`GET /v1/assets?teamId=…&projectId=…`), and the
  credits left (`GET /v1/teams/{id}/limits`).

The run request sends no team or project, so the Scenario API bills the
user's current team and its default project, whatever project the Library
shows.

## The extension

One panel, on the left rail, with a team and project picker. It keeps the pick
in the extension's storage, as `workspace` and as `projectId` on its own, the
key an extension's request file reads as `{{storage.projectId}}`. Unreal
Canvas's Scenario models do not read it, so today the pick changes nothing
about where runs go.

```
extension.json              manifest: capabilities, the host, the sign-in it reads with, the panel
schemas/auth/account.json   "Scenario panel", the sign-in the panel reads with
panel/                      the picker (scenario.js: the reads; app.js: the page)
tools/, docs/               this repository's checks, build and notes (a build leaves them out)
```

The panel reads `GET /v1/teams` through `unrealcanvas.net.fetch({ url, auth })`
with *Scenario panel*, which `networking.readsWithSignIn` names. Unreal Canvas
attaches the token; the page never sees it and holds none. An extension can
only read with a sign-in it brings, so the panel cannot use Unreal Canvas's
*Scenario account*. Signed out, the panel says where to sign in, and reads
again when it gets focus.

It runs no code in Unreal Canvas: no app code, card types, scripts or
workers, and nothing loaded as a plugin's. `tools/canvas.py check` refuses
`appCode`, card types, `schemas.loadAs` and any schema but the panel's
sign-in. An extension whose schemas load as a plugin's can take the place of
Unreal Canvas's own Scenario provider; up to 0.2.1 this one did, which left
none of Epic's Scenario models runnable on 1.2.

## Retirement

Epic can make runs bill the picked project in its own provider: Library ▸
Scenario already sends `teamId` and `projectId` on its reads, and the run
request could send the same `projectId`. Once it does, this extension has no
use left, and we retire it: a last release that says so, and this repository
kept for reference.

Earlier versions added what Unreal Canvas lacked at the time and now ships:
the sign-in for models and the live catalog (0.1 to 0.2.1, for Unreal Canvas
0.24), a library panel with credits, *Send to Scenario* and tools for agents
(to 0.3.0).
