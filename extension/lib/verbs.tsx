import type { Complexity, Intent } from "@/lib/ai/agent/router";

const RIPPLE_VERBS = {
  // Surface: tiny, playful, effortless
  low: [
    "Skipping a pebble",
    "Hopping lily pads",
    "Chasing a dragonfly",
    "Tickling the surface",
    "Counting lily pads",
    "Following a water strider",
    "Flicking a droplet",
    "Letting a leaf drift",
    "Wetting a fingertip",
    "Catching a glint",
  ],
  // Mid-water: crafting, hauling, steady labor
  medium: [
    "Baiting the hook",
    "Hauling in the net",
    "Paddling against the current",
    "Threading the rapids",
    "Lashing the raft together",
    "Reading the river bends",
    "Tracking a trout",
    "Mapping the shoals",
    "Patching the leaky canoe",
    "Rowing with purpose",
  ],
  // Deep sea: dark, pressurized, expedition
  high: [
    "Lowering the bathysphere",
    "Chasing the anglerfish light",
    "Descending past the last sunbeam",
    "Mapping the midnight zone",
    "Dredging the trench",
    "Salvaging the shipwreck",
    "Bribing the giant squid",
    "Listening to whale song",
    "Wrestling the kraken",
    "Sweeping the abyss with a lantern",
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
