"use client";

import ChatOverlay from "@/components/chat-overlay";

export default function Home() {
  return (
    <div className="flex flex-col h-screen flex-1 items-center justify-center font-sans">
      <ChatOverlay screenshot={null} />
    </div>
  );
}

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";

export type ImageChip = { type: "image"; id: string; name: string; file: File };
export type InputPart = string | ImageChip; // widen as you add chip kinds

type Props = {
  placeholder?: string;
  className?: string;
  onChange?: (parts: InputPart[]) => void;
  /** If set, Enter submits and clears. Shift+Enter adds a line. */
  onSubmit?: (parts: InputPart[]) => void;
};

type Stored = ImageChip & { url: string };

const MIME = "application/x-chips+json";
const CHIP =
  "mx-0.5 inline-flex h-7 select-all items-center gap-1.5 whitespace-nowrap rounded-md bg-zinc-100 py-0.5 pl-0.5 pr-1 align-middle text-xs data-[selected]:outline data-[selected]:outline-2 data-[selected]:outline-blue-500 dark:bg-zinc-800";

// Chips live in the DOM, outside React, so reconciliation never fights the caret.
function chipElement(chip: Stored) {
  const el = document.createElement("span");
  el.className = CHIP;
  el.contentEditable = "false";
  el.dataset.chip = chip.id;

  const img = document.createElement("img");
  img.src = chip.url;
  img.alt = "";
  img.draggable = false;
  img.className = "size-6 rounded object-cover";

  const label = document.createElement("span");
  label.className = "max-w-40 truncate";
  label.textContent = chip.name;

  const remove = document.createElement("button");
  remove.type = "button";
  remove.dataset.remove = "";
  remove.className = "px-1 text-zinc-500";
  remove.setAttribute("aria-label", `Remove ${chip.name}`);
  remove.textContent = "×";

  el.append(img, label, remove);
  return el;
}

// Shadow roots (extension overlays) keep their own selection in Chromium
function selectionFor(el: Node): Selection | null {
  const root = el.getRootNode() as Node & {
    getSelection?: () => Selection | null;
  };
  return root.getSelection?.() ?? document.getSelection();
}

function adjacentChip(sel: Selection, back: boolean): HTMLElement | null {
  const node = sel.anchorNode;
  const offset = sel.anchorOffset;
  if (!sel.isCollapsed || !node) return null;
  let next: ChildNode | null;
  if (node instanceof Text) {
    if (back ? offset > 0 : offset < node.length) return null;
    next = back ? node.previousSibling : node.nextSibling;
  } else {
    next = node.childNodes[back ? offset - 1 : offset] ?? null;
  }
  while (next instanceof Text && !next.length)
    next = back ? next.previousSibling : next.nextSibling;
  return next instanceof HTMLElement && next.dataset.chip ? next : null;
}

