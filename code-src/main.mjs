// Copyright (c) 2026 Scenario Inc. Licensed under the MIT License.
//
// The Scenario cards: one card kind per kind of result (image, 3D, video,
// audio), which runs any Scenario model in the team and project the user picks.
// Unreal Canvas loads code/main.js, the build of this file (npm run build), as
// the extension's app code. Every call to Scenario goes through the SDK, and
// the SDK's requests go through Unreal Canvas, which attaches the extension's
// sign-in: this code never sees a token.

import { createElement as h, useEffect, useState } from "react";
import {
  registerNodeKind, baseNode, pin, getPlatform, loadSignal, useCanvasStore, useShallow,
  ParamRow, CustomSelect, CheckboxParamInput, NumericParamInput, useParamHelpers, sectionHeaderStyle, inputStyle,
} from "@merlin/plugin-api";
import Scenario from "@scenario-labs/sdk";

import {
  KINDS, FIELD_PREFIX, modelsFor, projectOptions, pictureInput, pictureOf, pictureCards, fieldsFor, requestBody,
  outputName, jobState,
} from "./cards.mjs";

/** The extension's sign-in (schemas/auth/account.json), which lists the API in its proxyOrigins. */
const SIGN_IN = "scenario.canvas.account";
const API = "https://api.cloud.scenario.com/v1";
const DEFAULT_PROJECT_KEY = "scenario.canvas.projectId";

/**
 * The SDK's fetch: API requests go through Unreal Canvas with the sign-in
 * attached; others (the storage upload, a result's download) go out as they
 * are, through Unreal Canvas only when the page may not reach them itself.
 */
async function viaCanvas(url, init = {}) {
  const target = String(typeof url === "string" ? url : url.url ?? url);
  const headers = new Headers(init.headers);
  headers.delete("authorization");
  const platform = await getPlatform();
  if (target.startsWith(API + "/") || target === API) {
    const answer = await platform.http.fetch(target, { ...init, headers, auth: SIGN_IN });
    if (answer.status === 412 && answer.headers.get("x-merlin-auth-missing")) {
      throw new Error("Sign in to Scenario first: Settings > Model providers > Scenario account.");
    }
    return answer;
  }
  try {
    return await fetch(target, { ...init, headers });
  } catch {
    return platform.http.fetch(target, { ...init, headers });
  }
}

// The SDK wants a credential to send; Unreal Canvas replaces it with the sign-in's.
const scenario = new Scenario({ bearerAuth: "unreal-canvas", baseURL: API, fetch: viaCanvas, maxRetries: 2 });

// The team and project list and the model catalog, read once per load.
let catalog;
function loadCatalog() {
  catalog ??= (async () => {
    const { teams = [] } = await scenario.teams.list();
    const withProjects = await Promise.all(teams.map(async (team) => {
      if (Array.isArray(team.projects) && team.projects.length) return team;
      const projects = [];
      for await (const project of scenario.projects.list({ teamId: team.id })) projects.push(project);
      return { ...team, projects };
    }));
    const models = [];
    for await (const model of scenario.models.list({ privacy: "public", pageSize: 100 })) models.push(model);
    return { teams: withProjects, models };
  })();
  catalog.catch(() => { catalog = undefined; });
  return catalog;
}

const modelDetails = new Map();
function loadModel(modelId, projectId) {
  const key = `${projectId}|${modelId}`;
  if (!modelDetails.has(key)) {
    const promise = scenario.models.retrieve(modelId, { projectId }).then((answer) => answer.model);
    promise.catch(() => modelDetails.delete(key));
    modelDetails.set(key, promise);
  }
  return modelDetails.get(key);
}

function rememberedProject() {
  try { return globalThis.localStorage?.getItem(DEFAULT_PROJECT_KEY) ?? ""; } catch { return ""; }
}

function rememberProject(projectId) {
  try { globalThis.localStorage?.setItem(DEFAULT_PROJECT_KEY, projectId); } catch { /* the default stays as it was */ }
}

function useAsync(load, deps) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    setState({ loading: true });
    Promise.resolve().then(load).then(
      (value) => live && setState({ value }),
      (error) => live && setState({ error: String(error?.message ?? error) }),
    );
    return () => { live = false; };
  }, deps);
  return state;
}

const note = (text, tone) => h("div", { style: { padding: "4px 0", fontSize: 12, color: tone === "error" ? "var(--color-error-text)" : "var(--color-text-secondary)" } }, text);

function FieldInput({ field, value, setParam }) {
  const key = FIELD_PREFIX + field.name;
  if (field.control === "select") {
    return h(CustomSelect, {
      value: value === undefined ? String(field.default ?? "") : String(value),
      options: field.options.map((o) => ({ value: o, label: o })),
      onChange: (v) => setParam(key, v), "aria-label": field.label,
    });
  }
  if (field.control === "number") {
    return h(NumericParamInput, {
      value: Number(value ?? field.default ?? 0), min: field.min, max: field.max, step: field.step,
      ariaLabel: field.label, onCommit: (v) => setParam(key, v),
    });
  }
  if (field.control === "checkbox") {
    return h(CheckboxParamInput, { checked: Boolean(value ?? field.default), onChange: (v) => setParam(key, v), ariaLabel: field.label });
  }
  return h("input", {
    style: inputStyle, defaultValue: String(value ?? field.default ?? ""), "aria-label": field.label,
    onBlur: (e) => setParam(key, e.target.value),
  });
}

