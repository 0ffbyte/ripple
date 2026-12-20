import { isStepCount, pruneMessages, ToolLoopAgent } from "ai";
import { z } from "zod";
import { getAgentModel } from "../model";
import { toolRegistry } from "./tools";
import { loadSkills } from "../skills/registry";
import type { ModelMessage } from "ai";
import buildSystemPrompt from "./system";
import {
  COMPLEXITY,
  getAvailableTools,
  TASK_NAMES,
  type Complexity,
  type Task,
} from "./router";
import { getActiveTab } from "@/lib/browser/tabs";

type RuntimeContext = {
  task: Task;
  complexity: Complexity;
  think: boolean;
  hasFile: boolean;
  skills: string[];
};

const Agent = new ToolLoopAgent({
  model: getAgentModel(),
  tools: toolRegistry,
  stopWhen: [isStepCount(10)],
  temperature: 0.9,
  topP: 0.95,
  callOptionsSchema: z.object({
    task: z.enum(TASK_NAMES).nullable(),
    complexity: z.enum(COMPLEXITY).nullable(),
    hasFile: z.boolean(),
  }),
  prepareCall: async ({ options, ...settings }) => {
    const task = options.task;
    const complexity = options.complexity;
    const hasFile = options.hasFile;

    console.log("task:", task);
    console.log("complexity:", complexity);

    // Tool narrowing
    const availableTools = getAvailableTools(task);

    // Dynamic thinking
    const think = complexity !== "low" || hasFile;
    const instructions = await buildSystemPrompt(think);
    const skills = task ? (await loadSkills([task])).map((s) => s.content) : [];

    // Few shot prefill
    const activeTab = await getActiveTab();
    const prependMessages: ModelMessage[] = activeTab
      ? [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: [
                  `I am currently on the following tab: ${activeTab.title} (${activeTab.url}).`,
                ]
                  .filter(Boolean)
                  .join("\n"),
              },
            ],
          },
        ]
      : [];

    // Message pruning
    const MESSAGES_TO_KEEP = hasFile || task === "buy-decision" ? 2 : 8;
    const prunedMessages = pruneMessages({
      messages: [...(settings.messages ?? []).slice(-MESSAGES_TO_KEEP)],
      reasoning: "all",
      toolCalls: "before-last-1-messages",
      emptyMessages: "remove",
    });

    return {
      ...settings,
      messages: [...prependMessages, ...prunedMessages],
      instructions: [instructions, ...skills].filter(Boolean).join("\n\n"),
      tools: availableTools,
      runtimeContext: {
        task,
        complexity,
        think,
        hasFile,
        skills,
      },
    };
  },
  prepareStep: async ({ stepNumber, runtimeContext }) => {
    const { skills, complexity } = runtimeContext as RuntimeContext;

    // Limit thinking for medium complexity tasks
    if (complexity === "medium" && stepNumber >= 1) {
      return {
        instructions: [await buildSystemPrompt(false), ...skills]
          .filter(Boolean)
          .join("\n\n"),
      };
    }

    return {};
  },
});

export default Agent;
