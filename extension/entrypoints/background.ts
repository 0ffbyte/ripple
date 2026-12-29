import server from "@/lib/server/_index";
import { warmUpModel } from "@/lib/ai/model";

export default defineBackground({
  type: "module",
  main() {
    server();

    // warm up model on browser startup
    browser.runtime.onStartup.addListener(() => {
      console.log("onStartup triggered");
      void warmUpModel();
    });

    // reload tabs on extension install
    browser.runtime.onInstalled.addListener(({ reason }) => {
      if (reason !== "install") return;

      void warmUpModel();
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
