import { z } from "zod";
import { getActiveTab } from "@/lib/browser/tabs";
import type { RippleUIMessage } from "./types";

export function lastUserMessage(messages: RippleUIMessage[]) {
  return [...messages].reverse().find((message) => message.role === "user");
}

// Main exports
export const turnContextSchema = z.object({
  hasImage: z.boolean(),
  hasSelection: z.boolean(),
  tab: z
    .object({
      title: z.string(),
      url: z.string(),
    })
    .nullable(),
});

export type TurnContext = z.infer<typeof turnContextSchema>;

export async function getTurnContext(
  messages: RippleUIMessage[],
): Promise<TurnContext> {
  const parts = lastUserMessage(messages)?.parts ?? [];
  const tab = await getActiveTab();

  return {
    hasImage: parts.some(
      (part) => part.type === "file" && part.mediaType.startsWith("image"),
    ),
    hasSelection: parts.some((part) => part.type === "data-selection"),
    tab: tab ? { title: tab.title, url: tab.url } : null,
  };
}

export function describeTurn(context: TurnContext): string {
  const lines: string[] = [];

  if (context.hasImage) lines.push("The user attached an image.");
  if (context.tab) {
    lines.push(
      `The user is on web page: ${context.tab.title} (${context.tab.url})`,
    );
  }
  if (!context.hasImage && !context.tab) {
    lines.push("No page or image is attached.");
  }
  if (context.hasSelection) lines.push("The user selected text on the page.");

  return lines.join("\n");
}
