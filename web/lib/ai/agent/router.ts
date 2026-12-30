// Mirrors the task and complexity labels in extension/lib/ai/agent/router.ts
export const TASK_NAMES = [
  "chat",
  "analyze-image",
  "draft-article",
  "buy-decision",
  "draft-email",
] as const;
export type TaskName = (typeof TASK_NAMES)[number];

export const COMPLEXITY = ["low", "medium", "high"] as const;
export type Complexity = (typeof COMPLEXITY)[number];
