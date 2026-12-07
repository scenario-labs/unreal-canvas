// Copyright (c) 2026 Scenario Inc. Licensed under the MIT License.
//
// The Scenario panel: sign-in, the Scenario team and project to work in,
// sending cards to Scenario, the commands of extension.json and the tools
// agents call (library search, add to canvas, send, credits). Unreal Canvas's
// own Library shows the Scenario library and credits. Scenario's own rules
// live in scenario.js.
(function () {
  'use strict';

  const config = window.SCENARIO_CONFIG;
  const S = window.Scenario;
  const bridge = window.unrealcanvas;
  const $ = (id) => document.getElementById(id);
  const decoder = new TextDecoder();

  const call = (service, method, args) => bridge.call('unrealcanvas.' + service, method, args || {});

  function parseJson(data) {
    try {
      return JSON.parse(typeof data === 'string' ? data : decoder.decode(data));
    } catch (error) {
      return null;
    }
  }

  // The app's services, in the shapes scenario.js takes.
  const storage = {
    get: (key) => call('storage', 'get', { key }),
    set: (key, value) => call('storage', 'set', { key, value }),
    remove: (key) => call('storage', 'delete', { key }),
  };

  /** A request through the app (no cookies, no Authorization header): sign-in server, CDN, upload URLs. */
  const net = (url, init = {}) => call('net', 'fetch', Object.assign({ url, method: 'GET' }, init));

  async function postForm(url, fields) {
    const reply = await net(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: S.formBody(fields),
    });
    return { status: reply.status, json: parseJson(reply.data) };
  }

  /** The panel's own fetch: the one way to send the Authorization header the Scenario API needs. */
  async function request(url, init) {
    let response;
    try {
      response = await fetch(url, init);
    } catch (error) {
      throw new S.ScenarioError('Could not reach Scenario. Check your connection.', 'Network');
    }
    let json = null;
    try {
      json = await response.json();
    } catch (error) {
      // Not JSON: the status says enough.
    }
    return { status: response.status, json };
  }

  async function put(url, { body, contentType }) {
    const reply = await net(url, { method: 'PUT', headers: { 'Content-Type': contentType }, body });
    return { status: reply.status };
  }

  /** A read with the extension's sign-in, which Unreal Canvas adds (1.2 and later); the page never sees the token. */
  async function appGet(url) {
    const reply = await net(url, { auth: config.signIn });
    return { status: reply.status, json: parseJson(reply.data) };
  }

  const state = {
    teams: [],
    teamId: '',
    projectId: '',
    byId: new Map(),
    flow: null,
    abort: null,
  };

  const auth = S.createAuth({ config, postForm, storage });
  const api = S.createApi({ config, auth, request, put, appGet, workspace: () => ({ teamId: state.teamId, projectId: state.projectId }) });

  function say(text, tone) {
    const box = $('status');
    box.textContent = text || '';
    box.className = tone || '';
  }

  function explain(error) {
    if (error && error.code === 'SignedOut') {
      if (api.readsWithAppSignIn()) {
        $('panel-sign-in').hidden = false;
        return 'Sending to Scenario needs this panel to sign in too.';
      }
      showSignedOut();
      return 'Sign in to Scenario.';
    }
    if (error && error.code === 'Locked') return 'This canvas is view-only.';
    return (error && error.message) || String(error);
  }

  // Signing in -------------------------------------------------------------

  function showSignedOut() {
    $('signed-out').hidden = false;
    $('signed-in').hidden = true;
    $('account').hidden = true;
    $('workspace').hidden = true;
    $('menu').hidden = true;
    $('code-box').hidden = true;
    $('sign-in').hidden = false;
  }

  async function openSignInPage() {
    if (!state.flow) return;
    try {
      await call('ui', 'openExternal', { url: state.flow.verificationUriComplete });
    } catch (error) {
      say('Open ' + state.flow.verificationUri + ' in your browser and enter the code.');
    }
  }

  $('sign-in').addEventListener('click', async () => {
    say('');
    $('sign-in').disabled = true;
    try {
      state.flow = await auth.start();
      $('user-code').textContent = state.flow.userCode;
      // The app may not open a browser from a panel, so the address is always on screen.
      $('verify-url').textContent = state.flow.verificationUri;
      $('code-box').hidden = false;
      $('sign-in').hidden = true;
      await openSignInPage();
      state.abort = new AbortController();
      await auth.finish(state.flow, state.abort.signal);
      state.flow = null;
      await showSignedIn();
      say('Signed in.', 'ok');
    } catch (error) {
      if (error.code !== 'Cancelled') say(explain(error), 'error');
      if (api.readsWithAppSignIn()) showPanelSignInOffer();
      else showSignedOut();
    } finally {
      $('sign-in').disabled = false;
    }
  });

  // With reads through Unreal Canvas's sign-in, the panel signs in only to write.
  function showPanelSignInOffer() {
    $('signed-out').hidden = true;
    $('panel-sign-in').hidden = false;
  }

  $('sign-in-panel').addEventListener('click', () => {
    $('panel-sign-in').hidden = true;
    $('signed-out').hidden = false;
    $('sign-in').click();
  });

  $('open-page').addEventListener('click', openSignInPage);
  $('cancel').addEventListener('click', () => {
    if (state.abort) state.abort.abort();
    state.flow = null;
  });

  $('sign-out').addEventListener('click', async () => {
    await auth.signOut();
    if (api.readsWithAppSignIn()) {
      $('who').textContent = WITH_APP;
      showPanelSignInOffer();
      say('This panel signed out. It still lists your teams and projects with your Unreal Canvas sign-in.');
      return;
    }
    state.teams = [];
    showSignedOut();
    say('Signed out.');
  });

  // Account: who, team, project ----------------------------------------------

  const WITH_APP = 'Signed in with Unreal Canvas';

  async function showSignedIn() {
    $('signed-out').hidden = true;
    $('signed-in').hidden = false;
    $('account').hidden = false;
    $('workspace').hidden = false;
    const session = await auth.session();
    $('panel-sign-in').hidden = !!session || !api.readsWithAppSignIn();
    $('who').textContent = session && session.email ? 'Signed in as ' + session.email : api.readsWithAppSignIn() ? WITH_APP : 'Signed in';
    await loadTeams();
  }

  function defaultProject(team) {
    const projects = (team && team.projects) || [];
    const own = projects.find((p) => p.id === team.id);
    return (own || projects[0] || {}).id || '';
  }

  async function loadTeams() {
    state.teams = await api.teams();
    const saved = (await storage.get('workspace')) || {};
    const team = state.teams.find((t) => t.id === saved.teamId) || state.teams[0];
    state.teamId = team ? team.id : '';
    const projects = (team && team.projects) || [];
    state.projectId = projects.some((p) => p.id === saved.projectId) ? saved.projectId : defaultProject(team);
    fillWorkspace();
    await storeWorkspace();
  }

  function option(value, text) {
    const item = document.createElement('option');
    item.value = value;
    item.textContent = text;
    return item;
  }

  function fillWorkspace() {
    $('team').replaceChildren(...state.teams.map((t) => option(t.id, t.name || t.id)));
    $('team').value = state.teamId;
    const team = state.teams.find((t) => t.id === state.teamId);
    $('project').replaceChildren(...((team && team.projects) || []).map((p) => option(p.id, p.name || p.id)));
    $('project').value = state.projectId;
  }

  // `projectId` is also kept on its own: that is the key a request file reads,
  // as {{storage.projectId}} (Unreal Canvas 1.2 and later).
  async function storeWorkspace() {
    await storage.set('workspace', { teamId: state.teamId, projectId: state.projectId });
    await storage.set('projectId', state.projectId);
  }

  $('team').addEventListener('change', async () => {
    state.teamId = $('team').value;
    state.projectId = defaultProject(state.teams.find((t) => t.id === state.teamId));
    fillWorkspace();
    await storeWorkspace();
  });

  $('project').addEventListener('change', async () => {
    state.projectId = $('project').value;
    await storeWorkspace();
  });

  $('plans').addEventListener('click', () => {
    call('ui', 'openExternal', { url: config.app + '/pricing' }).catch((error) => say(explain(error), 'error'));
  });

  $('menu-button').addEventListener('click', () => {
    const open = $('menu').hidden;
    $('menu').hidden = !open;
    $('menu-button').setAttribute('aria-expanded', String(open));
  });

  // Adding Scenario assets to the canvas (the add-to-canvas tool) ------------

  /** Downloads Scenario assets and imports them into the app's library: they land as cards on the canvas in front. */
  async function addToCanvas(ids) {
    const files = [];
    for (const id of ids) {
      let asset = state.byId.get(id);
      if (!asset || !asset.url) asset = await api.asset(id);
      if (!asset.url) throw new S.ScenarioError('Scenario has no file for ' + S.assetTitle(asset) + '.');
      const reply = await net(asset.url);
      if (reply.status !== 200) throw new S.ScenarioError('Could not download ' + S.assetTitle(asset) + ' (HTTP ' + reply.status + ').', 'Network', reply.status);
      const headers = reply.headers || {};
      const type = headers['content-type'] || headers['Content-Type'] || asset.mimeType;
      files.push({ name: S.fileNameFor(asset, type), data: reply.data });
    }
    const result = await call('library', 'import', { files, tags: ['Scenario'] });
    const landed = (result && result.cardIds) || [];
    if (landed.length < files.length) {
      say((files.length - landed.length) + ' file(s) are of a kind Unreal Canvas cannot read.', 'error');
    }
    return result;
  }

  // Sending cards to Scenario -------------------------------------------------

  async function sendCards(canvasId, cards) {
    const sent = [];
    let skipped = 0;
    for (const card of cards) {
      const kind = S.CARD_KINDS[card.type];
      if (!kind) {
        skipped += 1;
        continue;
      }
      say('Sending ' + (card.name || 'a card') + ' to Scenario…');
      const file = await call('canvas', 'file', { canvasId, cardId: card.id });
      const name = file.name || card.name || 'canvas-card';
      const contentType = file.type && file.type.includes('/') ? file.type : S.contentTypeFor(name);
      sent.push(await api.upload({ name, data: file.data, contentType, kind }));
    }
    return { assetIds: sent, skipped };
  }

  async function sendAndSay(canvasId, cards) {
    if (!cards || !cards.length) {
      say('Select cards on the canvas first.');
      return;
    }
    try {
      const { assetIds, skipped } = await sendCards(canvasId, cards);
      const n = assetIds.length;
      say(n ? 'Sent ' + n + ' card' + (n === 1 ? '' : 's') + ' to your Scenario library.' + (skipped ? ' ' + skipped + ' had no image, video, sound or 3D model.' : '')
        : 'Nothing to send: pick cards with an image, video, sound or 3D model.', n ? 'ok' : '');
    } catch (error) {
      say(explain(error), 'error');
    }
  }

  $('send').addEventListener('click', async () => {
    try {
      const selection = await call('selection', 'get');
      await sendAndSay(selection.canvasId, selection.cards);
    } catch (error) {
      say(explain(error), 'error');
    }
  });

  // Commands of extension.json, and tools agents call -------------------------

  bridge.onCommand(async ({ data, context }) => {
    const action = data && data.action;
    if (!api.readsWithAppSignIn() && !(await auth.session())) {
      showSignedOut();
      say('Sign in to Scenario first.');
      return;
    }
    if (action === 'send') await sendAndSay(context && context.canvasId, context && context.cards);
  });

  function summary(asset) {
    const metadata = asset.metadata || {};
    return {
      id: asset.id,
      name: S.assetTitle(asset),
      kind: S.assetKind(asset),
      prompt: typeof metadata.prompt === 'string' && !metadata.prompt.startsWith('asset_') ? metadata.prompt : undefined,
      createdAt: asset.createdAt,
    };
  }

  async function ensureWorkspace() {
    if (!state.teamId) await loadTeams();
  }

  bridge.onTool('search-library', async (args) => {
    await ensureWorkspace();
    const kind = args && args.kind;
    const query = args && args.query;
    const result = query ? await api.search({ query, kind, limit: 20 }) : await api.assets({ kind, pageSize: 20 });
    result.assets.forEach((asset) => state.byId.set(asset.id, asset));
    return { assets: result.assets.slice(0, 20).map(summary) };
  });

  bridge.onTool('add-to-canvas', async (args) => {
    await ensureWorkspace();
    const ids = ((args && args.assetIds) || []).slice(0, 10);
    if (!ids.length) throw new Error('Give assetIds from search-library.');
    const result = await addToCanvas(ids);
    return { canvasId: result && result.canvasId, cardIds: (result && result.cardIds) || [] };
  });

  bridge.onTool('send-to-scenario', async (args) => {
    await ensureWorkspace();
    const wanted = new Set(((args && args.cardIds) || []).slice(0, 10));
    if (!wanted.size) throw new Error('Give cardIds of cards on the canvas in front.');
    const canvas = await call('canvas', 'read', {});
    const cards = (canvas.cards || []).filter((card) => wanted.has(card.id));
    if (!cards.length) throw new Error('None of those cards is on the canvas in front.');
    const result = await sendCards(canvas.id, cards);
    say('');
    return result;
  });

  bridge.onTool('credits', async () => {
    await ensureWorkspace();
    const credits = await api.credits(state.teamId);
    const team = state.teams.find((t) => t.id === state.teamId) || {};
    const project = (team.projects || []).find((p) => p.id === state.projectId) || {};
    return { creditsLeft: credits.remaining, periodEnds: credits.periodEnd, team: team.name, project: project.name };
  });

  // Start ---------------------------------------------------------------------

  bridge.ready.then(async () => {
    try {
      if (await api.probe()) {
        await auth.keepInMemory();
        await showSignedIn();
      } else if (await auth.session()) {
        await showSignedIn();
      } else {
        showSignedOut();
      }
    } catch (error) {
      showSignedOut();
      say(explain(error), 'error');
    }
  });

  // Signed in on "Scenario panel" in Settings ▸ Providers while this panel waited: read with it from then on.
  window.addEventListener('focus', async () => {
    if (api.readsWithAppSignIn() || state.flow) return;
    if (await api.probe()) {
      await auth.keepInMemory();
      await showSignedIn();
    }
  });
})();
