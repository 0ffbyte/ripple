export async function resolveTab(
  tabId?: number,
): Promise<{ tabId: number; title: string } | null> {
  if (tabId !== undefined) {
    const tab = await browser.tabs.get(tabId).catch(() => undefined);
    if (tab?.id === undefined) return null;
    return { tabId: tab.id, title: tab.title ?? "" };
  }
  const [active] = await browser.tabs.query({
    active: true,
    lastFocusedWindow: true,
  });
  if (active?.id === undefined) return null;
  return { tabId: active.id, title: active.title ?? "" };
}

export async function getActiveTab(): Promise<{
  tabId: number;
  title: string;
  url: string;
} | null> {
  const [active] = await browser.tabs.query({
    active: true,
    currentWindow: true,
  });
  if (active?.id === undefined) return null;
  return { tabId: active.id, title: active.title ?? "", url: active.url ?? "" };
}

const AGENT_GROUP_TITLE = "Ripple";
const AGENT_GROUP_COLOR = "blue"; // grey | blue | red | yellow | green | pink | purple | cyan | orange

let groupLock: Promise<unknown> = Promise.resolve();

export function addTabToAgentGroup(tabId: number, windowId: number) {
  const run = async () => {
    const [existing] = await browser.tabGroups.query({
      title: AGENT_GROUP_TITLE,
      windowId,
    });

    if (existing) {
      await browser.tabs.group({ tabIds: tabId, groupId: existing.id });
      return;
    }

    const groupId = await browser.tabs.group({
      tabIds: tabId,
      createProperties: { windowId },
    });

    await browser.tabGroups.update(groupId, {
      title: AGENT_GROUP_TITLE,
      color: AGENT_GROUP_COLOR,
      collapsed: false,
    });
  };

  const next = groupLock.then(run, run);
  groupLock = next.catch(() => {});
  return next;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function pageContains(tabId: number, text: string): Promise<boolean> {
  try {
    const [res] = await browser.scripting.executeScript({
      target: { tabId },
      args: [text],
      // Runs inside the page, so it must be self-contained.
      func: (text: string) => {
        const norm = (s: string) =>
          s
            .normalize("NFKD")
            .replace(/\p{M}+/gu, "") // strip diacritics
            .toLowerCase()
            .replace(/[^\p{L}\p{N}]+/gu, " ") // punctuation/whitespace -> space
            .trim();
        return norm(document.body?.innerText ?? "").includes(norm(text));
      },
    });
    return res?.result === true;
  } catch {
    return false; // injection can fail mid-navigation; the caller will retry
  }
}

async function pageHasContent(tabId: number): Promise<boolean> {
  try {
    const [res] = await browser.scripting.executeScript({
      target: { tabId },
      func: () => (document.body?.innerText ?? "").trim().length > 40,
    });
    return res?.result === true;
  } catch {
    return false;
  }
}

export async function waitForTab(
  tabId: number,
  stopReason?: string,
  timeoutMs = 12_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let loaded = false;

  while (Date.now() < deadline) {
    const tab = await browser.tabs.get(tabId).catch(() => null);
    if (!tab) throw new Error("Tab was closed.");

    loaded = tab.status === "complete" && !!tab.url?.startsWith("http");
    if (loaded) {
      const ready = stopReason
        ? await pageContains(tabId, stopReason)
        : await pageHasContent(tabId);
      if (ready) return;
    }
    await sleep(250);
  }

  // A missing keyword times out quietly, a page that never loads throws.
  if (!loaded) throw new Error("Timed out waiting for the page to load.");
}

// Capture the visible tab. Call this before the chat overlay mounts.
export const tabShots = new Map<number, string>();
export async function screenshotTab(
  tabId: number,
  quality: number = 20,
): Promise<string> {
  const tab = await browser.tabs.get(tabId);
  if (!tab) throw new Error("No tab found");
  const { windowId } = tab;

  const dataUrl = await browser.tabs.captureVisibleTab(windowId, {
    format: "jpeg",
    quality,
  });

  if (!dataUrl) throw new Error("Screenshot capture returned no image data");
  tabShots.set(tabId, dataUrl);
  return dataUrl;
}
