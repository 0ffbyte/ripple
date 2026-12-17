import RippleEffect from "../../components/chat-overlay/ripple-effect";
import ChatOverlayShell from "../../components/chat-overlay/shell";

// Main
export default function ChatOverlay({
  screenshot,
  selection,
  closing = false,
  onClosed,
}: {
  screenshot: { dataUrl: string; bitmap: ImageBitmap };
  selection: string;
  closing?: boolean;
  onClosed?: () => void;
}) {
  return (
    <div className="fixed inset-0 z-99 w-screen h-screen flex items-end justify-center pb-9 font-sans text-zinc-50 pointer-events-none">
      <RippleEffect image={screenshot.bitmap} closing={closing} />
      <ChatOverlayShell
        selection={selection}
        closing={closing}
        onClosed={onClosed}
      />
    </div>
  );
}
