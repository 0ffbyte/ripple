import { generateText } from "ai";
import { getBaseModel } from "@/lib/ai/model";
import { getRecentMessages } from "@/lib/ui";
import type { RippleUIMessage } from "./types";
import { describeTurn, getTurnContext } from "./context";

export const TASKS = [
  "analyze-image",
  "write-article",
  "buy-decision",
  "chat",
] as const;

export const COMPLEXITY = ["low", "medium", "high"] as const;

export type Task = (typeof TASKS)[number];
export type Complexity = (typeof COMPLEXITY)[number];

const SYSTEM = `
Classify the user's last message from a conversation. Reply with exactly one line and nothing else.
Task must be one of: ${TASKS.join(", ")}.
Complexity must be one of:
- low: simple requests like "what is the weather?" or a greeting like "hello" or "sup?"
- medium: requests that require some thinking like "what is the best way to learn a new language?" or "summarise this article"
- high: requests that require a lot of thinking like philosophical questions or for financial or medical advice like "whats the meaning of life?" or "how do I invest in the stock market?"
If unsure between two levels, pick the higher one.
Respond in this manner:
task: <task>, complexity: <low|medium|high>`;

const TASK_PATTERN = new RegExp(`\\btask:\\s*(${TASKS.join("|")})\\b`);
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
): Promise<{ task: Task; complexity: Complexity; sequence: string }> {
  const context = await getTurnContext(messages);
  const sequence = (
    describeTurn(context) +
    "\n\n" +
    getRecentMessages(messages, 2)
  ).trim();

  if (!sequence) return { task: "chat", complexity: "low", sequence };

  try {
    const { text: raw } = await generateText({
      model: getBaseModel(),
      temperature: 0,
      maxOutputTokens: 32,
      system: SYSTEM,
      prompt: sequence,
    });
    const { task, complexity } = parseLabels(raw);
    return { task, complexity, sequence };
  } catch (error) {
    console.warn("agent router failed", error);
    return { task: "chat", complexity: "low", sequence };
  }
}
