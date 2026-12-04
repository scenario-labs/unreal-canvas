// Copyright (c) 2026 Scenario Inc. Licensed under the MIT License.
//
// The Scenario cards' rules, with no app or network in sight so Node tests them:
// which models a card offers, the project list, a model's fields, the request
// body and the result's file name.

/** One card kind per kind of result. `capabilities` are Scenario's, any one of which a model needs. */
export const KINDS = [
  { kind: "scenario.image", label: "Scenario Image", output: "image", ext: "png",
    capabilities: ["txt2img", "img2img"],
    description: "Makes a picture with any Scenario image model, in the Scenario team and project you pick." },
  { kind: "scenario.mesh", label: "Scenario 3D", output: "mesh", ext: "glb",
    capabilities: ["txt23d", "img23d"],
    description: "Makes a 3D model with any Scenario 3D model, in the Scenario team and project you pick." },
  { kind: "scenario.video", label: "Scenario Video", output: "video", ext: "mp4",
    capabilities: ["txt2video", "img2video"],
    description: "Makes a video with any Scenario video model, in the Scenario team and project you pick." },
  { kind: "scenario.audio", label: "Scenario Audio", output: "audio", ext: "mp3",
    capabilities: ["txt2audio"],
    description: "Makes a sound or a piece of music with any Scenario audio model, in the Scenario team and project you pick." },
];

/**
 * The models a card of `kind` offers, by name: Scenario's own and partner models
 * (type `custom`), which run through /generate/custom. A search keeps those
 * whose name holds every word typed.
 */
export function modelsFor(models, kind, search = "") {
  const wanted = new Set(kind.capabilities);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return models
    .filter((m) => (m.type ?? "custom") === "custom" && (m.capabilities ?? []).some((c) => wanted.has(c)))
    .filter((m) => words.every((w) => String(m.name ?? m.id).toLowerCase().includes(w)))
    .sort((a, b) => String(a.name ?? a.id).localeCompare(String(b.name ?? b.id)));
}

/** Every project the user can pick, as dropdown options grouped by team. */
export function projectOptions(teams) {
  const options = [];
  for (const team of teams ?? []) {
    for (const project of team.projects ?? []) {
      options.push({ value: project.id, label: project.name, group: team.name, title: `${team.name} / ${project.name}` });
    }
  }
  return options;
}

const PICTURE = /\.(png|jpe?g|webp)$/i;

/** The picture a card shows now: the first picture file of its active result. */
export function pictureOf(node) {
  const results = node?.results ?? [];
  const result = results[node?.activeResultIndex] ?? results[results.length - 1];
  return (result?.files ?? []).find((file) => PICTURE.test(String(file).split(/[?#]/)[0]));
}

/**
 * The cards of one or more canvases that show a picture, as dropdown options,
 * `selfId` left out: a card on a canvas has no pins, so it takes its picture
 * from one of them.
 */
export function pictureCards(canvases, selfId) {
  const seen = new Map();
  const listed = new Set();
  const options = [];
  for (const node of [canvases].flat().flatMap((canvas) => canvas?.nodes ?? [])) {
    if (node.id === selfId || listed.has(node.id) || node.archivedAt || !pictureOf(node)) continue;
    listed.add(node.id);
    let name = String(node.name || "Picture");
    const prompt = typeof node.params?.prompt === "string" ? node.params.prompt.trim() : "";
    if (prompt && !name.startsWith(prompt.slice(0, 16))) {
      name += `: ${prompt.length > 40 ? `${prompt.slice(0, 40).trimEnd()}...` : prompt}`;
    }
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    options.push({ value: node.id, label: count > 1 ? `${name} (${count})` : name });
  }
  return options;
}

/** The input a wired picture goes to: the model's first picture input, if it has one. */
export function pictureInput(model) {
  return (model?.inputs ?? []).find((i) => (i.type === "file" || i.type === "file_array") && (i.kind ?? "image") === "image");
}

/** The model's own settings the card shows: plain values only, the prompt and the picture apart. */
export function fieldsFor(model) {
  const picture = pictureInput(model);
  return (model?.inputs ?? []).flatMap((input) => {
    if (input.name === "prompt" || input === picture) return [];
    const base = { name: input.name, label: input.label ?? input.name, default: input.default, description: input.description };
    if (Array.isArray(input.allowedValues) && input.allowedValues.length && (input.type === "string" || input.type === "number")) {
      return [{ ...base, control: "select", options: input.allowedValues.map(String), number: input.type === "number" }];
    }
    if (input.type === "number") return [{ ...base, control: "number", min: input.min, max: input.max, step: input.step }];
    if (input.type === "boolean") return [{ ...base, control: "checkbox" }];
    if (input.type === "string") return [{ ...base, control: "text" }];
    return [];
  });
}

/** Card params that hold a model field, so they never clash with the card's own. */
export const FIELD_PREFIX = "field_";

/** The generate request's body: the prompt, the uploaded picture and the fields the user set. */
export function requestBody(model, params, prompt, pictureAssetId) {
  const body = {};
  const inputs = model?.inputs ?? [];
  if (prompt && inputs.some((i) => i.name === "prompt")) body.prompt = prompt;
  const picture = pictureInput(model);
  if (pictureAssetId && picture) body[picture.name] = picture.type === "file_array" ? [pictureAssetId] : pictureAssetId;
  for (const field of fieldsFor(model)) {
    const value = params?.[FIELD_PREFIX + field.name];
    if (value === undefined || value === "" || value === null) continue;
    body[field.name] = field.control === "select" && field.number ? Number(value) : value;
  }
  return body;
}

const EXTENSIONS = {
  "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp",
  "model/gltf-binary": "glb", "model/gltf+json": "gltf", "application/octet-stream": null,
  "video/mp4": "mp4", "video/webm": "webm", "audio/mpeg": "mp3", "audio/wav": "wav", "audio/x-wav": "wav",
};

/** The result file's name, from the asset's type, else the card's usual extension. */
export function outputName(asset, kind) {
  const ext = EXTENSIONS[asset?.mimeType] ?? kind.ext;
  return `scenario-${asset?.id ?? "result"}.${ext}`;
}

/** The job's state: done, failed (with Scenario's message) or still running (with its progress). */
export function jobState(job) {
  const status = String(job?.status ?? "");
  if (status === "success") return { done: true };
  if (["failed", "failure", "canceled"].includes(status)) {
    return { failed: true, message: job?.metadata?.error || `The Scenario job ended as ${status}.` };
  }
  const progress = Number(job?.progress);
  return { running: true, fraction: Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : null, status };
}
