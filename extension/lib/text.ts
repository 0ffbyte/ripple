export interface CompactOptions {
  /** Hard cap on output length, markers included. */
  maxChars?: number;
  /** Total slices to keep: head + tail + body slices. Min 1. */
  maxRegions?: number;
  /** 0 to 1. Share of the edge budget given to the head vs the tail. 0.5 is even. */
  bias?: number;
  /** Inserted between slices. */
  marker?: string;
}

export function compact(text: string, opts: CompactOptions = {}): string {
  const {
    maxChars = 2000,
    maxRegions = 3,
    bias = 0.5,
    marker = "\n...\n",
  } = opts;

  if (text.length <= maxChars) return text;

  const regions = Math.max(1, Math.floor(maxRegions));
  const budget = maxChars - (regions - 1) * marker.length;
  if (budget <= 0) return text.slice(0, maxChars);

  if (regions === 1) return text.slice(0, budget);

  const bodyCount = regions - 2;
  const bodyShare = bodyCount > 0 ? 0.4 : 0; // body gets 40%, edges get the rest
  const edgeBudget = Math.floor(budget * (1 - bodyShare));
  const b = Math.min(1, Math.max(0, bias));

  const headLen = Math.floor(edgeBudget * b);
  const tailLen = edgeBudget - headLen;
  const bodyLen =
    bodyCount > 0 ? Math.floor((budget * bodyShare) / bodyCount) : 0;

  const parts: string[] = [text.slice(0, headLen)];

  for (let i = 0; i < bodyCount; i++) {
    const center = Math.floor((text.length * (i + 1)) / (bodyCount + 1));
    const start = Math.min(
      Math.max(center - Math.floor(bodyLen / 2), headLen),
      text.length - tailLen - bodyLen,
    );
    parts.push(text.slice(start, start + bodyLen));
  }

  parts.push(tailLen > 0 ? text.slice(-tailLen) : "");

  return parts.join(marker);
}
