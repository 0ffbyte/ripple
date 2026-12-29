import { generateText } from "ai";
import { getBaseModel } from "@/lib/ai/model";
import { getRecentMessages } from "@/lib/ui";
import type { RippleUIMessage } from "./types";
import { describeTurn, getTurnContext } from "./context";
import { toolRegistry } from "./tools";
import type { ToolName } from "./tools";

export type Task = {
  name: string;
  description?: string; // read by the router only
  tools?: readonly ToolName[];
  forceThinking?: boolean;
  excludeFollowUp?: boolean;
};

export const TASKS = [
  {
    name: "chat",
    description: "everything else",
  },
  {
    name: "analyze-image",
    description: "asks about an image or something visible in it",
    tools: ["search_web"],
    forceThinking: true,
  },
  {
    name: "draft-article",
    description: "asks to write an article or blog post",
    tools: ["read_tab", "open_tab", "search_web"],
    excludeFollowUp: true,
  },
  {
    name: "buy-decision",
    description:
      "asks whether to buy one specific product. NOT searching for deals or prices",
    tools: ["read_tab", "search_web"],
    forceThinking: true,
  },
  {
    name: "draft-email",
    description: "asks to write or reply to an email",
    tools: ["read_tab", "open_tab", "read_memory"],
    forceThinking: true,
  },
] as const satisfies readonly Task[];

export type TaskName = (typeof TASKS)[number]["name"];
export const TASK_NAMES = TASKS.map((task) => task.name);

export const COMPLEXITY = ["low", "medium", "high"] as const;
export type Complexity = (typeof COMPLEXITY)[number];

export function getTask(name: TaskName): Task {
  return (TASKS.find((task) => task.name === name) ?? {
    name: "chat",
  }) satisfies Task;
}

// -------------------------------------------------------------------------- */
/*  Router Parser                                                            */
/* -------------------------------------------------------------------------- */

const TASK_PATTERN = new RegExp(`\\btask:\\s*(${TASK_NAMES.join("|")})\\b`);
const COMPLEXITY_PATTERN = new RegExp(
  `\\bcomplexity:\\s*(${COMPLEXITY.join("|")})\\b`,
);

function parseLabels(raw: string): {
  task: TaskName;
  complexity: Complexity;
} {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, " ").toLowerCase();
  const task = cleaned.match(TASK_PATTERN)?.[1] as TaskName | undefined;
  const complexity = cleaned.match(COMPLEXITY_PATTERN)?.[1] as
    | Complexity
    | undefined;
  return {
    task: task ?? "chat",
    complexity: complexity ?? "medium",
  };
}

/* -------------------------------------------------------------------------- */
/*  Router Main                                                               */
/* -------------------------------------------------------------------------- */

const TASK_LIST = TASKS.map((t) => `- ${t.name}: ${t.description}`).join("\n");
const INSTRUCTIONS = `
Classify the user's last message. Use earlier messages only to understand it.
Reply with exactly one line in this format and nothing else:
task: <task>, complexity: <low|medium|high>

Tasks:
${TASK_LIST}
If unsure, pick chat.

Complexity:
- low: Simple tasks requiring little thought. Greetings, small talk, quick lookups. Examples: "Hello", "How are you?", "What's the weather in Tokyo?"
- medium: Some reasoning or a few steps. Explanations, summaries, comparisons, recommendations. Examples: "How do vaccines work?", "Summarize this page", "Which laptop is better?"
- high: Deep reasoning, complex multi-step tasks, philosophical, or high-stakes advice (medical, legal, financial). Examples: "Why does my app crash?", "Do we have free will?", "Can I mix ibuprofen with my meds?"

Example output:
task: ${TASK_NAMES[0]}, complexity: low`;

export default async function router(
  messages: RippleUIMessage[],
): Promise<{ task: TaskName; complexity: Complexity }> {
  const context = await getTurnContext(messages);
  const prompt = (
    describeTurn(context) +
    "\n\n" +
    getRecentMessages(messages, 2)
  ).trim();

  if (!prompt) return { task: "chat", complexity: "low" };

  try {
    const { text: raw } = await generateText({
      model: getBaseModel(),
      temperature: 0,
      maxOutputTokens: 32,
      system: INSTRUCTIONS,
      prompt,
    });

    const { task, complexity } = parseLabels(raw);
    return { task, complexity };
  } catch (error) {
    console.warn("agent router failed", error);
    return { task: "chat", complexity: "low" };
  }
}

/* -------------------------------------------------------------------------- */
/*  Per-call Tool Narrowing Helper                                            */
/* -------------------------------------------------------------------------- */

export function getAvailableTools(task: TaskName): typeof toolRegistry {
  const requiredTools = getTask(task)?.tools ?? [];
  if (requiredTools.length === 0) return toolRegistry;

  // prepareCall types `tools` as the full registry. Only `required` are sent.
  return Object.fromEntries(
    requiredTools.map((name) => [name, toolRegistry[name]]),
  ) as unknown as typeof toolRegistry;
}
