const openPanelWindows = new Set<number>();

function canShowOverlay(url?: string) {
  return !!url && /^https?:/.test(url);
}

function toggleSidePanel(windowId: number) {
  if (typeof browser.sidePanel?.open === "function") {
    if (openPanelWindows.has(windowId) && browser.sidePanel.close) {
      void browser.sidePanel.close({ windowId });
      return;
    }

    void browser.sidePanel.open({ windowId });
    return;
  }

  const sidebarAction = (
    browser as typeof browser & {
      sidebarAction?: { toggle: () => void };
    }
  ).sidebarAction;
  sidebarAction?.toggle();
}

export default function registerCommands() {
  browser.sidePanel?.onOpened?.addListener(({ windowId }) => {
    openPanelWindows.add(windowId);
  });
  browser.sidePanel?.onClosed?.addListener(({ windowId }) => {
    openPanelWindows.delete(windowId);
  });

  browser.commands.onCommand.addListener((command, tab) => {
    if (command !== "toggle-chat") return;

    if (tab?.id != null && canShowOverlay(tab.url)) {
      browser.tabs.sendMessage(tab.id, { type: "toggle-chat" }).catch(() => {});
      return;
    }

    if (tab?.windowId != null) toggleSidePanel(tab.windowId);
  });
}