function makeEditor(kind) {
  return function ScenarioEditor({ node, canvasId, canvas }) {
    const { setParam } = useParamHelpers(canvasId, node.id, node.pins);
    const params = node.params ?? {};
    const lists = useAsync(loadCatalog, []);
    const model = useAsync(
      () => (params.modelId && params.projectId ? loadModel(params.modelId, params.projectId) : null),
      [params.modelId, params.projectId],
    );
    const [price, setPrice] = useState("");
    const [search, setSearch] = useState("");
    // Pictures come from the canvas that holds the card (a stack has a canvas of its own) and the
    // one open in the tab: once a card has a result, its Inspector edits a copy on a canvas of its
    // own, which `canvas` is then.
    const shown = useCanvasStore(useShallow((s) => Object.values(s.canvases).filter(
      (c) => c.id === s.activeCanvasId || c.nodes.some((n) => n.id === node.id))));

    if (lists.loading) return note("Loading your Scenario teams and models...");
    if (lists.error) return note(lists.error, "error");
    const projects = projectOptions(lists.value.teams);
    const models = modelsFor(lists.value.models, kind, search).map((m) => ({ value: m.id, label: m.name ?? m.id }));
    const chosen = lists.value.models.find((m) => m.id === params.modelId);
    if (chosen && !models.some((m) => m.value === chosen.id)) models.unshift({ value: chosen.id, label: chosen.name ?? chosen.id });
    const fields = model.value ? fieldsFor(model.value) : [];
    const takesPicture = Boolean(model.value && pictureInput(model.value));
    const pictures = [{ value: "", label: "None" }, ...pictureCards(shown.length ? shown : canvas, node.id)];

    const checkPrice = async () => {
      setPrice("Checking...");
      try {
        // A dry run checks that a picture exists: the picked one is uploaded (free), and the run reuses it.
        const picture = pictureInput(model.value);
        const address = picture ? pictureOfCard(params.pictureFrom) : undefined;
        if (!address && picture?.required) {
          setPrice("Pick a Picture first: this model needs one.");
          return;
        }
        const assetId = address ? await uploadPicture(address, params.projectId) : undefined;
        const body = requestBody(model.value, params, params.prompt, assetId);
        const answer = await scenario.generate.runModel(params.modelId, { body, projectId: params.projectId, dryRun: "true" }, { maxRetries: 0 });
        setPrice(`${answer.creativeUnitsCost ?? "?"} CU per run`);
      } catch (error) {
        setPrice(String(error?.message ?? error));
      }
    };

    return h("div", null,
      h("div", { style: sectionHeaderStyle }, kind.label),
      h(ParamRow, { label: "Project", paramKey: "projectId" },
        h(CustomSelect, {
          value: params.projectId ?? "", options: projects, "aria-label": "Scenario team and project",
          onChange: (v) => { setParam("projectId", v); rememberProject(v); },
        })),
      h(ParamRow, { label: "Find" },
        h("input", { style: inputStyle, value: search, placeholder: "Search models", "aria-label": "Search Scenario models", onChange: (e) => setSearch(e.target.value) })),
      h(ParamRow, { label: "Model", paramKey: "modelId" },
        h(CustomSelect, { value: params.modelId ?? "", options: models, "aria-label": "Scenario model", onChange: (v) => setParam("modelId", v) })),
      h(ParamRow, { label: "Prompt", paramKey: "prompt" },
        h("textarea", {
          style: { ...inputStyle, minHeight: 64, resize: "vertical" }, defaultValue: String(params.prompt ?? ""),
          "aria-label": "Prompt", onBlur: (e) => setParam("prompt", e.target.value),
        })),
      takesPicture
        ? h(ParamRow, { label: "Picture", paramKey: "pictureFrom" },
          h(CustomSelect, {
            value: params.pictureFrom ?? "", options: pictures, "aria-label": "The card whose picture the model takes",
            onChange: (v) => setParam("pictureFrom", v),
          }))
        : null,
      model.error ? note(model.error, "error") : null,
      ...fields.map((field) => h(ParamRow, { key: field.name, label: field.label, paramKey: FIELD_PREFIX + field.name },
        h(FieldInput, { field, value: params[FIELD_PREFIX + field.name], setParam }))),
      params.modelId && params.projectId && model.value
        ? h("div", { style: { display: "flex", gap: 8, alignItems: "center", padding: "6px 0" } },
          h("button", { type: "button", onClick: checkPrice, style: { ...inputStyle, width: "auto", cursor: "pointer" } }, "Check price"),
          price ? note(price) : null)
        : null,
    );
  };
}

