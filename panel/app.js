// Copyright (c) 2026 Scenario Inc. Licensed under the MIT License.
//
// The Scenario panel: the Scenario team and project to work in, kept in the
// extension's storage. Unreal Canvas's own Library shows the Scenario library
// and credits. Scenario's own rules live in scenario.js.
(function () {
  'use strict';

  const config = window.SCENARIO_CONFIG;
  const S = window.Scenario;
  const bridge = window.unrealcanvas;
  const $ = (id) => document.getElementById(id);
  const decoder = new TextDecoder();

  const call = (service, method, args) => bridge.call('unrealcanvas.' + service, method, args || {});
  const storage = {
    get: (key) => call('storage', 'get', { key }),
    set: (key, value) => call('storage', 'set', { key, value }),
  };

  function parseJson(data) {
    try {
      return JSON.parse(typeof data === 'string' ? data : decoder.decode(data));
    } catch (error) {
      return null;
    }
  }

  /** A read with the extension's sign-in, which Unreal Canvas adds; the page never sees the token. */
  async function appGet(url) {
    const reply = await call('net', 'fetch', { url, method: 'GET', auth: config.signIn });
    return { status: reply.status, json: parseJson(reply.data) };
  }

  const api = S.createApi({ config, appGet });
  const state = { teams: [], teamId: '', projectId: '', loaded: false };
  // Each load gets a number; a load that a newer one superseded changes nothing.
  let loads = 0;

  function say(text, tone) {
    $('status').textContent = text || '';
    $('status').className = tone || '';
  }

  function showSignedOut() {
    $('signed-out').hidden = false;
    $('signed-in').hidden = true;
  }

  function option(value, text) {
    const item = document.createElement('option');
    item.value = value;
    item.textContent = text;
    return item;
  }

  function fill() {
    $('team').replaceChildren(...state.teams.map((t) => option(t.id, t.name || t.id)));
    $('team').value = state.teamId;
    const team = state.teams.find((t) => t.id === state.teamId);
    $('project').replaceChildren(...((team && team.projects) || []).map((p) => option(p.id, p.name || p.id)));
    $('project').value = state.projectId;
  }

  // `projectId` is also kept on its own: that is the key a request file reads,
  // as {{storage.projectId}}.
  async function store() {
    await storage.set('workspace', { teamId: state.teamId, projectId: state.projectId });
    await storage.set('projectId', state.projectId);
  }

  async function load() {
    const run = ++loads;
    try {
      const teams = await api.teams();
      const saved = (await storage.get('workspace')) || {};
      if (run !== loads) return;
      state.teams = teams;
      const team = teams.find((t) => t.id === saved.teamId) || teams[0];
      state.teamId = team ? team.id : '';
      const projects = (team && team.projects) || [];
      state.projectId = projects.some((p) => p.id === saved.projectId) ? saved.projectId : S.defaultProject(team);
      fill();
      await store();
      if (run !== loads) return;
      state.loaded = true;
      $('signed-out').hidden = true;
      $('signed-in').hidden = false;
      say('');
    } catch (error) {
      if (run !== loads) return;
      state.loaded = false;
      showSignedOut();
      if (error.code !== 'SignedOut') say((error && error.message) || String(error), 'error');
    }
  }

  $('team').addEventListener('change', async () => {
    state.teamId = $('team').value;
    state.projectId = S.defaultProject(state.teams.find((t) => t.id === state.teamId));
    fill();
    await store();
  });

  $('project').addEventListener('change', async () => {
    state.projectId = $('project').value;
    await store();
  });

  bridge.ready.then(load);
  // Signed in on "Scenario panel" in Settings ▸ Providers while this panel waited, or a load failed: try again.
  window.addEventListener('focus', () => {
    if (!state.loaded) load();
  });
})();
