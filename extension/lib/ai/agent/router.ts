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
Classify user intent and return one of the following: ${INTENTS.join(", ")}. 
Classify the complexity of the request based on the following:
- low: simple requests like "what is the weather?" or a greeting like "hello" or "sup?"
- medium: requests that require some thinking like "what is the best way to learn a new language?" or "summarise this article for me"
- high: requests that require a lot of thinking like "how do I build a startup?" or "how do I invest in the stock market?"
Respond in this manner:
intent: <intent>, complexity: <low|medium|high>`;

const INTENT_PATTERN = new RegExp(`\\bintent:\\s*(${INTENTS.join("|")})\\b`);
const COMPLEXITY_PATTERN = new RegExp(
  `\\bcomplexity:\\s*(${COMPLEXITY.join("|")})\\b`,
);

function parseLabels(raw: string): {
  intent: Intent | null;
  complexity: Complexity | null;
} {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, " ").toLowerCase();
  const intent = cleaned.match(INTENT_PATTERN)?.[1] as Intent | undefined;
  const complexity = cleaned.match(COMPLEXITY_PATTERN)?.[1] as
    | Complexity
    | undefined;
  return { intent: intent ?? null, complexity: complexity ?? null };
}

export default async function router(
  messages: RippleUIMessage[],
): Promise<{ intent: Intent | null; complexity: Complexity | null }> {
  const trimmed = getTurn(messages, 2);
  if (!trimmed) return { intent: null, complexity: null };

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
    return { intent: null, complexity: null };
  }
}
