import { type UIMessage } from "ai";
import { z } from "zod";
import { COMPLEXITY, TASK_NAMES } from "./router";

export const messageMetadataSchema = z.object({
  task: z.enum(TASK_NAMES).nullable().optional(),
  complexity: z.enum(COMPLEXITY).nullable().optional(),
});

export type MessageMetadata = z.infer<typeof messageMetadataSchema>;

// Create a typed UIMessage
export type RippleUIMessage = UIMessage<MessageMetadata>;
