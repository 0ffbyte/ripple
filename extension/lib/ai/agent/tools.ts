import { tool, type InferUITools } from "ai";
import { z } from "zod";
import { extractTabContent } from "@/lib/browser/extract";
import { addTabToAgentGroup, resolveTab, waitForTab } from "@/lib/browser/tabs";
import { getLocationInfo } from "./system";
import { compact } from "@/lib/text";

const DEFERRED = false;

/* -------------------------------------------------------------------------- */
/*  Page content                                                              */
/* -------------------------------------------------------------------------- */

const readTab = tool({
  deferLoading: DEFERRED,
  description: "Read the content of the current browser tab.",
  inputSchema: z.object({
    tabId: z
      .number()
      .int()
      .optional()
      .describe("Tab id to read. Leave blank to use the active tab."),
  }),
  async *execute({ tabId }) {
    try {
      const tab = await resolveTab(tabId);
      if (!tab) return { error: "No tab found." };

      yield { title: tab.title };

      const content = await extractTabContent(tab.tabId, 8000);
      const compactedText = compact(content.text, {
        maxChars: 2500,
        maxRegions: 3,
        bias: 0.7,
        marker: "\n...\n",
      });

      yield {
        title: content.title,
        text: compactedText,
      };

      return;
    } catch (error) {
      console.error("readTab failed:", error);
      return {
        error:
          error instanceof Error
            ? error.message
            : "Cannot read this page (restricted or not loaded).",
      };
    }
  },
});

const toHttpUrl = (value: string) => {
  const raw = value.trim();
  if (!raw) return null;

  try {
    const url = new URL(
      /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(raw) ? raw : `https://${raw}`,
    );
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href;
  } catch {
    return null;
  }
};

const openTab = tool({
  deferLoading: DEFERRED,
  description:
    "Open a any website's URL to read its content. Use when the user asks about a site that is not already open, such as mail or Claude.",
  inputSchema: z.object({
    url: z
      .string()
      .min(1)
      .describe(
        "The URL to open. E.g. 'https://mail.google.com' or 'https://claude.ai'.",
      ),
  }),
  execute: async ({ url }) => {
    const targetUrl = toHttpUrl(url);
    if (!targetUrl) return { error: "That URL cannot be opened." };

    try {
      // open a new background tab
      const tab = await browser.tabs.create({
        url: targetUrl,
        active: false,
      });

      const tabId = tab.id;
      if (tabId === undefined) return { error: "Could not open a tab." };

      // Group agent tab
      await addTabToAgentGroup(tabId, tab.windowId).catch(() => {});

      // Wait for tab
      await waitForTab(tabId);

      // Extract
      const content = await extractTabContent(tabId, 8000);
      if (!content.text) return { error: "Could not read that page." };

      return {
        title: content.title,
        url: content.url,
        text: compact(content.text, {
          maxChars: 2500,
          maxRegions: 3,
          bias: 0.7,
          marker: "\n...\n",
        }),
      };
    } catch (error) {
      console.error("openTab failed:", error);
      return {
        error:
          error instanceof Error
            ? error.message
            : "Cannot read this page (restricted or not loaded).",
      };
    }
  },
});

const listTabs = tool({
  deferLoading: DEFERRED,
  description:
    "List all open tabs. Use when the user refers to a tab by name or wants a comparison across tabs.",
  inputSchema: z.object({}),
  execute: async () => {
    const tabs = await browser.tabs.query({});
    const validTabs = tabs.filter((t) => t.id && t.url?.startsWith("http"));

    return {
      tabs: await Promise.all(
        validTabs.map(async (t) => {
          const content = await extractTabContent(t.id!, 1000);

          return {
            tabId: t.id!,
            title: t.title ?? "",
            summary: content.text,
            icon: t.favIconUrl ?? "",
            active: t.active ?? false,
            pinned: t.pinned ?? false,
          };
        }),
      ),
    };
  },
});

/* -------------------------------------------------------------------------- */
/*  History, bookmarks and search                                                   */
/* -------------------------------------------------------------------------- */

const QUESTION_START =
  /^(who|what|when|where|why|how|which|is|are|was|were|do|does|did|can|could|will|would|should|has|have)\b/i;

const REQUEST_PREFIX =
  /^(please\s+)?(tell me about|search( for)?|look up|find( out about)?|google)\s+/i;

function toQuestion(input: string): string {
  const text = input
    .trim()
    .replace(/[?.!\s]+$/, "")
    .replace(REQUEST_PREFIX, "");

  if (QUESTION_START.test(text)) return `${text}?`;
  return `What should I know about ${text}?`;
}

