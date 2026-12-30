// Mirrors the tool shapes in extension/lib/ai/agent/tools.ts
export type Tools = {
  read_tab: {
    input: { tabId?: number };
    output: { title?: string; text?: string };
  };
  open_tab: {
    input: { url: string };
    output: { title?: string; url?: string; text?: string };
  };
  list_tabs: {
    input: Record<string, never>;
    output: {
      tabs: {
        tabId: number;
        title: string;
        summary: string;
        icon: string;
        active: boolean;
        pinned: boolean;
      }[];
    };
  };
  search_web: {
    input: { query: string };
    output: { query?: string; result?: string };
  };
  read_memory: {
    input: { query?: string };
    output: {
      history: { title?: string; lastVisit?: string; visitCount?: number }[];
    };
  };
  get_weather: {
    input: { city?: string };
    output: {
      city: string;
      condition: string;
      temperatureC: number;
      humidityPercent: number;
      windKph: number;
      forecast: {
        day: string;
        highC: number;
        lowC: number;
        condition: string;
      }[];
    };
  };
  play_game: {
    input: Record<string, never>;
    output: { result: string; hint: string };
  };
};

export type ToolName = keyof Tools;
