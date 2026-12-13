import { generateText } from "ai";
import { baseModel } from "@/lib/ai/model";
import { getRecentMessages } from "@/lib/ui";
import type { RippleUIMessage } from "./types";

export const TASKS = [
  "analyze-image",
  "buy-decision",
  "summarise",
  "explain",
  "compare",
  "chat",
  "rewrite",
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
- high: requests that require a lot of thinking like philosophical questions or "whats the meaning of life?" or for financial or medical advice like "how do I invest in the stock market?"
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
): Promise<{ task: Task; complexity: Complexity }> {
  const trimmed = getRecentMessages(messages, 2).slice(0, 100);
  console.log("trimmed messages:", trimmed);
  if (!trimmed) return { task: "chat", complexity: "low" };

  try {
    const { text: raw } = await generateText({
      model: baseModel,
      temperature: 0,
      maxOutputTokens: 32,
      system: SYSTEM,
      prompt: trimmed,
    });
    const { task, complexity } = parseLabels(raw);
    return { task, complexity };
  } catch (error) {
    console.warn("agent router failed", error);
    return { task: "chat", complexity: "low" };
  }
}
