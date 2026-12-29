import { useRef, useState, useLayoutEffect } from "react";
import { motion } from "motion/react";
import { cn } from "cn";
import { PlusIcon, ArrowUpIcon, SquareIcon, LoaderIcon } from "lucide-react";
import type { ChatStatus } from "ai";

export type FileAttachment = {
  url: string;
  mediaType: string;
  filename?: string;
};

type Props = {
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  handleSend: () => void;
  hasMessages: boolean;
  status: ChatStatus;
  hasSelection: boolean;
  attachment: FileAttachment | null;
  setAttachment: React.Dispatch<React.SetStateAction<FileAttachment | null>>;
};

// Real text standing in for the chip: thumbnail slot + name, between invisible markers
function chipToken({ filename = "image" }: FileAttachment) {
  const name = filename.length > 14 ? `${filename.slice(0, 12)}…` : filename;
  return `\u2063${"\u00a0".repeat(7)}${name.replace(/ /g, "\u00a0")}\u00a0\u2063`;
}

// The textarea and its mirror must wrap identically
const TEXT = "w-full p-2 leading-6 whitespace-pre-wrap break-words";

export default function Composer({
  input,
  setInput,
  handleSend,
  hasMessages,
  status,
  hasSelection,
  attachment,
  setAttachment,
}: Props) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const caretRef = useRef<[number, number] | null>(null); // caret to restore after render
  const knownRef = useRef<FileAttachment | null>(null); // lets undo revive a chip
  const [chipAt, setChipAt] = useState(0); // chip position within `input`

  const token = attachment ? chipToken(attachment) : "";
  const start = Math.min(chipAt, input.length);
  const end = start + token.length;
  const value = input.slice(0, start) + token + input.slice(start);
  const empty = !input.trim() && !attachment;
  const placeholder = hasMessages
    ? "Ask Ripple a follow-up"
    : hasSelection
      ? "Ask Ripple about this"
      : "Ask Ripple";

  const syncScroll = () => {
    mirrorRef.current!.scrollTop = inputRef.current!.scrollTop;
  };

  useLayoutEffect(() => {
    const el = inputRef.current!;
    if (attachment) knownRef.current = attachment;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
    if (caretRef.current) el.setSelectionRange(...caretRef.current);
    caretRef.current = null;
    syncScroll();
  });

  function attach(file?: File) {
    if (!file?.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const next = {
        url: reader.result as string,
        mediaType: file.type,
        filename: file.name,
      };
      let at = inputRef.current!.selectionStart;
      if (at > start) at = Math.max(start, at - token.length);
      const after = at + chipToken(next).length;
      caretRef.current = [after, after];
      setChipAt(at);
      setAttachment(next);
      inputRef.current!.focus();
    };
    reader.readAsDataURL(file);
  }

  function onChange({ target: el }: React.ChangeEvent<HTMLTextAreaElement>) {
    const known = attachment ?? knownRef.current;
    const chip = known ? chipToken(known) : "";
    const at = chip ? el.value.indexOf(chip) : -1;
    const text =
      at < 0
        ? el.value.replace(/\u2063/g, "")
        : el.value.slice(0, at) + el.value.slice(at + chip.length);

    if (at >= 0) setChipAt(at);
    setAttachment(at < 0 ? null : known);
    caretRef.current = [el.selectionStart, el.selectionEnd];
    setInput(text.charAt(0).toUpperCase() + text.slice(1));
  }

  // Keep the caret and selection edges out of the chip
  function onSelect() {
    const el = inputRef.current!;
    const { selectionStart: a, selectionEnd: b, selectionDirection } = el;
    const nearest = a - start < end - a ? start : end;
    const snap = (n: number, edge: number) => (n > start && n < end ? edge : n);
    const from = snap(a, a === b ? nearest : start);
    const to = snap(b, a === b ? nearest : end);
    if (from !== a || to !== b)
      el.setSelectionRange(from, to, selectionDirection);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.nativeEvent.isComposing) return;
    const el = e.currentTarget;
    const { key, shiftKey } = e;
    const caret = el.selectionStart;

    if (token && caret === el.selectionEnd) {
      // Select the whole chip and let the browser delete it
      if (
        (key === "Backspace" && caret === end) ||
        (key === "Delete" && caret === start)
      ) {
        return el.setSelectionRange(start, end);
      }
      const left = key === "ArrowLeft" && caret === end;
      if (!shiftKey && (left || (key === "ArrowRight" && caret === start))) {
        e.preventDefault();
        const jump = left ? start : end;
        return el.setSelectionRange(jump, jump);
      }
    }

    if (key === " " && empty) e.preventDefault();
    if (key === "Enter" && !shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  const busy = status === "streaming" || status === "submitted";
  const canSend = !empty;
  const Icon =
    status === "streaming"
      ? SquareIcon
      : status === "submitted"
        ? LoaderIcon
        : ArrowUpIcon;

  return (
    <div className="flex w-full flex-col gap-2 p-4">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          attach(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <motion.div
        layout="position"
        initial={{ opacity: 0, filter: "blur(4px)" }}
        animate={{ opacity: 1, filter: "blur(0px)" }}
        transition={{ duration: 0.4, delay: 0.28, ease: "easeInOut" }}
        className="flex items-center justify-between"
      >
        <Button onClick={() => fileRef.current?.click()}>
          <PlusIcon size={20} className="text-zinc-50 opacity-40" />
        </Button>

        <motion.div
          layout="position"
          className="relative flex h-full w-full items-center"
        >
          <div
            ref={mirrorRef}
            aria-hidden
            className={cn(
              TEXT,
              "pointer-events-none absolute inset-0 overflow-hidden text-zinc-50",
            )}
          >
            {input.slice(0, start)}
            {attachment && (
              <span className="relative rounded-full bg-zinc-50/15 shadow-[0_0_0_1px] shadow-zinc-50/15">
                <img
                  src={attachment.url}
                  alt=""
                  className="absolute left-0.5 top-1/2 size-5 -translate-y-1/2 rounded-full object-cover"
                />
                {token}
              </span>
            )}
            {input.slice(start)}
            {"\u200b"}
          </div>

          <textarea
            autoFocus
            ref={inputRef}
            rows={1}
            aria-label={placeholder}
            className={cn(
              TEXT,
              "relative max-h-24 resize-none bg-transparent text-transparent caret-zinc-50 outline-none ring-0 scrollbar-none",
            )}
            value={value}
            onChange={onChange}
            onSelect={onSelect}
            onKeyDown={onKeyDown}
            onScroll={syncScroll}
            onPaste={(e) => {
              const file = e.clipboardData.files[0];
              if (!file?.type.startsWith("image/")) return;
              e.preventDefault();
              attach(file);
            }}
          />

          {empty && (
            <p className="pointer-events-none absolute inset-0 flex items-center p-2 text-zinc-50/60">
              {placeholder}
            </p>
          )}
        </motion.div>

        <Button
          className={cn("text-zinc-50", (canSend || busy) && "bg-zinc-900/20")}
          onClick={handleSend}
        >
          <Icon
            size={status === "streaming" ? 16 : 20}
            fill={status === "streaming" ? "currentColor" : "none"}
            className={cn(
              "transition-opacity duration-200",
              canSend || busy ? "opacity-90" : "opacity-40",
              status === "submitted" && "animate-spin",
            )}
          />
        </Button>
      </motion.div>
    </div>
  );
}

const Button = (props: {
  children: React.ReactNode;
  className?: string;
  onClick: () => void;
}) => (
  <motion.button
    layout
    type="button"
    initial={{ scale: 0.6, opacity: 0, filter: "blur(4px)" }}
    animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
    exit={{ scale: 0.6, opacity: 0, filter: "blur(4px)" }}
    transition={{ duration: 0.24, ease: "easeInOut" }}
    onClick={props.onClick}
    className={cn(
      "flex size-10 shrink-0 items-center justify-center rounded-full transition-colors duration-200 hover:bg-zinc-50/20",
      props.className,
    )}
  >
    {props.children}
  </motion.button>
);
