import { useState, useRef, useEffect } from "react";
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
  useSortable,
} from "@dnd-kit/sortable";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { BlockInserterPopup } from "./BlockInserter";
import { ConfigPanel } from "./ConfigPanel";
import { useLessonStore } from "../useLesson";
import { registry } from "../activities/registry";
import { contentRegistry } from "../content/registry";
import type { ActivityBlock } from "../lib/types";

// ─── Category badge colours ───────────────────────────────────────────────────
const BADGE: Record<string, { bg: string; text: string }> = {
  Quiz:  { bg: "bg-blue-100",   text: "text-blue-700" },
  Code:  { bg: "bg-amber-100",  text: "text-amber-700" },
  Game:  { bg: "bg-green-100",  text: "text-green-700" },
  Media: { bg: "bg-purple-100", text: "text-purple-700" },
};
function badge(cat: string) {
  return BADGE[cat] ?? { bg: "bg-gray-100", text: "text-gray-600" };
}

// ─── Block row with inline insert-after button ────────────────────────────────
function InsertableRow({
  block,
  index,
  isSelected,
  onSelect,
  onDelete,
  onTitleChange,
  onToggleHidden,
  onInsertAt,
}: {
  block: import("../lib/types").LessonBlock;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onTitleChange: (t: string) => void;
  onToggleHidden: () => void;
  onInsertAt: (type: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  const plugin = block.kind === "activity"
    ? registry.get(block.type)
    : contentRegistry.get(block.type);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: block.id });
  const bd = badge(plugin?.category ?? "");
  const style = { transform: CSS.Transform.toString(transform), transition };
  const isHidden = block.hidden ?? false;

  // Close popup on outside click
  useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <div
      ref={(node) => {
        setNodeRef(node);
        (wrapRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
      }}
      style={style}
      className={`relative pb-1 ${isDragging ? "opacity-30 z-50" : ""}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-2">
        {/* Step number */}
        <span className={`flex-shrink-0 w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center select-none transition-colors ${isHidden ? "bg-gray-100 text-gray-300" : "bg-gray-200 text-gray-500"}`}>
          {index + 1}
        </span>

        {/* Block card */}
        <div
          className={`group flex-1 flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 bg-white cursor-pointer transition-all ${
            isHidden ? "opacity-50" : ""
          } ${
            isSelected
              ? "border-blue-500 shadow-md shadow-blue-100"
              : "border-gray-200 hover:border-gray-300 hover:shadow-sm"
          }`}
          onClick={onSelect}
        >
          {/* Drag handle */}
          <button
            {...listeners}
            {...attributes}
            className="flex-shrink-0 cursor-grab active:cursor-grabbing text-gray-300 hover:text-gray-400 p-0.5 transition-colors"
            onClick={(e) => e.stopPropagation()}
            tabIndex={-1}
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <circle cx="7" cy="5" r="1.4" /><circle cx="13" cy="5" r="1.4" />
              <circle cx="7" cy="10" r="1.4" /><circle cx="13" cy="10" r="1.4" />
              <circle cx="7" cy="15" r="1.4" /><circle cx="13" cy="15" r="1.4" />
            </svg>
          </button>

          {/* Category badge */}
          <span className={`flex-shrink-0 text-xs font-bold px-2 py-0.5 rounded-md ${bd.bg} ${bd.text}`}>
            {plugin?.category ?? "?"}
          </span>

          {/* Editable title */}
          <input
            className="flex-1 min-w-0 text-sm font-medium text-gray-800 bg-transparent border-none outline-none truncate"
            value={block.title ?? plugin?.label ?? block.type}
            onChange={(e) => onTitleChange(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            placeholder="Untitled activity"
          />

          {block.kind === "activity" && (
            <span className="flex-shrink-0 text-xs text-gray-400 font-medium">{block.points}pt</span>
          )}

          {/* Hidden badge */}
          {isHidden && (
            <span className="flex-shrink-0 text-[10px] font-bold text-gray-400 uppercase tracking-wide">Hidden</span>
          )}

          {/* Eye toggle */}
          <button
            onClick={(e) => { e.stopPropagation(); onToggleHidden(); }}
            title={isHidden ? "Show to students" : "Hide from students"}
            className={`flex-shrink-0 p-1 rounded-md transition-all ${
              isHidden
                ? "opacity-100 text-gray-400 hover:text-gray-600"
                : "opacity-0 group-hover:opacity-100 text-gray-300 hover:text-gray-500"
            }`}
            tabIndex={-1}
          >
            {isHidden ? (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
            )}
          </button>

          {/* Delete */}
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-md hover:bg-red-50 text-gray-400 hover:text-red-500"
            tabIndex={-1}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>

      {/* Insert-after strip — visible on hover or when popup is open */}
      <div
        className={`absolute -bottom-2 left-8 right-0 flex items-center z-20 transition-opacity ${hovered || open ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-1 h-px bg-blue-200" />
        <button
          ref={btnRef}
          onClick={() => setOpen((v) => !v)}
          className="flex-shrink-0 mx-1.5 w-5 h-5 rounded-full bg-blue-500 hover:bg-blue-600 text-white flex items-center justify-center shadow transition-colors"
          title="Insert block below"
        >
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 4v16m8-8H4" />
          </svg>
        </button>
        <div className="flex-1 h-px bg-blue-200" />

        {/* Inserter popup */}
        {open && (
          <BlockInserterPopup
            mode="button"
            anchorRef={btnRef}
            onInsert={(type) => { onInsertAt(type); setOpen(false); }}
            onClose={() => setOpen(false)}
          />
        )}
      </div>
    </div>
  );
}

// ─── Slash-command input at bottom of list ────────────────────────────────────
function SlashInputRow({ onInsert }: { onInsert: (type: string) => void }) {
  const [value, setValue] = useState("");
  const [showPopup, setShowPopup] = useState(false);
  const [slashQuery, setSlashQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  // Popup registers its key handler here; slash input forwards events to it
  const popupKeyHandler = useRef<((key: string) => void) | null>(null);

  useEffect(() => {
    if (!showPopup) return;
    function handler(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setShowPopup(false);
        setValue("");
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showPopup]);

  // Native DOM listener — runs before React synthetic and before platform interception
  useEffect(() => {
    if (!showPopup || !inputRef.current) return;
    const el = inputRef.current;
    function handler(e: KeyboardEvent) {
      if (["ArrowDown", "ArrowUp", "Enter", "Escape"].includes(e.key)) {
        e.preventDefault();
        popupKeyHandler.current?.(e.key);
      }
    }
    el.addEventListener("keydown", handler);
    return () => el.removeEventListener("keydown", handler);
  }, [showPopup]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const v = e.target.value;
    setValue(v);
    if (v.startsWith("/")) {
      setSlashQuery(v.slice(1));
      setShowPopup(true);
    } else {
      setShowPopup(false);
    }
  }

  function handleInsert(type: string) {
    onInsert(type);
    setValue("");
    setShowPopup(false);
    inputRef.current?.focus();
  }

  return (
    <div ref={wrapRef} className="relative mt-4" onClick={(e) => e.stopPropagation()}>
      {showPopup && (
        <BlockInserterPopup
          mode="slash"
          anchorRef={inputRef as React.RefObject<HTMLElement | null>}
          slashQuery={slashQuery}
          onInsert={handleInsert}
          onClose={() => { setShowPopup(false); setValue(""); }}
          onExternalKey={(h) => { popupKeyHandler.current = h; }}
        />
      )}
      <div className="flex items-center gap-2">
        <span className="flex-shrink-0 w-6" />
        <div
          className={`flex-1 flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-colors ${
            showPopup
              ? "border-blue-400 bg-blue-50"
              : "border-dashed border-gray-200 bg-white hover:border-gray-300"
          }`}
        >
          <svg className="w-4 h-4 text-gray-300 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <input
            ref={inputRef}
            className="flex-1 text-sm text-gray-500 bg-transparent outline-none placeholder-gray-300"
            placeholder="Type / to add a block…"
            value={value}
            onChange={handleChange}
            onFocus={() => { if (value.startsWith("/")) setShowPopup(true); }}
          />
          {value && (
            <button
              onMouseDown={(e) => { e.preventDefault(); setValue(""); setShowPopup(false); }}
              className="text-gray-300 hover:text-gray-500"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────
function EmptyState({ onInsert }: { onInsert: (type: string) => void }) {
  const [value, setValue] = useState("");
  const [showPopup, setShowPopup] = useState(false);
  const [slashQuery, setSlashQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const popupKeyHandler = useRef<((key: string) => void) | null>(null);

  useEffect(() => {
    if (!showPopup) return;
    function handler(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setShowPopup(false); setValue("");
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showPopup]);

  // Native DOM listener on the input for popup key navigation
  useEffect(() => {
    if (!showPopup || !inputRef.current) return;
    const el = inputRef.current;
    function handler(e: KeyboardEvent) {
      if (e.key === "Enter" && !showPopup) return;
      if (["ArrowDown", "ArrowUp", "Enter", "Escape"].includes(e.key)) {
        e.preventDefault();
        popupKeyHandler.current?.(e.key);
      }
    }
    el.addEventListener("keydown", handler);
    return () => el.removeEventListener("keydown", handler);
  }, [showPopup]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const v = e.target.value;
    setValue(v);
    if (v.startsWith("/")) { setSlashQuery(v.slice(1)); setShowPopup(true); }
    else setShowPopup(false);
  }

  return (
    <div
      ref={wrapRef}
      className="relative flex flex-col items-center justify-center min-h-[420px]"
      onClick={(e) => e.stopPropagation()}
    >
      {showPopup && (
        <BlockInserterPopup
          mode="slash"
          anchorRef={inputRef as React.RefObject<HTMLElement | null>}
          slashQuery={slashQuery}
          onInsert={(type) => { onInsert(type); setValue(""); setShowPopup(false); }}
          onClose={() => { setShowPopup(false); setValue(""); }}
          onExternalKey={(h) => { popupKeyHandler.current = h; }}
        />
      )}
      <div className="flex flex-col items-center gap-5 w-full max-w-sm">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center">
          <svg className="w-7 h-7 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
        </div>
        <div className="text-center">
          <p className="text-base font-semibold text-gray-700">Start building your lesson</p>
          <p className="text-sm text-gray-400 mt-1">
            Type <kbd className="px-1.5 py-0.5 text-xs bg-gray-100 border border-gray-200 rounded font-mono">/</kbd> to browse blocks, or press{" "}
            <kbd className="px-1.5 py-0.5 text-xs bg-gray-100 border border-gray-200 rounded font-mono">↵</kbd> to open the picker
          </p>
        </div>
        <div
          className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 transition-colors ${
            showPopup ? "border-blue-400 bg-blue-50" : "border-dashed border-gray-200 bg-white focus-within:border-gray-300"
          }`}
        >
          <svg className="w-4 h-4 text-gray-300 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <input
            ref={inputRef}
            className="flex-1 text-sm text-gray-600 bg-transparent outline-none placeholder-gray-300"
            placeholder="Type / to add a block…"
            value={value}
            onChange={handleChange}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !showPopup) { setValue("/"); setSlashQuery(""); setShowPopup(true); }
            }}
            onFocus={() => { if (value.startsWith("/")) setShowPopup(true); }}
          />
        </div>
      </div>
    </div>
  );
}

// ─── Main canvas ──────────────────────────────────────────────────────────────
export function GutenbergCanvas() {
  const {
    lesson,
    selectedBlockId,
    addBlockAt,
    removeBlock,
    updateBlock,
    reorderBlocks,
    selectBlock,
    getSelectedBlock,
  } = useLessonStore();

  const [showTopInsert, setShowTopInsert] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const topBtnRef = useRef<HTMLButtonElement>(null);

  // Resizable side panel
  const [panelWidth, setPanelWidth] = useState(288); // 288 = w-72
  const isResizing = useRef(false);
  const startX = useRef(0);
  const startW = useRef(0);

  function onResizeStart(e: React.MouseEvent) {
    e.preventDefault();
    isResizing.current = true;
    startX.current = e.clientX;
    startW.current = panelWidth;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    function onMove(ev: MouseEvent) {
      if (!isResizing.current) return;
      const delta = startX.current - ev.clientX; // drag left = grow panel
      setPanelWidth(Math.min(600, Math.max(220, startW.current + delta)));
    }
    function onUp() {
      isResizing.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    }
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const selectedBlock = getSelectedBlock();

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const ids = lesson.activities.map((b) => b.id);
    const oldIdx = ids.indexOf(String(active.id));
    const newIdx = ids.indexOf(String(over.id));
    if (oldIdx !== -1 && newIdx !== -1) reorderBlocks(arrayMove(ids, oldIdx, newIdx));
  }

  // Close top inserter on outside click
  useEffect(() => {
    if (!showTopInsert) return;
    function handler(e: MouseEvent) {
      if (topRef.current && !topRef.current.contains(e.target as Node)) setShowTopInsert(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showTopInsert]);

  const isEmpty = lesson.activities.length === 0;

  return (
    <div className="flex h-full overflow-hidden">
      {/* ── Scrollable canvas ── */}
      <div
        className="flex-1 overflow-y-auto bg-gray-50"
        onClick={() => selectBlock(null)}
      >
        <div className="max-w-2xl mx-auto px-6 py-8 pb-48">
          {isEmpty ? (
            <EmptyState onInsert={(type) => addBlockAt(type, 0)} />
          ) : (
            <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
              <SortableContext
                items={lesson.activities.map((b) => b.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-4">
                  {/* Top + button */}
                  <div
                    ref={topRef}
                    className="relative flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="flex-shrink-0 w-6" />
                    <button
                      ref={topBtnRef}
                      onClick={() => setShowTopInsert((v) => !v)}
                      className="w-6 h-6 rounded-full bg-gray-200 hover:bg-blue-500 hover:text-white text-gray-400 flex items-center justify-center transition-all"
                      title="Add block at top"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 4v16m8-8H4" />
                      </svg>
                    </button>
                    <span className="text-xs text-gray-400">Add block at top</span>

                    {showTopInsert && (
                      <BlockInserterPopup
                        mode="button"
                        anchorRef={topBtnRef}
                        onInsert={(type) => { addBlockAt(type, 0); setShowTopInsert(false); }}
                        onClose={() => setShowTopInsert(false)}
                      />
                    )}
                  </div>

                  {/* Block rows */}
                  {lesson.activities.map((block, idx) => (
                    <InsertableRow
                      key={block.id}
                      block={block}
                      index={idx}
                      isSelected={selectedBlockId === block.id}
                      onSelect={() => selectBlock(block.id)}
                      onDelete={() => removeBlock(block.id)}
                      onTitleChange={(t) => updateBlock(block.id, { title: t })}
                      onToggleHidden={() => updateBlock(block.id, { hidden: !block.hidden })}
                      onInsertAt={(type) => addBlockAt(type, idx + 1)}
                    />
                  ))}

                  {/* Bottom slash input */}
                  <SlashInputRow
                    onInsert={(type) => addBlockAt(type, lesson.activities.length)}
                  />
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>
      </div>

      {/* ── Right config panel ── */}
      <aside
        className="flex-shrink-0 bg-white border-l border-gray-200 flex flex-row"
        style={{ width: panelWidth }}
      >
        {/* Drag handle */}
        <div
          onMouseDown={onResizeStart}
          className="w-1 flex-shrink-0 cursor-col-resize hover:bg-blue-400 active:bg-blue-500 transition-colors group relative"
          title="Drag to resize"
        >
          <div className="absolute inset-y-0 -left-1 -right-1" /> {/* wider hit area */}
        </div>
        <div className="flex-1 flex flex-col min-w-0">
        {selectedBlock ? (
          <ConfigPanel block={selectedBlock} />
        ) : (
          <div className="flex flex-col items-center justify-center h-full p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
              <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <p className="text-sm font-medium text-gray-500">Select a block</p>
            <p className="text-xs text-gray-400 mt-1">Click any block to configure it</p>
          </div>
        )}
        </div>
      </aside>
    </div>
  );
}
