import { generateText } from "ai";
import { baseModel } from "@/lib/ai/model";
import { getTurn } from "@/lib/ui";
import type { RippleUIMessage } from "./types";

export const INTENTS = [
  "summarise",
  "explain",
  "compare",
  "chat",
  "rewrite",
] as const;

export const COMPLEXITY = ["low", "medium", "high"] as const;

export type Intent = (typeof INTENTS)[number];
export type Complexity = (typeof COMPLEXITY)[number];

const SYSTEM = `
Classify the user's message. Reply with exactly one line and nothing else.
Intent must be one of: ${INTENTS.join(", ")}.
Complexity must be one of:
- low: simple requests like "what is the weather?" or a greeting like "hello" or "sup?"
- medium: requests that require some thinking like "what is the best way to learn a new language?" or "summarise this article"
- high: requests that require a lot of thinking like philosophical questions or "whats the meaning of life?" or for financial or medical advice like "how do I invest in the stock market?"
If unsure between two levels, pick the higher one.
Respond in this manner:
intent: <intent>, complexity: <low|medium|high>`;

const INTENT_PATTERN = new RegExp(`\\bintent:\\s*(${INTENTS.join("|")})\\b`);
const COMPLEXITY_PATTERN = new RegExp(
  `\\bcomplexity:\\s*(${COMPLEXITY.join("|")})\\b`,
);

function parseLabels(raw: string): {
  intent: Intent;
  complexity: Complexity;
} {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, " ").toLowerCase();
  const intent = cleaned.match(INTENT_PATTERN)?.[1] as Intent | undefined;
  const complexity = cleaned.match(COMPLEXITY_PATTERN)?.[1] as
    | Complexity
    | undefined;
  return { intent: intent ?? "chat", complexity: complexity ?? "medium" };
}

export default async function router(
  messages: RippleUIMessage[],
): Promise<{ intent: Intent; complexity: Complexity }> {
  const trimmed = getTurn(messages, 2);
  if (!trimmed) return { intent: "chat", complexity: "low" };

  try {
    const { text: raw } = await generateText({
      model: baseModel,
      temperature: 0,
      maxOutputTokens: 32,
      system: SYSTEM,
      prompt: trimmed,
    });
    const { intent, complexity } = parseLabels(raw);
    return { intent, complexity };
  } catch (error) {
    console.warn("agent router failed", error);
    return { intent: "chat", complexity: "low" };
  }
}
