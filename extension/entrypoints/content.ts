import "../assets/tailwind.css";
import ChatOverlay from "./chat-overlay/App";
import { pauseMedia, resumeMedia, toImageBitmap } from "@/lib/browser/dom";
import { createRoot, type Root } from "react-dom/client";
import { createElement } from "react";

export default defineContentScript({
  matches: ["*://*/*"],
  matchAboutBlank: true,
  matchOriginAsFallback: true,
  cssInjectionMode: "ui",
  async main(ctx) {
    let screenshot: any;
    let selection: string;
    let root: Root | undefined;
    let openLock = false;

    const UI = await createShadowRootUi(ctx, {
      name: "chat-overlay",
      position: "modal",
      anchor: "body",
      zIndex: 99999,
      isolateEvents: ["keydown", "keyup", "keypress", "wheel"], // dismiss input events on underlying page
      onMount: (container, _, shadowHost) => {
        pauseMedia();

        shadowHost.setAttribute("popover", "manual");
        shadowHost.showPopover();
        container.style.pointerEvents = "none";

        const app = document.createElement("div");
        container.append(app);

        root = createRoot(app);

        root.render(
          createElement(ChatOverlay, {
            screenshot,
            selection,
            closing: false,
          }),
        );

        return root;
      },
      onRemove: (root) => {
        root?.unmount();
        resumeMedia();
      },
    });

    const closeChatUI = () => {
      if (!UI.mounted) return;
      root?.render(
        createElement(ChatOverlay, {
          screenshot,
          selection,
          closing: true,
          onClosed: () => {
            if (UI.mounted) UI.remove();
          },
        }),
      );
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !UI.mounted) return;
      event.preventDefault();
      event.stopPropagation();
      closeChatUI();
    };

    window.addEventListener("keydown", onKeyDown, true);
    ctx.onInvalidated(() =>
      window.removeEventListener("keydown", onKeyDown, true),
    );

    browser.runtime.onMessage.addListener(async (message) => {
      if (message?.type === "dismiss-chat") {
        closeChatUI();
        return;
      }

      if (message?.type === "toggle-chat") {
        if (UI.mounted) {
          closeChatUI();
          return;
        }
        if (openLock) return;
        openLock = true;
        try {
          try {
            // lock scroll at current position
            // capture a tab screenshot for chat overlay
            const { dataUrl } = await browser.runtime.sendMessage({
              type: "CAPTURE",
              quality: 22,
            });

            screenshot = { dataUrl, bitmap: await toImageBitmap(dataUrl) };
            selection = window.getSelection()?.toString() ?? "";
          } catch (error) {
            console.warn("Could not capture tab for chat overlay:", error);
            screenshot = null;
            selection = "";
          }
          UI.mount();
        } finally {
          openLock = false;
        }
      }
    });
  },
});
