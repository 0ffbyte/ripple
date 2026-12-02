import {
  isStepCount,
  pruneMessages,
  ToolLoopAgent,
  type ModelMessage,
} from "ai";
import { z } from "zod";
import { getActiveTab } from "@/lib/browser";
import { agentModel } from "../model";
import { toolRegistry } from "./tools";
import { loadSkills } from "../skills/registry";
import buildSystemPrompt from "./system";
import { COMPLEXITY, INTENTS } from "./router";

function tabShotMessage(dataUrl: string): ModelMessage | undefined {
  const match = /^data:(image\/[a-zA-Z+.-]+);base64,(.+)$/.exec(dataUrl);
  if (!match?.[1] || !match[2]) return;
  return {
    role: "assistant",
    content: [
      { type: "text", text: "Screenshot of the tab I just read." },
      {
        type: "file",
        mediaType: match[1],
        data: { type: "data", data: match[2] },
      },
    ],
  };
}

const Agent = new ToolLoopAgent({
  model: agentModel,
  tools: toolRegistry,
  stopWhen: [isStepCount(6)],
  temperature: 0.85,
  topP: 0.9,
  topK: 64,
  maxRetries: 3,
  callOptionsSchema: z.object({
    intent: z.enum(INTENTS).nullable(),
    complexity: z.enum(COMPLEXITY).nullable(),
  }),
  prepareCall: async ({ options, ...settings }) => {
    const intent = options.intent;
    const complexity = options.complexity;
    const think = complexity !== "low";
    const instructions = await buildSystemPrompt(think);
    const skills = intent ? await loadSkills([intent]) : [];
    console.log(
      "skills:",
      skills.map((s) => s.skillName),
    );
    console.log("complexity:", complexity);
    const activeTab = await getActiveTab();
    const activeTabMessage: ModelMessage[] = activeTab
      ? [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `I am currently on the following tab: ${activeTab.title} (${activeTab.url})`,
              },
            ],
          },
        ]
      : [];

    const prunedMessages = pruneMessages({
      messages: [...activeTabMessage, ...(settings.messages ?? []).slice(-8)],
      reasoning: "before-last-message",
      toolCalls: "before-last-2-messages",
      emptyMessages: "remove",
    });

    return {
      ...settings,
      messages: prunedMessages,
      instructions: [instructions, ...skills.map((s) => s.content)]
        .filter(Boolean)
        .join("\n\n"),
    };
  },
});

export default Agent;
