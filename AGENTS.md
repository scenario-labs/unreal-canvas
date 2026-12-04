# unreal-canvas: agent instructions

The Scenario extension for Unreal Canvas, the canvas Epic ships with Unreal
Engine 5.9. The repository's root is the extension: Unreal Canvas installs it
from this repository's `v<version>` tags. [README.md](README.md) is for users
and contributors; [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains what an
extension can do and why this one is built the way it is.

## Layout

- `extension.json`, `schemas/`, `panel/`, `skills/`, `help/`, `icon.svg`: the
  extension, as Unreal Canvas loads it.
- `panel/scenario.js`: sign-in, API calls and rules, with the app's services
  injected so Node tests it. `panel/app.js`: the page, commands and agent tools.
- `panel/unrealcanvas-bridge.js`: Epic's file, copied unchanged from Unreal
  Canvas. Never edit it.
- `code-src/`: the Scenario Project card (app code), where the user picks the
  Scenario team and project. `cards.mjs` holds its rules, so Node tests them;
  `main.mjs` registers the card and reads teams and projects through
  `@scenario-labs/sdk`, whose requests go through Unreal Canvas with the
  extension's sign-in. Generation stays Unreal Canvas's own. `code/main.js` is
  the build (`npm run build`), committed: rebuild it with every change to
  `code-src/`, CI checks it.
- `tools/`, `docs/`: checks, build and notes; a build leaves them out.

## Commands

```sh
python3 tools/canvas.py check
python3 -m unittest discover -s tools/tests
npm ci && npm run build
node --test tools/tests/*.test.js tools/tests/*.test.mjs
python3 tools/canvas.py build --out <dir> [--zip] [--env FILE.json]
```

CI (`.github/workflows/ci.yml`) runs all but `build` on every pull
request, and fails when `code/main.js` is not the build of `code-src/`.

## Rules

- This repository is public: no credentials, tokens, session ids, team,
  project, job or asset ids, personal paths, machine details or spend
  anecdotes in code, docs, commits or pull requests. Files describing internal
  environments (`--env`) stay outside it.
- The production settings are the ones committed (`panel/config.js`,
  `schemas/auth/account.json`); a build retargets a copy, never the sources.
- No em dashes, in code, docs and commit messages.
- Branch from `main`, open a pull request, squash-merge. Titles follow
  Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).
- A release is a `version` raise in `extension.json` plus a `v<version>` tag on
  `main`. A tag is never moved or reused: installed copies update from tags.
