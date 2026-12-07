---
description: Use Scenario in Unreal Canvas, by picking a Scenario model, bringing assets from the user's Scenario library onto the canvas, or sending cards back to it.
category: Scenario
tags: [scenario, generation, library, assets]
author: Scenario
---
# Scenario in Unreal Canvas

## Trigger and exclusions
Use when the user mentions Scenario, their Scenario library, team or credits. Also use when they ask for a picture, video, 3D model or sound made "with Scenario", or for assets "from Scenario" on the canvas. Do not use it for models of other providers, or for the user's local files.

## Authority and user intent
The user's request decides what to make, which assets to bring and what to send. This skill grants no permission to spend: a run of a Scenario model spends the user's Scenario credits, and the app asks the user before it spends. Never start a run the user did not ask for.

## Inspect-first prerequisites
Read the Scenario help page first (`search_help` "Scenario"). Check what the user already has before making anything new:
- the `credits` tool gives the credits left;
- `search-library` finds assets they made before (the user sees the same library in *Library*, location *Scenario*);
- `list_models` lists the Scenario models already in the Model menu. Every other public Scenario model is in the Model menu's *Browse models…*, which the user adds with one pick.

If a tool answers that the user is signed out, tell them where to sign in:
- a text search in `search-library`, or `send-to-scenario`: *Sign in* inside the Scenario panel, which these need even when the rest reads with Settings;
- `credits`, `add-to-canvas` or a `search-library` without text: *Scenario panel* in Settings ▸ Providers, or inside the Scenario panel;
- a model run: the Scenario provider in Settings ▸ Providers.

## Decision procedure
1. Assets from Scenario: `search-library` with the user's words and a kind, then `add-to-canvas` with the ids they chose. Both are free.
2. Something new: pick the Scenario model that fits the kind and set it on a generator card. Prefer a model already in the Model menu (`list_models`); if none fits, ask the user to add one from *Browse models…*, which lists Scenario's whole catalog.

   Run one output first; run more only when the user asks.
3. Keeping work on Scenario: `send-to-scenario` with the card ids. It uploads each card's result to the user's Scenario library.

## Safety and cost boundaries
Searching, adding to the canvas, sending to Scenario and reading credits cost nothing. A model run costs credits: say which model and how many outputs before you start one, and keep to one output unless asked. Never sign the user in or out, and never ask for a key or a password.

## Verification contract
After `add-to-canvas`, the answer lists the new card ids: check they are on the canvas. After a run, check the card holds a result and no error. After `send-to-scenario`, report the new asset ids. Report a refusal as Scenario's own message (credits, access, a model Scenario does not have).

## Handoff and recovery
A signed-out answer: ask the user to sign in, then try again. A run that fails with "no such endpoint": that Scenario environment does not have the model, so suggest another one in the same list. Running out of credits: tell the user; *Get more credits* in the Scenario panel's ⋯ menu opens Scenario's plans page.
