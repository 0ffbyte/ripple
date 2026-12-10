import type { Complexity, Task } from "@/lib/ai/agent/router";

// Appears intitally on model router
const RIPPLE_VERBS = {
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

// Appears on long agentic runs
const THOUGHT_LABELS: Record<Task, readonly string[]> = {
  "analyze-image": [
    "Studied the image",
    "Looked closely",
    "Took in the details",
    "Scanned it over",
    "Examined every corner",
    "Picked out what stands out",
    "Read the image carefully",
    "Noticed the small things",
  ],
  "buy-decision": [
    "Weighed the options",
    "Sized up the choice",
    "Checked the value",
    "Thought through the purchase",
    "Compared what you get for the price",
    "Considered the tradeoffs",
    "Looked at it from your side",
    "Worked out if it's worth it",
  ],
  summarise: [
    "Skimmed this",
    "Boiled it down",
    "Pulled out the gist",
    "Read through it quickly",
    "Distilled the key points",
    "Cut it down to size",
    "Found what matters most",
    "Trimmed it to the essentials",
  ],
  explain: [
    "Dove through it",
    "Worked through the details",
    "Broke it down",
    "Traced how it fits together",
    "Unpacked the idea",
    "Walked through it step by step",
    "Found a clear way in",
    "Connected the dots",
  ],
  compare: [
    "Weighed both sides",
    "Set them side by side",
    "Held them up against each other",
    "Looked at the tradeoffs",
    "Lined up the differences",
    "Checked where they overlap",
    "Measured one against the other",
    "Sorted out what sets them apart",
  ],
  chat: [
    "Thought briefly",
    "Took a moment",
    "Paused for a beat",
    "Gave it a quick think",
    "Mulled it over",
    "Collected my thoughts",
    "Considered it for a second",
    "Took a breath first",
  ],
  rewrite: [
    "Drafted this",
    "Found the right words",
    "Shaped the wording",
    "Worked out how to say it",
    "Reworked the phrasing",
    "Smoothed out the language",
    "Tried a few ways to put it",
    "Polished the tone",
  ],
};

export function pickVerb(complexity: Complexity) {
  const verbs = RIPPLE_VERBS[complexity];
  return verbs[Math.floor(Math.random() * verbs.length)];
}

export function getThoughtLabel(task: Task): string {
  if (!task) return "Thought briefly";
  const labels = THOUGHT_LABELS[task];
  if (!labels) return "Dove through it";
  return labels[Math.floor(Math.random() * labels.length)]!;
}
