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
  const [name, setName] = useState("");

  useEffect(() => {
    browser.storage.local.get("userName").then(({ userName }) => {
      if (typeof userName === "string") setName(userName);
    });
  }, []);

  function onNameChange(value: string) {
    setName(value);
    void browser.storage.local.set({ userName: value.trim() });
  }

  return (
    <div className="w-80 h-fit p-3 flex flex-col gap-4 items-start justify-start font-sans text-sm text-zinc-50">
      <div className="flex flex-col gap-2">
        <p className="text-zinc-50/50">Model Status</p>
        <p className="text-zinc-50">
          {progress}% <span className="text-zinc-500">{phase}</span>
        </p>
      </div>

      <div className="flex w-full flex-col gap-2">
        <p className="text-zinc-50/50">Preferences</p>
        <label className="flex w-full flex-col gap-1">
          <span>Name</span>
          <input
            type="text"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            placeholder="Your name"
            autoComplete="name"
            className="w-full rounded-md bg-zinc-800 px-2 py-1.5 text-zinc-50 outline-none placeholder:text-zinc-500"
          />
        </label>
        <p>Persona</p>
        <p>Sound</p>
        <p>Shortcut</p>
      </div>
    </div>
  );
}
