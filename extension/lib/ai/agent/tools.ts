import { tool, type InferUITool } from "ai";
import { z } from "zod";
import { extractTabContent } from "@/lib/browser/extract";
import { addTabToAgentGroup, resolveTab, waitForTab } from "@/lib/browser/tabs";
import { getLocationContext } from "./system";

const DEFERRED = false; // eanbles toolSearch

/* -------------------------------------------------------------------------- */
/*  Page content                                                              */
/* -------------------------------------------------------------------------- */

const readTab = tool({
  deferLoading: DEFERRED,
  description:
    "Read the content of the current browser tab. Use ONLY when the user asks about, summarizes, explains, analyzes, or references the current webpage. Do not use for general knowledge questions.",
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

      const content = await extractTabContent(tab.tabId);
      const { favIconUrl } = await browser.tabs.get(tab.tabId);

      yield {
        tabId: tab.tabId,
        title: content.title,
        url: content.url,
        icon: favIconUrl,
        text: content.text,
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

const searchWeb = tool({
  deferLoading: DEFERRED,
  description:
    "Search Google using a question. Returns the search results title, URL, and text.",
  inputSchema: z.object({
    query: z
      .string()
      .min(1)
      .describe(
        "The Google search query.Compose a detailed question to search for. E.g. 'What is the weather in Tokyo?'",
      ),
  }),
  execute: async ({ query }) => {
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
      const result = await extractTabContent(tabId);

      if (!result.text)
        return { error: "Could not extract Google search results." };

      return {
        query,
        result,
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

const readHistory = tool({
  deferLoading: DEFERRED,
  description:
    "Call this first on any personal request: recommendations, what to buy or pick, what is right for them, or anything that depends on their taste or past browsing.",
  inputSchema: z.object({}),
  execute: async () => {
    const limit = 12;

    const history = await browser.history.search({
      text: "",
      startTime: Date.now() - limit * 86_400_000,
      maxResults: limit,
    });

    const sortedHistory = history
      .map((item) => ({
        title: item.title,
        lastVisit: item.lastVisitTime
          ? new Date(item.lastVisitTime).toISOString()
          : undefined,
        visitCount: item.visitCount,
      }))
      .sort((a, b) => (b.visitCount ?? 0) - (a.visitCount ?? 0));

    console.log(sortedHistory);

    return {
      history: sortedHistory,
    };
  },
});

/* -------------------------------------------------------------------------- */
/*  Utility                                                                   */
/* -------------------------------------------------------------------------- */

const playGame = tool({
  deferLoading: DEFERRED,
  description:
    "Open a game for the user to play. Use when the user asks to play a game, play Skip, or wants something to do.",
  inputSchema: z.object({}),
  execute: async () => {
    // simulated delay
    await new Promise((resolve) => setTimeout(resolve, 400));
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
      const location = getLocationContext();
      city = location?.country;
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
  list_tabs: listTabs,
  search_web: searchWeb,
  read_history: readHistory,
  get_weather: getWeather,
  play_game: playGame,
};

export type ToolName = keyof typeof toolRegistry;

export type SearchWebTool = InferUITool<typeof searchWeb>;
export type ReadTabTool = InferUITool<typeof readTab>;
export type ReadHistoryTool = InferUITool<typeof readHistory>;
export type GetWeatherTool = InferUITool<typeof getWeather>;
export type ListTabsTool = InferUITool<typeof listTabs>;
export type PlayGameTool = InferUITool<typeof playGame>;
