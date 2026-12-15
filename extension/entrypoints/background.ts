import server from "@/lib/server/_index";

export default defineBackground({
  type: "module",
  main() {
    server();

    browser.runtime.onInstalled.addListener(({ reason }) => {
      if (reason !== "install") return;

      browser.tabs
        .query({ url: ["http://*/*", "https://*/*"] })
        .then((tabs) =>
          Promise.all(
            tabs.map((tab) =>
              tab.id == null
                ? undefined
                : browser.tabs.reload(tab.id).catch(() => {}),
            ),
          ),
        );
    });
  },
});
