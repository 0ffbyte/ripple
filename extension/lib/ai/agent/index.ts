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
  getTask,
  TASK_NAMES,
  type Complexity,
  type TaskName,
} from "./router";
import { getActiveTab } from "@/lib/browser/tabs";
import { compactHistory } from "./history";

type RuntimeContext = {
  task: TaskName;
  complexity: Complexity;
  think: boolean;
  hasFile: boolean;
  skills: string[];
};

const Agent = new ToolLoopAgent({
  model: getAgentModel(),
  tools: toolRegistry,
  stopWhen: [isStepCount(6)],
  temperature: 1,
  topP: 0.95,
  callOptionsSchema: z.object({
    task: z.enum(TASK_NAMES),
    complexity: z.enum(COMPLEXITY),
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
    const { excludeFollowUp, forceThinking } = getTask(task);
    const think = complexity !== "low" || hasFile || Boolean(forceThinking);
    const instructions = await buildSystemPrompt(
      think,
      Boolean(excludeFollowUp),
    );
    const skills = (await loadSkills([task])).map((s) => s.content);

    // Few shot prefill
    const activeTab = await getActiveTab();
    const seedMessages: ModelMessage[] = activeTab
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
    const MESSAGES_TO_KEEP = hasFile || Boolean(forceThinking) ? 2 : 8;
    const prunedMessages = pruneMessages({
      messages: [...(settings.messages ?? []).slice(-MESSAGES_TO_KEEP)],
      reasoning: "all",
      toolCalls: "before-last-1-messages",
      emptyMessages: "remove",
    });

    const compactedMessages = compactHistory(prunedMessages);

    console.log("prunedMessages:", compactedMessages);

    return {
      ...settings,
      messages: [...seedMessages, ...compactedMessages],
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
