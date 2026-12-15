import { transformersJS } from "@browser-ai/transformers-js";
import { extractReasoningMiddleware, wrapLanguageModel } from "ai";

const MODEL_ID = "onnx-community/gemma-4-E2B-it-ONNX";
const RELOAD_GAP_MS = 15_000;

export type ModelState = {
  phase: "idle" | "loading" | "ready" | "error";
  progress: number;
  error?: string;
};

const middleware = extractReasoningMiddleware({
  tagName: { opening: "<think>thought\n", closing: "</think>" },
});

function createModels() {
  const base = transformersJS(MODEL_ID, {
    device: "webgpu",
    dtype: "q4f16",
    isVisionModel: true,
  });
  const agent = wrapLanguageModel({
    model: base,
    middleware,
  });
  return { base, agent };
}

let models = createModels();
let state: ModelState = { phase: "idle", progress: 0 };

export const getBaseModel = () => models.base;
export const getAgentModel = () => models.agent;

export const getState = () => state;
function setState(s: ModelState) {
  state = s;
  listeners.forEach((fn) => fn(s));
}

const listeners = new Set<(s: ModelState) => void>();

export function subscribe(fn: (s: ModelState) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let loading: Promise<void> | null = null;
let lastPct = -1;

const isNetworkError = (e: unknown) =>
  String(e instanceof Error ? e.message : e)
    .toLowerCase()
    .includes("network error");

async function reloadExtension() {
  const stored = await browser.storage.session.get("reloadedAt");
  const reloadedAt = Number(stored.reloadedAt ?? 0);
  if (Date.now() - reloadedAt < RELOAD_GAP_MS) return;
  await browser.storage.session.set({ reloadedAt: Date.now() });
  browser.runtime.reload();
}

self.addEventListener("unhandledrejection", (event) => {
  if (!isNetworkError(event.reason)) return;
  event.preventDefault();
  void reloadExtension();
});

export function warmUpModel() {
  loading ??= (async () => {
    if ((await getBaseModel().availability()) === "unavailable") {
      throw new Error("This browser does not support WebGPU inference.");
    }
    setState({ phase: "loading", progress: 0 });
    await getBaseModel().createSessionWithProgress((p: any) => {
      const pct = Math.round(
        (typeof p === "number" ? p : (p?.progress ?? 0)) * 100,
      );
      if (pct !== lastPct) {
        lastPct = pct;
        setState({ phase: "loading", progress: pct });
      }
    });
    setState({ phase: "ready", progress: 100 });
  })().catch((e) => {
    console.error("Failed to warm up model", e);
    if (isNetworkError(e)) {
      void reloadExtension();
      return;
    }
    loading = null;
    setState({ phase: "error", progress: 0, error: e?.message ?? String(e) });
    throw e;
  });
  return loading;
}
