import { useRef, useLayoutEffect } from "react";
import { motion } from "motion/react";
import { cn } from "cn";
import {
  PlusIcon,
  ArrowUpIcon,
  SquareIcon,
  LoaderIcon,
  MinusIcon,
} from "lucide-react";
import type { ChatStatus } from "ai";

export type FileAttachment = {
  url: string;
  mediaType: string;
  filename?: string;
};

export default function Composer({
  input,
  setInput,
  handleSend,
  hasMessages,
  status,
  hasSelection,
  attachment,
  setAttachment,
}: {
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  handleSend: () => void;
  hasMessages: boolean;
  status: ChatStatus;
  hasSelection: boolean;
  attachment: FileAttachment | null;
  setAttachment: React.Dispatch<React.SetStateAction<FileAttachment | null>>;
}) {
  const canSend = input.trim().length > 0 || attachment !== null;
  const busy = status === "streaming" || status === "submitted";

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file?.type.startsWith("image/")) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      setAttachment({
        url: reader.result,
        mediaType: file.type,
        filename: file.name,
      });
      inputRef.current?.focus();
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="flex w-full flex-col gap-2 p-4">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onFile}
      />

      {attachment && (
        <div className="relative group w-fit">
          <img
            src={attachment.url}
            alt={attachment.filename ?? "Attached image"}
            className="w-18 aspect-square squircle-[28px] object-cover group-hover:blur-xs transition-all duration-200"
          />

          <Button
            onClick={() => setAttachment(null)}
            className="group-hover:flex absolute top-1/2 -translate-y-1/2 right-1/2 translate-x-1/2 hidden"
          >
            <MinusIcon size={20} strokeWidth={2} />
          </Button>
        </div>
      )}

      <motion.div
        layout="position"
        initial={{ opacity: 0, filter: "blur(4px)" }}
        animate={{ opacity: 1, filter: "blur(0px)" }}
        transition={{ duration: 0.4, delay: 0.28, ease: "easeInOut" }}
        className="flex items-center justify-between"
      >
        <Button onClick={() => fileRef.current?.click()}>
          <PlusIcon
            size={20}
            strokeWidth={2}
            className="text-zinc-50 opacity-40"
          />
        </Button>

        <PromptInput
          ref={inputRef}
          input={input}
          setInput={setInput}
          handleSend={handleSend}
          hasMessages={hasMessages}
          placeholder={hasSelection ? "Ask Ripple about this" : undefined}
        />

        <div className="flex items-center gap-2">
          <Button
            className={cn(
              "transition-colors duration-200 text-zinc-50",
              (canSend || busy) && "bg-zinc-900/20",
            )}
            onClick={handleSend}
          >
            {status === "streaming" ? (
              <SquareIcon
                size={16}
                strokeWidth={2}
                fill="currentColor"
                className="opacity-90"
              />
            ) : status === "submitted" ? (
              <LoaderIcon
                size={20}
                strokeWidth={2}
                className="opacity-90 animate-spin"
              />
            ) : (
              <ArrowUpIcon
                size={20}
                strokeWidth={2}
                className={cn(
                  "transition-opacity duration-200",
                  canSend ? "opacity-90" : "opacity-40",
                )}
              />
            )}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}

const PromptInput = ({
  ref,
  input,
  setInput,
  handleSend,
  hasMessages,
  placeholder = "Ask Ripple",
}: {
  ref: React.RefObject<HTMLTextAreaElement | null>;
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  handleSend: () => void;
  hasMessages: boolean;
  placeholder?: string;
}) => {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [input]);

  return (
    <motion.div
      layout="position"
      className="relative w-full h-full flex items-center justify-start p-0 border-0"
    >
      <textarea
        autoFocus
        ref={ref}
        rows={1}
        className="w-full max-h-24 outline-none ring-0 resize-none leading-6 p-2 pointer-events-auto"
        value={input}
        onChange={(e) => {
          const value = e.target.value;
          setInput(value.charAt(0).toUpperCase() + value.slice(1));
        }}
        onKeyDown={(e) => {
          if (e.key === " " && input.trim().length === 0) {
            e.preventDefault();
            return;
          }
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
          }
        }}
      />

      {input.trim().length < 1 && (
        <div className="absolute inset-0 text-zinc-50/60 pointer-events-none flex items-center justify-start p-2">
          <p>{hasMessages ? "Ask Ripple a follow-up" : placeholder}</p>
        </div>
      )}
    </motion.div>
  );
};

const Button = ({
  children,
  className,
  disabled = false,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  onClick?: () => void;
}) => {
  return (
    <motion.button
      layout
      initial={{ scale: 0.6, opacity: 0, filter: "blur(4px)" }}
      animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
      exit={{ scale: 0.6, opacity: 0, filter: "blur(4px)" }}
      transition={{ duration: 0.24, ease: "easeInOut" }}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "w-10 h-10 hover:bg-zinc-50/20 shrink-0 flex items-center justify-center rounded-full transition-colors duration-100",
        className,
      )}
    >
      {children}
    </motion.button>
  );
};
