import { isFileUIPart, isTextUIPart } from "ai";
import type { Complexity, TaskName } from "./agent/router";
import type { ToolName, Tools } from "./agent/tools";
import type { RipplePart, RippleUIMessage } from "./agent/types";

export type MockStep =
  | { kind: "reasoning"; text: string }
  | {
      kind: "tool";
      name: ToolName;
      input: unknown;
      output: unknown;
      errorText?: string;
      durationMs?: number;
    };

export type MockScenario = {
  prompt: string;
  match: RegExp;
  task: TaskName;
  complexity: Complexity;
  steps: MockStep[];
  answer: string;
};

const md = (...lines: string[]) => lines.join("\n");

const think = (text: string): MockStep => ({ kind: "reasoning", text });

function call<N extends ToolName>(
  name: N,
  input: Tools[N]["input"],
  output: Tools[N]["output"],
  options: { errorText?: string; durationMs?: number } = {},
): MockStep {
  return { kind: "tool", name, input, output, ...options };
}

const search = (query: string, durationMs?: number) =>
  call(
    "search_web",
    { query },
    { query, result: "Mock search results." },
    { durationMs },
  );

const icon = (color: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><circle cx="10" cy="10" r="10" fill="${color}"/></svg>`,
  )}`;

const TABS: Tools["list_tabs"]["output"]["tabs"] = [
  ["Mechanical keyboard guide", "#00E5BF"],
  ["Keychron K2 review", "#E5E500"],
  ["Inbox", "#E50060"],
].map(([title, color], i) => ({
  tabId: i + 1,
  title,
  summary: "Mock tab summary.",
  icon: icon(color),
  active: i === 0,
  pinned: false,
}));

const readTab = (durationMs?: number) =>
  call(
    "read_tab",
    {},
    { title: TABS[0].title, text: "Mock tab content." },
    { durationMs },
  );

const recall = call(
  "read_memory",
  {},
  {
    history: TABS.map(({ title }) => ({ title, visitCount: 4 })),
  },
);

const SCENARIOS: MockScenario[] = [
  {
    prompt: "What's the weather in Paris?",
    match: /weather|forecast|temperature|\brain\b|umbrella/i,
    task: "chat",
    complexity: "low",
    steps: [
      call(
        "get_weather",
        { city: "Paris" },
        {
          city: "Paris",
          condition: "Partly cloudy",
          temperatureC: 18,
          humidityPercent: 62,
          windKph: 12,
          forecast: [
            { day: "Today", highC: 20, lowC: 14, condition: "Partly cloudy" },
            { day: "Tomorrow", highC: 22, lowC: 15, condition: "Sunny" },
            { day: "In 2 days", highC: 19, lowC: 13, condition: "Light rain" },
          ],
        },
      ),
    ],
    answer:
      "It's a mild **18°C** in Paris today, so you can leave the umbrella at home. Want a packing list for the week?",
  },
  {
    prompt: "Compare the keyboards in my tabs",
    match: /compare|comparison|tabs|versus|\bvs\b/i,
    task: "chat",
    complexity: "medium",
    steps: [
      think(
        "The user wants a comparison across open tabs. I'll list the tabs, then read the one with the most detail.",
      ),
      call("list_tabs", {}, { tabs: TABS }),
      readTab(),
    ],
    answer: md(
      "## Keyboard comparison",
      "",
      "| Keyboard | Layout | Best for |",
      "| --- | --- | --- |",
      "| Keychron K2 | 75% | Everyday typing |",
      "| NuPhy Air75 | Low profile | Travel |",
      "| HHKB Hybrid | 60% | Programmers |",
      "",
      "The **Keychron K2** is the safest all-rounder. Want me to find the best price?",
    ),
  },
  {
    prompt: "Draft an email to move our meeting",
    match: /e-?mail|reply|write back/i,
    task: "draft-email",
    complexity: "medium",
    steps: [
      think("Keep the tone friendly and propose a concrete new time."),
      recall,
    ],
    answer: md(
      '<draft title="Moving our Thursday meeting">',
      "",
      "Hi Sam,",
      "",
      "Could we move Thursday's meeting to Friday at 10? I have a conflict that morning. Let me know if that works and I'll update the invite.",
      "",
      "Thanks,",
      "Alex",
      "",
      "</draft>",
    ),
  },
  {
    prompt: "Should I buy this?",
    match: /\bbuy\b|worth it|good deal|purchase|should i get/i,
    task: "buy-decision",
    complexity: "medium",
    steps: [
      think("Check the product on this page, then look for a cheaper option."),
      readTab(),
      search("Keychron K2 deals & alternatives"),
    ],
    answer: md(
      "**Wait for a sale.** The Keychron K2 suits the way you work, but this listing is priced above its usual range.",
      "",
      "The Keychron V1 offers nearly the same typing feel for less if you can skip wireless. Want me to open that listing?",
    ),
  },
  {
    prompt: "Write an article about stone skipping",
    match: /article|blog|post about|write a review/i,
    task: "draft-article",
    complexity: "medium",
    steps: [
      think("Gather a few facts first, then pick a clear angle."),
      search("physics of stone skipping"),
    ],
    answer: md(
      '<draft title="Why Stones Skip">',
      "",
      "A skipping stone stays alive on the water through a mix of **speed, spin, and angle**.",
      "",
      "## The angle matters most",
      "",
      "Physicists found that about 20 degrees between the stone and the water gives the best chance of a long run.",
      "",
      "## Spin keeps it steady",
      "",
      "Spin stops the stone from tumbling, so each bounce lands at a similar angle.",
      "",
      "</draft>",
      "",
      "I wrote a short explainer on the physics behind skipping stones.",
    ),
  },
  {
    prompt: "I'm bored, let's play a game",
    match: /game|\bplay\b|bored|arcade|\bskip\b/i,
    task: "chat",
    complexity: "low",
    steps: [
      call(
        "play_game",
        {},
        {
          result: "Launched Skip, the pond stone-skipping game.",
          hint: "Hop lily pads and reeds. Stay low under dragonflies.",
        },
        { durationMs: 400 },
      ),
    ],
    answer: "Here's **Skip**. Hop lily pads and reeds, and stay low under dragonflies.",
  },
  {
    prompt: "Why does my app crash? Debug this code",
    match: /debug|crash|\bcode\b|error in|\bwhy\b|\bdeep\b|\blong\b/i,
    task: "chat",
    complexity: "high",
    steps: [
      think(
        md(
          "The crash happens on the first message, which points to a hook called after an early return.",
          "",
          "1. Read the current tab",
          "2. Search for the error",
          "3. Confirm against the docs",
        ),
      ),
      readTab(1500),
      think("The error matches React's rules of hooks. I'll confirm it."),
      search("React rendered more hooks than during the previous render", 2000),
      call(
        "open_tab",
        { url: "https://react.dev/reference/rules/rules-of-hooks" },
        {
          title: "Rules of Hooks – React",
          url: "https://react.dev/reference/rules/rules-of-hooks",
          text: "Mock docs content.",
        },
        { durationMs: 1500 },
      ),
    ],
    answer: md(
      "## What went wrong",
      "",
      "A `useState` call sits **after** an early return, so the number of hooks changes between renders.",
      "",
      "## How to fix it",
      "",
      "1. Find the early `return null`",
      "2. Move every hook above it",
      "",
      "```tsx",
      "const [dragging, setDragging] = useState(false);",
      "",
      "if (messages.length === 0) return null;",
      "```",
      "",
      "> Hooks must run in the same order on every render.",
      "",
      "See the [Rules of Hooks](https://react.dev/reference/rules/rules-of-hooks). Want me to check the other components?",
    ),
  },
  {
    prompt: "Simulate a failed search",
    match: /fail|error/i,
    task: "chat",
    complexity: "medium",
    steps: [
      think("This needs current information, so I'll search the web."),
      call(
        "search_web",
        { query: "latest news" },
        {},
        { errorText: "Google search failed." },
      ),
    ],
    answer: "I couldn't reach the web just now. Want me to try again?",
  },
  {
    prompt: "Hello, how are you?",
    match: /^(hi|hello|hey|thanks|thank you)\b/i,
    task: "chat",
    complexity: "low",
    steps: [],
    answer: "Doing well, thanks. What can I help you with?",
  },
];

const IMAGE_SCENARIO: MockScenario = {
  prompt: "",
  match: /$^/,
  task: "analyze-image",
  complexity: "medium",
  steps: [
    think("Study the subject, colors, and any readable text in the image."),
  ],
  answer:
    "This is a **mock analysis** of your image. The real assistant would describe the subject, setting, and any readable text here. Want me to look something up about it?",
};

function selectionScenario(selection: string): MockScenario {
  return {
    prompt: "",
    match: /$^/,
    task: "chat",
    complexity: "medium",
    steps: [think("Read the surrounding page for context on the selection.")],
    answer: md(
      `> ${selection.replace(/\s+/g, " ")}`,
      "",
      "This is a **mock explanation** of the text you selected. Want more detail?",
    ),
  };
}

// Keyword matches win; anything else cycles through the scenarios in order.
export function pickScenario(
  parts: RipplePart[],
  turnIndex: number,
): MockScenario {
  if (parts.some(isFileUIPart)) return IMAGE_SCENARIO;

  const text = parts.find(isTextUIPart)?.text ?? "";
  const matched = SCENARIOS.find((scenario) => scenario.match.test(text));
  if (matched) return matched;

  const selection = parts.find((part) => part.type === "data-selection");
  if (selection && "data" in selection) {
    return selectionScenario((selection.data as { text: string }).text);
  }

  return SCENARIOS[turnIndex % SCENARIOS.length];
}

export function completedStep(step: MockStep, id: string): RipplePart {
  if (step.kind === "reasoning") {
    return { type: "reasoning", text: step.text, state: "done" };
  }
  const base = {
    type: `tool-${step.name}` as const,
    toolCallId: id,
    input: step.input,
  };
  return step.errorText
    ? { ...base, state: "output-error", errorText: step.errorText }
    : { ...base, state: "output-available", output: step.output };
}

// Finished conversation used when preloading the thread.
export const MOCK_HISTORY: RippleUIMessage[] = SCENARIOS.slice(
  0,
  4,
).flatMap((scenario, i): RippleUIMessage[] => [
  {
    id: `history-${i}-user`,
    role: "user",
    parts: [{ type: "text", text: scenario.prompt }],
  },
  {
    id: `history-${i}-assistant`,
    role: "assistant",
    metadata: { task: scenario.task, complexity: scenario.complexity },
    parts: [
      { type: "step-start" },
      ...scenario.steps.map((step, j) =>
        completedStep(step, `history-${i}-${j}`),
      ),
      { type: "text", text: scenario.answer, state: "done" },
    ],
  },
]);
