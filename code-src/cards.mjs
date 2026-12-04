// Copyright (c) 2026 Scenario Inc. Licensed under the MIT License.
//
// The Scenario Project card's rules, with no app or network in sight so Node
// tests them.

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

/** What the card says: the picked team and project, or that one is needed. */
export function projectTitle(options, projectId) {
  if (!projectId) return "Pick your Scenario team and project";
  return options.find((o) => o.value === projectId)?.title ?? "That project is no longer available: pick another";
}
