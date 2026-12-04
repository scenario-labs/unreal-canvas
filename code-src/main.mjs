// Copyright (c) 2026 Scenario Inc. Licensed under the MIT License.
//
// The Scenario Project card: where the user picks the Scenario team and project
// that Scenario models work in. Generation stays Unreal Canvas's own: its
// prompt bar, its model menu and its cards. Unreal Canvas loads code/main.js,
// the build of this file (npm run build), as the extension's app code. The
// team and project list comes through the SDK, whose requests go through
// Unreal Canvas with the extension's sign-in: this code never sees a token.

import { createElement as h, useEffect, useState } from "react";
import {
  registerNodeKind, baseNode, pin, getPlatform, loadSignal,
  ParamRow, CustomSelect, useParamHelpers, sectionHeaderStyle,
} from "@merlin/plugin-api";
import Scenario from "@scenario-labs/sdk";

import { projectOptions, projectTitle, trainedOptions } from "./cards.mjs";

/** The extension's sign-in (schemas/auth/account.json), which lists the API in its proxyOrigins. */
const SIGN_IN = "scenario.canvas.account";
const API = "https://api.cloud.scenario.com/v1";
const KIND = "scenario.project";
const STORED_PROJECT_KEY = "scenario.canvas.projectId";
const STORED_MODEL_KEY = "scenario.canvas.trainedModelId";

/** The SDK's fetch: every request goes through Unreal Canvas, which attaches the sign-in. */
async function viaCanvas(url, init = {}) {
  const target = String(typeof url === "string" ? url : url.url ?? url);
  const headers = new Headers(init.headers);
  headers.delete("authorization");
  const platform = await getPlatform();
  const answer = await platform.http.fetch(target, { ...init, headers, auth: SIGN_IN });
  if (answer.status === 412 && answer.headers.get("x-merlin-auth-missing")) {
    throw new Error("Sign in to Scenario first: Settings > Model providers > Scenario account.");
  }
  return answer;
}

// The SDK wants a credential to send; Unreal Canvas replaces it with the sign-in's.
const scenario = new Scenario({ bearerAuth: "unreal-canvas", baseURL: API, fetch: viaCanvas, maxRetries: 2 });

// The user's teams and their projects, read once per load.
let teamsList;
function loadTeams() {
  teamsList ??= (async () => {
    const { teams = [] } = await scenario.teams.list();
    return Promise.all(teams.map(async (team) => {
      if (Array.isArray(team.projects) && team.projects.length) return team;
      const projects = [];
      for await (const project of scenario.projects.list({ teamId: team.id })) projects.push(project);
      return { ...team, projects };
    }));
  })();
  teamsList.catch(() => { teamsList = undefined; });
  return teamsList;
}

// A project's own models, read once per load and project.
const ownModels = new Map();
function loadOwnModels(projectId) {
  if (!ownModels.has(projectId)) {
    const promise = (async () => {
      const models = [];
      for await (const model of scenario.models.list({ projectId, privacy: "private", status: "trained", pageSize: 100 })) models.push(model);
      return models;
    })();
    promise.catch(() => ownModels.delete(projectId));
    ownModels.set(projectId, promise);
  }
  return ownModels.get(projectId);
}

/** The picks made last, kept in Unreal Canvas's storage for the next card and the next session. */
function stored(key) {
  try { return globalThis.localStorage?.getItem(key) ?? ""; } catch { return ""; }
}

function store(key, value) {
  try { globalThis.localStorage?.setItem(key, value); } catch { /* the stored pick stays as it was */ }
}

function useTeams() {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    loadTeams().then(
      (teams) => live && setState({ options: projectOptions(teams) }),
      (error) => live && setState({ error: String(error?.message ?? error) }),
    );
    return () => { live = false; };
  }, []);
  return state;
}

const note = (text, tone) => h("div", {
  style: { padding: "4px 8px", fontSize: 12, color: tone === "error" ? "var(--color-error-text)" : "var(--color-text-secondary)" },
}, text);

