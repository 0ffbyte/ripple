import type { Complexity, Intent } from "@/lib/ai/agent/router";

const RIPPLE_VERBS = {
  low: [
    "Dipping a toe",
    "Skimming the surface",
    "Skipping stones",
    "Making a splash",
    "Catching a drip",
    "Rippling along",
    "Bobbing along",
    "Floating by",
    "Dabbling",
    "Sipping",
  ],
  medium: [
    "Paddling upstream",
    "Treading water",
    "Chasing currents",
    "Fishing for answers",
    "Sloshing through",
    "Riding the current",
    "Casting a line",
    "Wading in",
    "Rowing ahead",
    "Following the stream",
  ],
  high: [
    "Diving in headfirst",
    "Plumbing the depths",
    "Charting the deep",
    "Braving the rapids",
    "Weathering the swell",
    "Trawling the depths",
    "Navigating the undertow",
    "Sounding the abyss",
    "Draining the lake",
    "Surfacing with pearls",
  ],
} as const;

const THOUGHT_LABELS: Record<Intent, readonly string[]> = {
  summarise: [
    "Skimmed this",
    "Boiled it down",
    "Pulled out the gist",
    "Read through it quickly",
  ],
  explain: [
    "Dove through it",
    "Worked through the details",
    "Broke it down",
    "Traced how it fits together",
  ],
  compare: [
    "Weighed both sides",
    "Set them side by side",
    "Held them up against each other",
    "Looked at the tradeoffs",
  ],
  chat: [
    "Thought briefly",
    "Took a moment",
    "Paused for a beat",
    "Gave it a quick think",
  ],
  rewrite: [
    "Drafted this",
    "Found the right words",
    "Shaped the wording",
    "Worked out how to say it",
  ],
};

export function pickVerb(complexity: Complexity) {
  const verbs = RIPPLE_VERBS[complexity];
  return verbs[Math.floor(Math.random() * verbs.length)];
}

export function getThoughtLabel(intent: Intent | null | undefined): string {
  if (!intent) return "Thought briefly";
  const labels = THOUGHT_LABELS[intent];
  if (!labels) return "Dove through it";
  return labels[Math.floor(Math.random() * labels.length)]!;
}