export function MultiModalInput({
  placeholder = "Write something, paste or drop an image",
  className = "",
  onChange,
  onSubmit,
}: Props) {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const range = useRef<Range | null>(null);
  const store = useRef(new Map<string, Stored>());
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const chips = store.current;
    const remember = () => {
      const editor = editorRef.current;
      const sel = editor && selectionFor(editor);
      if (sel?.rangeCount && editor!.contains(sel.anchorNode))
        range.current = sel.getRangeAt(0).cloneRange();
    };
    document.addEventListener("selectionchange", remember);
    return () => {
      document.removeEventListener("selectionchange", remember);
      chips.forEach((c) => URL.revokeObjectURL(c.url));
      chips.clear();
    };
  }, []);

  function serialize(root: Node): InputPart[] {
    const parts: InputPart[] = [];
    const text = (s: string) => {
      if (!s) return;
      const last = parts[parts.length - 1];
      if (typeof last === "string") parts[parts.length - 1] = last + s;
      else parts.push(s);
    };
    const walk = (node: Node) => {
      node.childNodes.forEach((n) => {
        if (n instanceof Text) return text(n.data);
        if (!(n instanceof HTMLElement)) return;
        const stored = n.dataset.chip && store.current.get(n.dataset.chip);
        if (stored) {
          const { url: _url, ...chip } = stored;
          parts.push(chip);
        } else if (n.tagName === "BR") text("\n");
        else {
          if (/^(DIV|P)$/.test(n.tagName)) text("\n");
          walk(n);
        }
      });
    };
    walk(root);
    return parts;
  }

  function sync() {
    const parts = serialize(editorRef.current!);
    setEmpty(parts.every((p) => p === "" || p === "\n"));
    onChange?.(parts);
  }

  function insert(nodes: Node[]) {
    const editor = editorRef.current!;
    if (!nodes.length) return;
    let r = range.current;
    if (!r || !editor.contains(r.commonAncestorContainer)) {
      r = document.createRange();
      r.selectNodeContents(editor);
      r.collapse(false);
    }
    r.deleteContents();
    const frag = document.createDocumentFragment();
    frag.append(...nodes);
    const last = frag.lastChild!;
    r.insertNode(frag);
    r.setStartAfter(last);
    r.collapse(true);
    editor.focus();
    const sel = selectionFor(editor);
    sel?.removeAllRanges();
    sel?.addRange(r);
    range.current = r.cloneRange();
    sync();
  }

  function addImages(files: FileList) {
    const nodes = Array.from(files)
      .filter((file) => file.type.startsWith("image/"))
      .flatMap((file) => {
        const chip: Stored = {
          type: "image",
          id: crypto.randomUUID(),
          name: file.name || "image",
          file,
          url: URL.createObjectURL(file),
        };
        store.current.set(chip.id, chip);
        return [chipElement(chip), document.createTextNode(" ")];
      });
    insert(nodes);
  }

  const unselect = () =>
    editorRef.current
      ?.querySelectorAll("[data-selected]")
      .forEach((c) => c.removeAttribute("data-selected"));

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.nativeEvent.isComposing) return;
    // Let the remove button handle its own keys
    if (e.target !== e.currentTarget) return;
    const editor = e.currentTarget;

    if (e.key === "Enter") {
      e.preventDefault();
      if (onSubmit && !e.shiftKey) {
        const parts = serialize(editor);
        if (parts.every((p) => typeof p === "string" && !p.trim())) return;
        onSubmit(parts);
        editor.replaceChildren();
        range.current = null;
        sync();
      } else document.execCommand("insertLineBreak");
      return;
    }

    const sel = selectionFor(editor);
    const isDelete = e.key === "Backspace" || e.key === "Delete";
    const chip =
      isDelete && sel ? adjacentChip(sel, e.key === "Backspace") : null;
    if (!chip) return unselect();
    e.preventDefault();
    // First press selects, second removes
    if (chip.hasAttribute("data-selected")) chip.remove();
    else {
      unselect();
      chip.setAttribute("data-selected", "");
    }
    sync();
  }

  function onCopy(e: ClipboardEvent<HTMLDivElement>) {
    const sel = selectionFor(e.currentTarget);
    if (!sel || sel.isCollapsed) return;
    e.preventDefault();
    const parts = serialize(sel.getRangeAt(0).cloneContents());
    e.clipboardData.setData(
      "text/plain",
      parts.map((p) => (typeof p === "string" ? p : `[${p.name}]`)).join(""),
    );
    e.clipboardData.setData(
      MIME,
      JSON.stringify(
        parts.map((p) => (typeof p === "string" ? p : { id: p.id })),
      ),
    );
    if (e.type === "cut") {
      sel.getRangeAt(0).deleteContents();
      sync();
    }
  }

  function onPaste(e: ClipboardEvent) {
    e.preventDefault();
    const data = e.clipboardData;
    if (data.files.length) return addImages(data.files);
    const own = data.getData(MIME);
    // Chips copied from another instance fall back to plain text
    const parts: (string | { id: string })[] = own ? JSON.parse(own) : [];
    if (
      own &&
      parts.every((p) => typeof p === "string" || store.current.has(p.id))
    )
      return insert(
        parts.map((p) =>
          typeof p === "string"
            ? document.createTextNode(p)
            : chipElement(store.current.get(p.id)!),
        ),
      );
    insert([document.createTextNode(data.getData("text/plain"))]);
  }

  function onDrop(e: DragEvent) {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    const doc = document as Document & {
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
    };
    const pos = doc.caretPositionFromPoint?.(e.clientX, e.clientY);
    let r: Range | null = null;
    if (pos) {
      r = document.createRange();
      r.setStart(pos.offsetNode, pos.offset);
    } else r = doc.caretRangeFromPoint?.(e.clientX, e.clientY) ?? null;
    if (r && editorRef.current!.contains(r.startContainer)) {
      const node = r.startContainer;
      const el = node instanceof Element ? node : node.parentElement;
      const chip = el?.closest("[data-chip]");
      if (chip) r.setStartAfter(chip);
      r.collapse(true);
      range.current = r;
    }
    addImages(e.dataTransfer.files);
  }

  return (
    <div
      className={`rounded-xl border border-zinc-300 bg-white text-zinc-900 focus-within:border-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 ${className}`}
      onDragOver={(e) =>
        e.dataTransfer.types.includes("Files") && e.preventDefault()
      }
      onDrop={onDrop}
    >
      <div className="relative">
        {empty && (
          <span className="pointer-events-none absolute left-4 top-4 text-zinc-500">
            {placeholder}
          </span>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={placeholder}
          className="max-h-80 min-h-32 overflow-auto whitespace-pre-wrap break-words p-4 leading-8 outline-none"
          onInput={sync}
          onKeyDown={onKeyDown}
          onPointerDown={unselect}
          onClick={(e) => {
            const button = (e.target as Element).closest("[data-remove]");
            if (!button) return;
            button.closest("[data-chip]")?.remove();
            e.currentTarget.focus();
            sync();
          }}
          onCopy={onCopy}
          onCut={onCopy}
          onPaste={onPaste}
        />
      </div>
    </div>
  );
}
