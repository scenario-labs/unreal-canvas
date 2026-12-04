// Copyright (c) 2026 Scenario Inc. Licensed under the MIT License.
//
// The Scenario Project card's rules (code-src/cards.mjs). Run: node --test "tools/tests/*.test.*js"

import test from "node:test";
import assert from "node:assert/strict";

import { projectOptions, projectTitle, trainedOptions } from "../../code-src/cards.mjs";

const teams = [{ id: "t1", name: "Studio", projects: [{ id: "p1", name: "Props" }, { id: "p2", name: "Sets" }] }, { id: "t2", name: "Solo", projects: [] }];

test("projects are listed per team", () => {
  const options = projectOptions(teams);
  assert.deepEqual(options.map((o) => [o.value, o.label, o.group, o.title]), [["p1", "Props", "Studio", "Studio / Props"], ["p2", "Sets", "Studio", "Studio / Sets"]]);
});

test("the card names the picked team and project, or asks for one", () => {
  const options = projectOptions(teams);
  assert.equal(projectTitle(options, "p2"), "Studio / Sets");
  assert.equal(projectTitle(options, ""), "Pick your Scenario team and project");
  assert.match(projectTitle(options, "gone"), /no longer available/);
});

test("a project's own models are offered next to Scenario's, only when it has some", () => {
  assert.deepEqual(trainedOptions([]), []);
  assert.deepEqual(trainedOptions([{ id: "m0", name: "Draft", status: "training", type: "flux.2-dev-lora" }]), []);
  const options = trainedOptions([
    { id: "m1", name: "Studio Style", status: "trained", privacy: "private", type: "flux.2-dev-lora" },
    { id: "m2", name: "Hero Mix", status: "trained", privacy: "private", type: "flux.1-composition" },
    { id: "m3", name: "Narrator", status: "trained", privacy: "private", type: "elevenlabs-voice" },
  ]);
  assert.deepEqual(options.map((o) => [o.value, o.label, o.detail ?? null]), [["", "Scenario models", null], ["m2", "Hero Mix", "Composition"], ["m1", "Studio Style", "LoRA"]]);
});
