import {
  hasToolCall,
  isStepCount,
  pruneMessages,
  ToolLoopAgent,
  type ModelMessage,
} from "ai";
import { z } from "zod";
import { getActiveTab } from "@/lib/browser/tabs";
import { getAgentModel } from "../model";
import { toolRegistry } from "./tools";
import { loadSkills } from "../skills/registry";
import buildSystemPrompt from "./system";
import { COMPLEXITY, TASKS, type Complexity, type Task } from "./router";

type RuntimeContext = {
  task: Task;
  complexity: Complexity;
  think: boolean;
  hasFile: boolean;
};

const Agent = new ToolLoopAgent({
  model: getAgentModel(),
  tools: toolRegistry,
  stopWhen: [isStepCount(8)],
  temperature: 1,
  topP: 0.95,
  topK: 64,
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
    const skills = task ? (await loadSkills([task])).map((s) => s.content) : [];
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
          {
            role: "assistant",
            content: [
              {
                type: "text",
                text: `This is a ${complexity} complexity ${task} task. I'll plan the next step before acting. `,
              },
            ],
          },
        ]
      : [];

    const prunedMessages = pruneMessages({
      messages: [...prependMessages, ...(settings.messages ?? []).slice(-8)],
      reasoning: "all",
      toolCalls: "before-last-2-messages",
      emptyMessages: "remove",
    });

    return {
      ...settings,
      messages: prunedMessages,
      instructions: [instructions, ...skills].filter(Boolean).join("\n\n"),
      runtimeContext: {
        task,
        complexity,
        think,
        hasFile,
      },
    };
  },
  prepareStep: async ({ messages, stepNumber, runtimeContext }) => {
    const { complexity } = runtimeContext as RuntimeContext;

    // cleanup reasoning tokens on long agentic steps
    if (stepNumber >= 2 && complexity !== "low") {
      console.log("cleaned up reasoning tokens for step", stepNumber);
      return {
        messages: pruneMessages({
          messages,
          reasoning: "all",
          toolCalls: "none",
          emptyMessages: "remove",
        }),
      };
    }

    return {};
  },
});

export default Agent;
