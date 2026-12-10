import {
  isStepCount,
  pruneMessages,
  ToolLoopAgent,
  type ModelMessage,
} from "ai";
import { z } from "zod";
import { getActiveTab } from "@/lib/browser/tabs";
import { agentModel } from "../model";
import { toolRegistry } from "./tools";
import { loadSkills } from "../skills/registry";
import buildSystemPrompt from "./system";
import { COMPLEXITY, TASKS, type Complexity, type Task } from "./router";

const Agent = new ToolLoopAgent({
  model: agentModel,
  tools: toolRegistry,
  stopWhen: [isStepCount(6)],
  temperature: 0.92,
  topP: 0.9,
  topK: 64,
  maxRetries: 3,
  callOptionsSchema: z.object({
    task: z.enum(TASKS).nullable(),
    complexity: z.enum(COMPLEXITY).nullable(),
  }),
  prepareCall: async ({ options, ...settings }) => {
    const task = options.task;
    const complexity = options.complexity;

    // Check if the last user message has a file attachment
    const lastUser = [...(settings.messages ?? [])]
      .reverse()
      .find((message) => message.role === "user");
    const hasFile =
      Array.isArray(lastUser?.content) &&
      lastUser.content.some((part) => part.type === "file");

    // Only think if the complexity is not low or if there is a file attachment
    const think = complexity !== "low" || hasFile;
    const instructions = await buildSystemPrompt(think);
    const skills = task ? await loadSkills([task]) : [];
    console.log("task:", task);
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
                    ? "I have provided an image attachment. Analyze it thoroughly."
                    : `I am currently on the following tab: ${activeTab.title} (${activeTab.url})`,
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
        task,
        complexity,
        think,
        hasFile,
      },
    };
  },
  prepareStep: async ({ messages, runtimeContext }) => {
    const complexity = runtimeContext.complexity as Complexity;
    const task = runtimeContext.task as Task;

    if (complexity !== "high") return {};

    const planningNudge: ModelMessage = {
      role: "assistant",
      content: [
        {
          type: "text",
          text: `This is a high-complexity ${task} task. Let me plan the next step before acting. 
          Also, I need to provide the user with follow-up questions they can pick from to make our conversation more engaging.
          If It's a question about a product I really need to look up it's price online using the search_web tool.
          Follow-up questions must be one concise and relevant to the user's main enquiry.`,
        },
      ],
    };

    return { messages: [...messages, planningNudge] };
  },
});

export default Agent;
