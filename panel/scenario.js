// Copyright (c) 2026 Scenario Inc. Licensed under the MIT License.
//
// The Scenario side of the panel, with no page or app code in it: the reads it
// makes through Unreal Canvas with the extension's sign-in, and the project a
// team starts on. app.js hands it the app's read; the tests in tools/tests
// hand it fakes.
(function (root, factory) {
  const scenario = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = scenario;
  } else {
    root.Scenario = scenario;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** A failure the panel shows as it is: `code` says which kind (SignedOut, Scenario). */
  class ScenarioError extends Error {
    constructor(message, code, status) {
      super(message);
      this.name = 'ScenarioError';
      this.code = code || 'Scenario';
      this.status = status;
    }
  }

  /** The project a team starts on: the team's own project when it has one, else its first. */
  function defaultProject(team) {
    const projects = (team && team.projects) || [];
    const own = projects.find((p) => p.id === team.id);
    return (own || projects[0] || {}).id || '';
  }

  /**
   * The Scenario API as the user signed in on "Scenario panel". Unreal Canvas
   * sends each GET with that sign-in; the page never sees the token.
   *
   * @param {object} options
   * @param {object} options.config api (base URL)
   * @param {(url: string) => Promise<{status: number, json: any}>} options.appGet a GET through Unreal Canvas with the extension's sign-in
   */
  function createApi({ config, appGet }) {
    async function get(path) {
      let reply;
      try {
        reply = await appGet(config.api + path);
      } catch (error) {
        // Unreal Canvas refuses the read when "Scenario panel" is signed out.
        throw new ScenarioError('Sign in on Scenario panel in Settings ▸ Providers.', 'SignedOut');
      }
      if (reply.status === 401) throw new ScenarioError('Sign in on Scenario panel in Settings ▸ Providers.', 'SignedOut', 401);
      if (reply.status < 200 || reply.status >= 300) {
        const json = reply.json || {};
        const message = json.reason || json.message || json.error || 'Scenario answered HTTP ' + reply.status + '.';
        throw new ScenarioError(typeof message === 'string' ? message : JSON.stringify(message), 'Scenario', reply.status);
      }
      return reply.json;
    }

    async function teams() {
      const json = await get('/teams');
      return (json && json.teams) || [];
    }

    return { teams };
  }

  return { ScenarioError, defaultProject, createApi };
});
