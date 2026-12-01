import { useEffect, useState } from "react";
import type { ModelState } from "@/lib/ai/model";
import "../../assets/tailwind.css";

export function useModelStatus() {
  const [state, setState] = useState<ModelState>({
    phase: "idle",
    progress: 0,
    error: "",
  });

  useEffect(() => {
    const port = browser.runtime.connect({ name: "status" });
    port.onMessage.addListener((m) => {
      if (m.type === "STATE") {
        setState({
          phase: m.phase,
          progress: m.progress ?? 0,
          error: m.error ?? "",
        });
      }
    });
    return () => port.disconnect();
  }, []);

  return state;
}

export default function Popup() {
  const { progress, phase } = useModelStatus();
  return (
    <div className="w-80 h-fit p-3 flex flex-col gap-4 items-start justify-start font-sans text-sm text-zinc-50">
      <div className="flex flex-col gap-2">
        <p className="text-zinc-50/50">Model Status</p>
        <p className="text-zinc-50">
          {progress}% <span className="text-zinc-500">{phase}</span>
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-zinc-50/50">Information</p>
        <p>Model ID: onnx-community/gemma-4-E2B-it-ONNX</p>
        <p>Model Version: 1.0.0</p>
      </div>
    </div>
  );
}
