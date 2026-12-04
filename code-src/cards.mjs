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

const KIND_LABELS = { lora: "LoRA", composition: "Composition" };

/**
 * A project's own models the card offers next to Scenario's catalog: trained
 * ones (LoRAs, compositions) and the team's own custom models, by name, as
 * dropdown options. The first option keeps Scenario's catalog models alone.
 */
export function trainedOptions(models) {
  const own = (models ?? [])
    .filter((m) => m.status === "trained" && m.privacy !== "public" && m.type !== "elevenlabs-voice")
    .map((m) => {
      const kind = String(m.type ?? "").split("-").pop();
      return { value: m.id, label: m.name ?? m.id, group: "This project's models", detail: KIND_LABELS[kind] ?? "Custom" };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
  return own.length ? [{ value: "", label: "Scenario models" }, ...own] : [];
}
