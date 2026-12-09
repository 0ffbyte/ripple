import { type UIMessage } from "ai";
import { z } from "zod";
import { COMPLEXITY, TASKS } from "./router";

export const messageMetadataSchema = z.object({
  task: z.enum(TASKS).nullable().optional(),
  complexity: z.enum(COMPLEXITY).nullable().optional(),
});

export type MessageMetadata = z.infer<typeof messageMetadataSchema>;

// Create a typed UIMessage
export type RippleUIMessage = UIMessage<MessageMetadata>;