function ProjectSelect({ node, canvasId }) {
  const { setParam } = useParamHelpers(canvasId, node.id, node.pins);
  const teams = useTeams();
  if (teams.loading) return note("Loading your Scenario teams...");
  if (teams.error) return note(teams.error, "error");
  return h(CustomSelect, {
    value: node.params?.projectId ?? "", options: teams.options, "aria-label": "Scenario team and project",
    onChange: (projectId) => {
      setParam("projectId", projectId);
      setParam("trainedModelId", "");
      store(STORED_PROJECT_KEY, projectId);
      store(STORED_MODEL_KEY, "");
    },
  });
}

function useOwnModels(projectId) {
  const [state, setState] = useState({ options: [] });
  useEffect(() => {
    let live = true;
    setState({ options: [] });
    if (projectId) {
      loadOwnModels(projectId).then(
        (models) => live && setState({ options: trainedOptions(models) }),
        () => live && setState({ options: [] }),
      );
    }
    return () => { live = false; };
  }, [projectId]);
  return state.options;
}

// Shown only when the picked project has models of its own.
function ModelSelect({ node, canvasId, options }) {
  const { setParam } = useParamHelpers(canvasId, node.id, node.pins);
  return h(CustomSelect, {
    value: node.params?.trainedModelId ?? "", "aria-label": "Scenario models or one of the project's own",
    options: options.map((o) => ({ value: o.value, label: o.detail ? `${o.label} (${o.detail})` : o.label, group: o.group })),
    onChange: (modelId) => { setParam("trainedModelId", modelId); store(STORED_MODEL_KEY, modelId); },
  });
}

// The card's face: what is picked, and the lists to pick from.
function ProjectFace({ node, canvasId }) {
  const teams = useTeams();
  const models = useOwnModels(node.params?.projectId);
  const title = teams.options ? projectTitle(teams.options, node.params?.projectId) : "";
  return h("div", { style: { display: "flex", flexDirection: "column", gap: 6, padding: "6px 8px" } },
    title ? h("div", { style: { fontSize: 12, color: "var(--color-text-secondary)" } }, title) : null,
    h(ProjectSelect, { node, canvasId }),
    models.length ? h(ModelSelect, { node, canvasId, options: models }) : null);
}

// Its section in the Inspector.
function ProjectEditor({ node, canvasId }) {
  const models = useOwnModels(node.params?.projectId);
  return h("div", null,
    h("div", { style: sectionHeaderStyle }, "Scenario Project"),
    h(ParamRow, { label: "Project", paramKey: "projectId" }, h(ProjectSelect, { node, canvasId })),
    models.length
      ? h(ParamRow, { label: "Model", paramKey: "trainedModelId" }, h(ModelSelect, { node, canvasId, options: models }))
      : null);
}

registerNodeKind({
  kind: KIND,
  meta: {
    label: "Scenario Project", color: "#ff7a45", category: "Input",
    description: "The Scenario team and project that Scenario models work in, and one of the project's own models if it has any.",
  },
  factory: (position = { x: 0, y: 0 }) => baseNode(KIND, "Scenario Project", position,
    [pin("projectId", "text", "output"), pin("trainedModelId", "text", "output")],
    { projectId: stored(STORED_PROJECT_KEY), trainedModelId: stored(STORED_MODEL_KEY) }),
  traits: { canvasPlacement: true, inlineControls: ProjectFace, inlineControlsHeight: 96 },
  editor: ProjectEditor,
  adapter: {
    handles: [KIND],
    run: async ({ node }) => {
      const projectId = String(node.params?.projectId ?? "");
      if (!projectId) throw new Error("Pick your Scenario team and project on the card.");
      return { outputValues: { projectId, trainedModelId: String(node.params?.trainedModelId ?? "") } };
    },
  },
});

loadSignal?.addEventListener?.("abort", () => { teamsList = undefined; ownModels.clear(); });
