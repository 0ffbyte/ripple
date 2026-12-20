import { generateText } from "ai";
import { getBaseModel } from "@/lib/ai/model";
import { getRecentMessages } from "@/lib/ui";
import type { RippleUIMessage } from "./types";
import { describeTurn, getTurnContext } from "./context";
import { toolRegistry } from "./tools";
import type { ToolName } from "./tools";

export const TASKS = {
  "analyze-image": {
    requires: ["search_web"],
  },
  "write-article": {
    requires: ["read_tab", "search_web"],
  },
  "buy-decision": {
    requires: ["read_tab", "read_memory", "search_web"],
  },
  chat: {
    requires: [], // all tools are available
  },
} as const satisfies Record<string, { requires: readonly ToolName[] }>;

export type Task = keyof typeof TASKS;
export const TASK_NAMES = Object.keys(TASKS) as [Task, ...Task[]];

export const COMPLEXITY = ["low", "medium", "high"] as const;

export type Complexity = (typeof COMPLEXITY)[number];

const INSTRUCTIONS = `
Classify the user's last message. Use earlier messages only to understand it.
Reply with exactly one line in this format and nothing else:
task: <task>, complexity: <level>

Task: one of ${TASK_NAMES.join(", ")}.

Complexity: one of low, medium, high.
- low: a greeting, small talk, or a quick fact lookup. Example: "hello", "what is the weather?"
- medium: needs an explanation, summary, comparison, or a few steps. Example: "summarise this article", "best way to learn a new language?"
- high: needs deep or multi-step reasoning, or advice where a mistake is costly (medical, legal, financial or philosophical). Example: "whats the meaning of life?", "how do I invest in the stock market?"
If unsure between two levels, pick the higher one.

Example output:
task: ${TASK_NAMES[0]}, complexity: low`;

const TASK_PATTERN = new RegExp(`\\btask:\\s*(${TASK_NAMES.join("|")})\\b`);
const COMPLEXITY_PATTERN = new RegExp(
  `\\bcomplexity:\\s*(${COMPLEXITY.join("|")})\\b`,
);

function parseLabels(raw: string): {
  task: Task;
  complexity: Complexity;
} {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, " ").toLowerCase();
  const task = cleaned.match(TASK_PATTERN)?.[1] as Task | undefined;
  const complexity = cleaned.match(COMPLEXITY_PATTERN)?.[1] as
    | Complexity
    | undefined;
  return { task: task ?? "chat", complexity: complexity ?? "medium" };
}

export default async function router(
  messages: RippleUIMessage[],
): Promise<{ task: Task; complexity: Complexity }> {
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

export function getAvailableTools(task: Task | null): typeof toolRegistry {
  const required = task ? TASKS[task].requires : [];
  if (required.length === 0) return toolRegistry;

  // prepareCall types `tools` as the full registry. Only `required` are sent.
  return Object.fromEntries(
    required.map((name) => [name, toolRegistry[name]]),
  ) as unknown as typeof toolRegistry;
}
