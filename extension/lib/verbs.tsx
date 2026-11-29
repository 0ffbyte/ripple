import type { Intent } from "@/lib/ai/agent/router";

const RIPPLE_VERBS = [
  "Pondering",
  "Reflecting",
  "Contemplating",
  "Skipping stones",
  "Making waves",
  "Treading water",
  "Dipping a toe",
  "Fishing for answers",
  "Splashing around",
  "Bobbing along",
  "Catching a wave",
  "Diving in headfirst",
  "Sloshing through",
  "Paddling upstream",
  "Chasing currents",
];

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

export default function getRippleVerb() {
  return RIPPLE_VERBS[Math.floor(Math.random() * RIPPLE_VERBS.length)];
}

export function getThoughtLabel(intent: Intent | null | undefined): string {
  if (!intent) return "Thought briefly";
  const labels = THOUGHT_LABELS[intent];
  if (!labels) return "Dove through it";
  return labels[Math.floor(Math.random() * labels.length)]!;
}
