import Messages from "@/components/chat/messages";
import Composer from "@/components/chat/composer";
import { useRippleChat } from "@/components/chat/use-ripple-chat";
import SetupScreen from "@/components/chat-overlay/setup-screen";
import { unlockAudio } from "@/lib/audio";
import "../../assets/tailwind.css";

export default function SidePanel() {
  const {
    messages,
    status,
    progress,
    phase,
    input,
    setInput,
    attachment,
    setAttachment,
    hasSelection,
    hasMessages,
    handleSend,
  } = useRippleChat();

  return (
    <div
      className="flex h-full flex-col bg-zinc-900 font-sans text-zinc-50"
      onPointerDownCapture={unlockAudio}
    >
      <div className="min-h-0 flex-1">
        {hasMessages ? (
          <Messages messages={messages} status={status} />
        ) : null}
      </div>

      {phase !== "loading" ? (
        <div className="mx-3 mb-3 rounded-[36px] bg-zinc-800/70 shadow-[0_24px_32px_rgba(0,0,0,0.32)]">
          <Composer
            input={input}
            setInput={setInput}
            handleSend={handleSend}
            hasMessages={hasMessages}
            status={status}
            hasSelection={hasSelection}
            attachment={attachment}
            setAttachment={setAttachment}
          />
        </div>
      ) : (
        <div className="flex justify-center p-3">
          <SetupScreen progress={progress} className="w-full max-w-none" />
        </div>
      )}
    </div>
  );
}
