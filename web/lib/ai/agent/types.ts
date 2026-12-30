import type { UIMessage } from "ai";
import type { Complexity, TaskName } from "./router";

export type MessageMetadata = {
  task?: TaskName | null;
  complexity?: Complexity | null;
};

export type RippleUIMessage = UIMessage<MessageMetadata>;
export type RipplePart = RippleUIMessage["parts"][number];
