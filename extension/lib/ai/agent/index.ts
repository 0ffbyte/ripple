import {
  hasToolCall,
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
import { COMPLEXITY, INTENTS, type Complexity } from "./router";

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
    const lastUser = [...(settings.messages ?? [])]
      .reverse()
      .find((message) => message.role === "user");
    const hasFile =
      Array.isArray(lastUser?.content) &&
      lastUser.content.some((part) => part.type === "file");
    const think = complexity !== "low" || hasFile;
    const instructions = await buildSystemPrompt(think);
    const skills = intent ? await loadSkills([intent]) : [];
    console.log(
      "skills:",
      skills.map((s) => s.skillName),
    );
    console.log("complexity:", complexity);
    const activeTab = await getActiveTab();
    const prependMessages: ModelMessage[] = activeTab
      ? [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: [
                  hasFile
                    ? "I have a file attachment provided. Analyze it thoroughly."
                    : `I am currently on the following tab: ${activeTab.title} (${activeTab.url})`,
                  complexity === "high" &&
                    "Reason about this task thoroughly to refine your response. Don't skip any steps.",
                ]
                  .filter(Boolean)
                  .join("\n"),
              },
            ],
          },
        ]
      : [];

    const prunedMessages = pruneMessages({
      messages: [...prependMessages, ...(settings.messages ?? []).slice(-8)],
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
      runtimeContext: {
        intent,
        complexity,
        think,
        hasFile,
      },
    };
  },
  prepareStep: async ({ messages, runtimeContext }) => {
    const complexity = runtimeContext.complexity as Complexity;
    const intent = runtimeContext.intent as string;

    if (complexity !== "high") return {};

    const planningNudge: ModelMessage = {
      role: "assistant",
      content: [
        {
          type: "text",
          text: `This is a high-complexity ${intent} task. Let me plan the next step before acting. 
          Also, I need to provide the user with follow-up questions they can pick from to make our conversation more engaging.
          Follow-up questions must be one concise and relevant to the user's main enquiry.`,
        },
      ],
    };

    return { messages: [...messages, planningNudge] };
  },
});

export default Agent;