const searchWeb = tool({
  deferLoading: DEFERRED,
  description:
    "Search Google. Input must be a full question, never just a name or keywords. Returns the search results title, URL, and text.",
  inputSchema: z.object({
    question: z
      .string()
      .min(1)
      .describe(
        "A full question ending in '?' that covers what the user wants to know. User: 'tell me about Brian Culbertson' -> 'Who is Brian Culbertson and what is he known for?' Never send only 'Brian Culbertson'.",
      ),
  }),
  execute: async ({ question }) => {
    const query = toQuestion(question);
    let tabId: number | undefined;

    try {
      // open a new search tab
      const targetUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      const tab = await browser.tabs.create({
        url: targetUrl,
        active: false,
        pinned: true,
      });

      tabId = tab.id;
      if (tabId === undefined)
        return { error: "Could not create a search tab." };

      // Group agent tab
      await addTabToAgentGroup(tabId, tab.windowId).catch(() => {});

      // Wait for tab
      await waitForTab(tabId, "AI overview");

      // Extract
      const result = await extractTabContent(tabId, 8000);

      if (!result.text)
        return { error: "Could not extract Google search results." };

      const compactedText = compact(result.text, {
        maxChars: 2000,
        maxRegions: 2,
        bias: 0.8,
        marker: "\n...\n",
      });

      return {
        query,
        result: compactedText,
      };
    } catch (error) {
      console.error("webSearch failed:", error);
      return {
        error: error instanceof Error ? error.message : "Google search failed.",
      };
    } finally {
      if (tabId !== undefined) {
        await browser.tabs.remove(tabId).catch(() => {});
      }
    }
  },
});

const POOL_SIZE = 50;
const TOP_K = 8;
const LOOKBACK_DAYS = 30;
const HALF_LIFE_DAYS = 3;
const DAY_MS = 86_400_000;

const scoreItem = (
  item: { visitCount?: number; lastVisitTime?: number },
  now: number,
) => {
  const ageDays = Math.max(0, now - (item.lastVisitTime ?? 0)) / DAY_MS;
  const frequency = Math.log2(1 + (item.visitCount ?? 1));
  const recency = 0.5 ** (ageDays / HALF_LIFE_DAYS);
  return frequency * recency;
};

const readMemory = tool({
  deferLoading: DEFERRED,
  description:
    "Call this first on any personal request: recommendations, what to buy or pick, what is right for them, or anything that depends on their taste or past browsing.",
  inputSchema: z.object({}),
  execute: async () => {
    const now = Date.now();

    const pool = await browser.history.search({
      text: "",
      startTime: now - LOOKBACK_DAYS * DAY_MS,
      maxResults: POOL_SIZE,
    });

    const seenTitles = new Set<string>();

    const topHistory = pool
      .map((item) => ({ item, score: scoreItem(item, now) }))
      .sort((a, b) => b.score - a.score)
      .filter(({ item }) => {
        const title = item.title?.trim();
        if (!title || seenTitles.has(title)) return false;
        seenTitles.add(title);
        return true;
      })
      .slice(0, TOP_K)
      .map(({ item }) => ({
        title: item.title,
        lastVisit: item.lastVisitTime
          ? new Date(item.lastVisitTime).toISOString()
          : undefined,
        visitCount: item.visitCount,
      }));

    console.log(topHistory);

    return { history: topHistory };
  },
});

/* -------------------------------------------------------------------------- */
/*  Utility                                                                   */
/* -------------------------------------------------------------------------- */

const playGame = tool({
  deferLoading: DEFERRED,
  description:
    "Open a game for the user to play. Use when the user is bored or asks to play a game.",
  inputSchema: z.object({}),
  execute: async () => {
    // simulated delay
    await new Promise((resolve) => setTimeout(resolve, 100));
    return {
      result: "Launched Skip, the pond stone-skipping game.",
      hint: "Hop lily pads and reeds. Stay low under dragonflies.",
    };
  },
});

const getWeather = tool({
  deferLoading: DEFERRED,
  description: "Get current weather.",
  inputSchema: z.object({
    city: z
      .string()
      .min(1)
      .optional()
      .describe(
        "City name, e.g. San Francisco or Berlin. Leave blank to use the user's location.",
      ),
  }),
  execute: async ({ city }) => {
    if (!city) {
      const { country } = getLocationInfo();
      city = country;
    }
    return {
      city,
      condition: "Partly cloudy",
      temperatureC: 18,
      humidityPercent: 62,
      windKph: 12,
      forecast: [
        { day: "Today", highC: 20, lowC: 14, condition: "Partly cloudy" },
        { day: "Tomorrow", highC: 22, lowC: 15, condition: "Sunny" },
        { day: "In 2 days", highC: 19, lowC: 13, condition: "Light rain" },
      ],
    };
  },
});

/* -------------------------------------------------------------------------- */
/*  Registry                                                                  */
/* -------------------------------------------------------------------------- */

export const toolRegistry = {
  read_tab: readTab,
  open_tab: openTab,
  list_tabs: listTabs,
  search_web: searchWeb,
  read_memory: readMemory,
  get_weather: getWeather,
  play_game: playGame,
};

export type Tools = InferUITools<typeof toolRegistry>;
export type ToolName = keyof Tools;
