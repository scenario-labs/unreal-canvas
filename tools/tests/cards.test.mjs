// Copyright (c) 2026 Scenario Inc. Licensed under the MIT License.
//
// The Scenario cards' rules (code-src/cards.mjs). Run: node --test "tools/tests/*.test.*js"

import test from "node:test";
import assert from "node:assert/strict";

import {
  KINDS, FIELD_PREFIX, modelsFor, projectOptions, pictureInput, pictureOf, pictureCards, fieldsFor, requestBody, outputName, jobState,
} from "../../code-src/cards.mjs";

const mesh = KINDS.find((k) => k.output === "mesh");
const image = KINDS.find((k) => k.output === "image");

const hy3d = {
  id: "model_hunyuan", name: "Hy3D 3.1 Pro", capabilities: ["img23d"],
  inputs: [
    { name: "image", type: "file", kind: "image", required: { always: true } },
    { name: "faceCount", type: "number", min: 40000, max: 1500000, default: 500000 },
    { name: "pbr", type: "boolean", default: false },
    { name: "texture", type: "string", allowedValues: ["none", "basic", "pbr"], default: "basic" },
    { name: "seeds", type: "number_array" },
  ],
};

test("a card offers only the models whose capabilities fit its kind, by name", () => {
  const models = [hy3d, { id: "b", name: "Alpha Image", capabilities: ["txt2img"] }, { id: "c", name: "Beta 3D", capabilities: ["txt23d"] }];
  assert.deepEqual(modelsFor(models, mesh).map((m) => m.id), ["c", "model_hunyuan"]);
  assert.deepEqual(modelsFor(models, image).map((m) => m.id), ["b"]);
  assert.deepEqual(modelsFor(models, mesh, "pro hy3d").map((m) => m.id), ["model_hunyuan"]);
  const style = { id: "s", name: "3D Chibis", type: "sd-xl-lora", capabilities: ["txt2img"] };
  assert.deepEqual(modelsFor([style, models[1]], image).map((m) => m.id), ["b"]);
});

test("projects are listed per team", () => {
  const options = projectOptions([{ id: "t1", name: "Studio", projects: [{ id: "p1", name: "Props" }, { id: "p2", name: "Sets" }] }, { id: "t2", name: "Solo", projects: [] }]);
  assert.deepEqual(options.map((o) => [o.value, o.label, o.group, o.title]), [["p1", "Props", "Studio", "Studio / Props"], ["p2", "Sets", "Studio", "Studio / Sets"]]);
});

test("the wired picture goes to the first picture input, and the other inputs become fields", () => {
  assert.equal(pictureInput(hy3d).name, "image");
  assert.deepEqual(fieldsFor(hy3d).map((f) => [f.name, f.control]), [["faceCount", "number"], ["pbr", "checkbox"], ["texture", "select"]]);
});

test("the request carries the prompt only when the model takes one, the picture and the fields set", () => {
  const params = { [FIELD_PREFIX + "faceCount"]: 800000, [FIELD_PREFIX + "texture"]: "pbr", [FIELD_PREFIX + "pbr"]: "" };
  assert.deepEqual(requestBody(hy3d, params, "a shrine", "asset_1"), { image: "asset_1", faceCount: 800000, texture: "pbr" });
  const text = { inputs: [{ name: "prompt", type: "string" }, { name: "images", type: "file_array", kind: "image" }] };
  assert.deepEqual(requestBody(text, {}, "a cat", "asset_2"), { prompt: "a cat", images: ["asset_2"] });
});

test("a result is named after its asset, with its type's extension", () => {
  assert.equal(outputName({ id: "asset_x", mimeType: "model/gltf-binary" }, mesh), "scenario-asset_x.glb");
  assert.equal(outputName({ id: "asset_y", mimeType: "something/else" }, image), "scenario-asset_y.png");
});

test("a job is done, failed with Scenario's message, or running with its progress", () => {
  assert.deepEqual(jobState({ status: "success" }), { done: true });
  assert.deepEqual(jobState({ status: "failure", metadata: { error: "Out of credits" } }), { failed: true, message: "Out of credits" });
  assert.deepEqual(jobState({ status: "in-progress", progress: 0.4 }), { running: true, fraction: 0.4, status: "in-progress" });
  assert.equal(jobState({ status: "queued" }).fraction, null);
});

test("a card takes its picture from another card of the canvas that shows one", () => {
  const shown = (id, name, files, extra = {}) => ({ id, name, activeResultIndex: 0, results: [{ files }], ...extra });
  const canvas = {
    nodes: [
      shown("a", "Shrine", ["C:/cache/a.png"]),
      shown("b", "Shrine", ["C:/cache/b.webp?v=2"]),
      shown("c", "Notes", ["C:/cache/c.txt"]),
      shown("d", "Old", ["C:/cache/d.png"], { archivedAt: 1 }),
      { id: "e", name: "Empty", results: [] },
      shown("self", "Scenario 3D", ["C:/cache/self.png"]),
      shown("f", "Scenario Image", ["C:/cache/f.jpg"], { params: { prompt: "A carved sandstone shrine with a golden dome, full view" } }),
    ],
  };
  assert.deepEqual(pictureCards(canvas, "self"), [
    { value: "a", label: "Shrine" },
    { value: "b", label: "Shrine (2)" },
    { value: "f", label: "Scenario Image: A carved sandstone shrine with a golden..." },
  ]);
  // A stack's canvas and the tab's: each card once.
  const stack = { nodes: [shown("g", "Stacked", ["C:/cache/g.png"]), canvas.nodes[0]] };
  assert.deepEqual(pictureCards([stack, canvas], "self").map((o) => o.value), ["g", "a", "b", "f"]);
  assert.equal(pictureOf(canvas.nodes[1]), "C:/cache/b.webp?v=2");
  assert.equal(pictureOf({ results: [{ files: ["x.jpg"] }, { files: ["y.png"] }], activeResultIndex: 1 }), "y.png");
  assert.equal(pictureOf({ results: [] }), undefined);
});
