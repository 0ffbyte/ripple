export function toImageBitmap(dataUrl: string): Promise<ImageBitmap> {
  const bin = atob(dataUrl.split(",")[1] ?? "");
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return createImageBitmap(new Blob([bytes], { type: "image/jpeg" }));
}

export const pauseMedia = (root: ParentNode = document) => {
  for (const el of root.querySelectorAll("*")) {
    if (el instanceof HTMLMediaElement && !el.paused) el.pause();
    if (el.shadowRoot) pauseMedia(el.shadowRoot);

    if (el instanceof HTMLIFrameElement) {
      try {
        if (el.contentDocument) pauseMedia(el.contentDocument);
      } catch {
        // cross-origin frame
      }
    }
  }
};

export const resumeMedia = (root: ParentNode = document) => {
  for (const el of root.querySelectorAll("*")) {
    if (el instanceof HTMLMediaElement && el.paused) el.play();
    if (el.shadowRoot) resumeMedia(el.shadowRoot);
  }
};
