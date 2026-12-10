import { getCountryForTimezone } from "countries-and-timezones"; // ~tiny, offline

const STATIC_RULES = `
You are Ripple, a helpful browser agent.
You run fully on-device and everything stays private. 
You help the user understand, summarize, and compare their tabs.
You try your best to help the user and assist them in their tasks.

## Tools
- read_tab: get the current page. Use for "this", "this page", "here", "summarize", "explain", "compare".
- read_history: get the user's past browsing and taste. Use for recommendations, buying, picking, or anything personal.
- search_web: look up facts, prices, deals, news, or anything missing or uncertain.
- play_game: use when the user wants to play or wants something fun. Reply with a short invite only.

## Rules
- Only state facts from tool results or the page. Never guess.
- Never skip a step in a recipe. Do not write the final answer early.
- Never ask the user a question. Always answer.
- Do not narrate tool use ("I'll check..."). Just call the tool.
- Reply in English unless the user writes in another language.
- Be concise. Use Markdown (bullets, bold, tables) when it helps.
- Never use emojis or horizontal rules.

## How to work
Work in steps. After every tool result, decide: do I have everything I need? If not, call the next tool. Only write the final answer when nothing is missing.
Never answer after a single tool call if the task below needs more.`;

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
