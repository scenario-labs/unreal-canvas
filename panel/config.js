// Copyright (c) 2026 Scenario Inc. Licensed under the MIT License.
//
// Where the panel signs in and which API it calls: Scenario's production service.
window.SCENARIO_CONFIG = {
  api: 'https://api.cloud.scenario.com/v1',
  issuer: 'https://clerk.scenario.com',
  clientId: 'cIvyZyvAs2SFAskm',
  scopes: 'openid profile email offline_access',
  app: 'https://app.scenario.com',
  // The extension's sign-in (schemas/auth/account.json, "Scenario panel" in Settings ▸ Providers): reads go out with it.
  signIn: 'scenario.canvas.account',
};
