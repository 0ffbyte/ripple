"use client";

import SetupScreen from "@/components/chat-overlay/setup-screen";
import ChatOverlayShell from "@/components/chat-overlay/shell";
import { TraceLoader } from "@/components/chat/trace";

export default function Home() {
  return (
    <div className="fixed bg-zinc-900 inset-0 z-99 w-screen h-screen flex items-end justify-center pb-9 font-sans text-zinc-50 pointer-events-none">
      <TraceLoader complexity="low" />
    </div>
  );
}
