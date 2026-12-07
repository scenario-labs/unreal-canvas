"use strict";
// Copyright (c) 2026 Scenario Inc. Licensed under the MIT License.
//
// The Scenario panel's own logic (panel/scenario.js): its reads through
// Unreal Canvas with the extension's sign-in, and the project a team starts
// on. Run: node --test "tools/tests/*.test.js"

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const S = require(path.join(__dirname, "..", "..", "panel", "scenario.js"));

const config = { api: "https://api.example.com/v1" };

test("teams are read through the app with the extension's sign-in", async () => {
  const reads = [];
  const api = S.createApi({ config, appGet: async (url) => { reads.push(url); return { status: 200, json: { teams: [{ id: "team-test" }] } }; } });
  assert.deepEqual(await api.teams(), [{ id: "team-test" }]);
  assert.deepEqual(reads, ["https://api.example.com/v1/teams"]);
});

test("signed out of Scenario panel, a read says where to sign in", async () => {
  for (const appGet of [async () => { throw new Error("NotGranted"); }, async () => ({ status: 401, json: {} })]) {
    const api = S.createApi({ config, appGet });
    await assert.rejects(api.teams(), { code: "SignedOut", message: /Scenario panel/ });
  }
});

test("an API refusal comes back with Scenario's reason", async () => {
  const api = S.createApi({ config, appGet: async () => ({ status: 403, json: { reason: "You cannot access this team" } }) });
  await assert.rejects(api.teams(), { code: "Scenario", status: 403, message: "You cannot access this team" });
});

test("a team starts on its own project, else its first", () => {
  assert.equal(S.defaultProject({ id: "t1", projects: [{ id: "p1" }, { id: "t1" }] }), "t1");
  assert.equal(S.defaultProject({ id: "t2", projects: [{ id: "p2" }, { id: "p3" }] }), "p2");
  assert.equal(S.defaultProject({ id: "t3" }), "");
});
