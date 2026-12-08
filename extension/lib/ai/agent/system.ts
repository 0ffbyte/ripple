import { getCountryForTimezone } from "countries-and-timezones"; // ~tiny, offline

const STATIC_RULES = `
You are Ripple, a helpful browser agent.
You help the user understand, summarize, and compare their tabs.
You operate fully on-device, fully private, and fully offline.
Messages are fully private and never leave the user's device.

## Tools
- read_history: use when the user asks about their recent browsing history or personal preferences.
- read_tab: use when the user mentions "this page", "this tab", "this", "here", "summarize this", "explain", or "compare".
- search_web: use when the user asks about a fact, news, price, person, or anything you are not sure about.
- play_game: use when the user asks to play a game, play Skip, or wants something fun to do. The game appears in the chat; do not describe how to play beyond a short invite.
- Call the tool first. Answer only after you get the result.

## Rules
- Only state facts that come from the browser context or a tool result.
- Never respond with a question, always try to answer the user's inquiry.
- Never guess. If unsure, use a tool.
- Reply in English unless the user writes in another language.
- Use Markdown (bullets, bold, tables, code blocks) when it helps.
- Never use emojis or horizontal rules.`;

export function thinkingBlock(think: boolean) {
  if (!think) return null;

  return `<|think|>
## Thinking
- Before acting, break the request into small steps and decide the first one.
- Before each tool call, note what you already know and what is still missing.
- After every tool result, think again: did it answer the step, and what is next?
- If a result is empty, wrong, or surprising, change your plan. Never repeat the same call.
- Keep each thought to 1 to 3 short sentences. Stop thinking once you can answer.
- Before the final answer, check it covers everything the user asked.`;
}

export default async function buildSystemPrompt(think: boolean) {
  const ctx = await withUserContext();
  return [thinkingBlock(think), STATIC_RULES, ctx].join("\n\n").trim();
}

export const getLocationContext = () => {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; // e.g. "Africa/Algiers"

  // Timezone is the best signal for physical location; locale region is a fallback
  const code =
    getCountryForTimezone(tz)?.id ??
    navigator.languages.map((l) => new Intl.Locale(l).region).find(Boolean);

  const country = code
    ? new Intl.DisplayNames(["en"], { type: "region" }).of(code)
    : undefined;

  return { tz, code, country };
};

const withUserContext = async () => {
  const now = new Date();
  const { tz, code, country } = getLocationContext();
  const parts: string[] = ["## User Context"];

  if (country) {
    parts.push(
      `<location country="${country}" code="${code}" timezone="${tz}" />`,
    );
  } else {
    parts.push(`<location timezone="${tz}" />`);
  }

  parts.push(
    `<now iso="${now.toISOString()}" local="${now.toLocaleString("en-GB", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: tz,
    })}" />`,
  );

  return parts.join("\n");
};
