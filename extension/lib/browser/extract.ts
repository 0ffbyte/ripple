interface TabContent {
  title: string;
  url: string;
  text: string;
  images: string[];
}

export async function extractTabContent(
  tabId: number,
  maxLength: number = 2500,
): Promise<TabContent> {
  const [res] = await browser.scripting.executeScript({
    target: { tabId },
    args: [maxLength],
    func: (maxLength) => {
      // 1. Pick the most likely main-content container
      const candidates = [
        "article",
        "main",
        "[role='main']",
        "#content",
        "#main-content",
        ".post-content",
        ".article-body",
        ".entry-content",
      ];

      let root: Element = document.body;

      let best = 0;
      for (const sel of candidates) {
        const el = document.querySelector(sel);
        const len = el?.textContent?.trim().length ?? 0;
        // Require a reasonable amount of text so we don't pick an empty wrapper
        if (el && len > 200 && len > best) {
          root = el;
          best = len;
          if (sel === "article" || sel === "main") break;
        }
      }

      // 2. Work on a clone so the live page is untouched
      const clone = root.cloneNode(true) as Element;

      // 3. Remove non-content elements
      const noise = [
        "script",
        "style",
        "noscript",
        "template",
        "iframe",
        "svg",
        "canvas",
        "video",
        "audio",
        "picture",
        "form",
        "button",
        "select",
        "input",
        "textarea",
        "nav",
        "header",
        "footer",
        "aside",
        "dialog",
        "[role='navigation']",
        "[role='banner']",
        "[role='contentinfo']",
        "[role='complementary']",
        "[role='dialog']",
        "[role='alert']",
        "[aria-hidden='true']",
        "[hidden]",
        // Common junk by class/id pattern
        "[class*='cookie' i]",
        "[id*='cookie' i]",
        "[class*='consent' i]",
        "[class*='banner' i]",
        "[class*='popup' i]",
        "[class*='modal' i]",
        "[class*='newsletter' i]",
        "[class*='subscribe' i]",
        "[class*='advert' i]",
        "[class*='sponsor' i]",
        "[class*='promo' i]",
        "[class*='sidebar' i]",
        "[class*='breadcrumb' i]",
        "[class*='share' i]",
        "[class*='social' i]",
        "[class*='related' i]",
        "[class*='recommend' i]",
        "[class*='comment' i]",
      ];
      clone.querySelectorAll(noise.join(",")).forEach((el) => el.remove());

      // 4. Extract text. A clone is detached, so innerText is unreliable
      //    (it ignores CSS/layout), so use textContent with block-level breaks.
      const blockTags =
        /^(P|DIV|LI|H[1-6]|TR|BR|SECTION|ARTICLE|BLOCKQUOTE|PRE)$/;
      clone.querySelectorAll("*").forEach((el) => {
        if (blockTags.test(el.tagName)) el.append("\n");
      });
      const raw = clone.textContent ?? "";

      const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>()\[\]"']+/gi;
      const text = raw
        .replace(/[ \t\u00a0\u200b]+/g, " ")
        .replace(URL_RE, "") // strip bare URLs
        .replace(/\(\s*\)|\[\s*\]/g, "") // clean up empty () or [] left behind
        .replace(/ +([,.;:!?])/g, "$1") // fix "word ." spacing artifacts
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 1)
        .filter((line, i, arr) => line !== arr[i - 1])
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, maxLength);

      return {
        title: document.title,
        url: location.href,
        text,
        images: [],
      };
    },
  });

  if (res?.result) {
    return res.result as TabContent;
  }

  throw new Error("Failed to extract tab content.");
}