function makeFace(kind) {
  return function ScenarioFace({ node }) {
    const lists = useAsync(loadCatalog, []);
    const params = node.params ?? {};
    const model = lists.value?.models.find((m) => m.id === params.modelId);
    const project = lists.value && projectOptions(lists.value.teams).find((p) => p.value === params.projectId);
    const text = model ? `${model.name} · ${project?.title ?? "pick a project"}` : "Pick a Scenario model in the Inspector";
    return h("div", { style: { padding: "6px 8px", fontSize: 12, color: "var(--color-text-secondary)" } }, text);
  };
}

async function readPicture(address) {
  const platform = await getPlatform();
  const answer = await fetch(platform.convertFileSrc(address));
  if (!answer.ok) throw new Error(`Could not read the picture (${answer.status}).`);
  return answer.blob();
}

// A picture is uploaded once per project: the price check and the run reuse its Scenario asset.
const uploads = new Map();
function uploadPicture(address, projectId, signal) {
  const key = `${projectId}|${address}`;
  if (!uploads.has(key)) {
    const promise = (async () => {
      const picture = await readPicture(address);
      const { asset } = await scenario.uploads.uploadFile(
        { file: picture, fileName: "canvas-input.png", contentType: picture.type || "image/png", kind: "image" },
        { query: { projectId }, signal },
      );
      return asset.id;
    })();
    promise.catch(() => uploads.delete(key));
    uploads.set(key, promise);
  }
  return uploads.get(key);
}

/** The picture of the card `nodeId`, on whichever canvas holds it. */
function pictureOfCard(nodeId) {
  if (!nodeId) return undefined;
  for (const canvas of Object.values(useCanvasStore.getState().canvases)) {
    const node = canvas.nodes.find((n) => n.id === nodeId);
    if (node) return pictureOf(node);
  }
  return undefined;
}

const pause = (ms, signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason ?? new Error("Stopped.")); }, { once: true });
});

function makeAdapter(kind) {
  return {
    handles: [kind.kind],
    run: async ({ node, inputs, signal, onProgress }) => {
      const params = node.params ?? {};
      const { projectId, modelId } = params;
      if (!projectId) throw new Error("Pick a Scenario team and project in the card's settings.");
      if (!modelId) throw new Error("Pick a Scenario model in the card's settings.");
      const model = await loadModel(modelId, projectId);

      // In a graph, the picture wired in; on a canvas, the picture of the card picked in the settings.
      const address = typeof inputs.image === "string" ? inputs.image : pictureOfCard(params.pictureFrom);
      if (!address && pictureInput(model)?.required) {
        throw new Error("This model needs a picture: pick a card in Picture, in the card's settings.");
      }
      let pictureAssetId;
      if (address && pictureInput(model)) {
        onProgress?.({ message: "Uploading the picture to Scenario..." });
        pictureAssetId = await uploadPicture(address, projectId, signal);
      }
      const prompt = typeof inputs.prompt === "string" && inputs.prompt.trim() ? inputs.prompt : params.prompt;
      const body = requestBody(model, params, prompt, pictureAssetId);

      // A paid request: sent once, never retried.
      onProgress?.({ message: "Sent to Scenario" });
      const { job } = await scenario.generate.runModel(modelId, { body, projectId }, { maxRetries: 0, signal });
      const jobId = job.jobId;
      let current = job;
      for (;;) {
        const state = jobState(current);
        if (state.done) break;
        if (state.failed) throw new Error(state.message);
        onProgress?.({ fraction: state.fraction, message: `Scenario: ${state.status || "queued"}` });
        try {
          await pause(3000, signal);
        } catch (error) {
          await scenario.jobs.triggerAction(jobId, { action: "cancel", projectId }).catch(() => {});
          throw error;
        }
        current = (await scenario.jobs.retrieve(jobId, { projectId })).job;
      }

      const assetIds = current.metadata?.assetIds ?? [];
      if (!assetIds.length) throw new Error("The Scenario job finished without a result.");
      const { asset } = await scenario.assets.retrieve(assetIds[0], { projectId });
      const download = await viaCanvas(asset.url, { signal });
      if (!download.ok) throw new Error(`Could not download the result from Scenario (${download.status}).`);
      return {
        outputFiles: { [outputName(asset, kind)]: await download.blob() },
        metadata: { scenarioJobId: jobId, scenarioAssetIds: assetIds, scenarioModelId: modelId, scenarioProjectId: projectId },
      };
    },
  };
}

for (const kind of KINDS) {
  const pins = [pin("prompt", "text", "input")];
  if (kind.output !== "audio") pins.push(pin("image", "image", "input"));
  pins.push(pin("result", kind.output, "output"));
  registerNodeKind({
    kind: kind.kind,
    meta: { label: kind.label, color: "#ff7a45", category: "Generate", description: kind.description },
    factory: (position = { x: 0, y: 0 }) => baseNode(kind.kind, kind.label, position, pins.map((p) => ({ ...p })), {
      projectId: rememberedProject(), modelId: "", prompt: "",
    }),
    traits: { canvasPlacement: true, isGeneration: true, inlineControls: makeFace(kind), inlineControlsHeight: 30 },
    editor: makeEditor(kind),
    adapter: makeAdapter(kind),
  });
}

loadSignal?.addEventListener?.("abort", () => { catalog = undefined; modelDetails.clear(); uploads.clear(); });
