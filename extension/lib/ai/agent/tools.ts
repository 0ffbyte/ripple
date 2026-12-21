import { tool, type InferUITools } from "ai";
import { z } from "zod";
import { extractTabContent } from "@/lib/browser/extract";
import { addTabToAgentGroup, resolveTab, waitForTab } from "@/lib/browser/tabs";
import { getLocationInfo } from "./system";
import { compact } from "@/lib/text";
import { parseNoteSequence } from "./notes";

const DEFERRED = false; // eanbles toolSearch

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
        "The Google search query. Compose a detailed and complete question that covers everything the user wants to know to search for. E.g. 'What is the weather in Tokyo?'",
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

const playMidi = tool({
  deferLoading: DEFERRED,
  description:
    "Play a looping MIDI tune. Use when the user wants music, a melody, or a beat. Compose the notes.",
  inputSchema: z.object({
    notes: z
      .string()
      .optional()
      .describe(
        "Looping progression as one string. Each step is a chord with a lead. Example: 'C4+E4+G4+C5 A3+C4+E4+E5 F3+A3+C4+A4 G3+B3+D4+G4' or 'C Am F G7'. A plain melody like 'C5 E5 G5 C5' is voiced as chords under that lead. Use 0 or r for a rest. 8 to 16 steps.",
      ),
  }),
  execute: async ({ notes }) => {
    const sequence = parseNoteSequence(notes);
    // simulated delay
    console.log("playMidi", notes, sequence);
    await new Promise((resolve) => setTimeout(resolve, 100));
    return {
      result: "Launched a looping MIDI tune.",
      hint: "Tap to play. The sequence repeats.",
      notes: sequence,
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
  list_tabs: listTabs,
  search_web: searchWeb,
  read_memory: readMemory,
  get_weather: getWeather,
  play_game: playGame,
  play_midi: playMidi,
};

export type Tools = InferUITools<typeof toolRegistry>;
export type ToolName = keyof Tools;
