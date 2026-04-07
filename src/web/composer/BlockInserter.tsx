import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { allPlugins } from "../activities/registry";
import { allContentPlugins } from "../content/registry";
import type { ActivityPlugin, ContentPlugin } from "../lib/types";

type AnyPlugin = ActivityPlugin | ContentPlugin;

const CATEGORY_COLORS: Record<string, { bg: string; text: string; icon: string }> = {
  Quiz:    { bg: "bg-blue-100",   text: "text-blue-700",   icon: "❓" },
  Code:    { bg: "bg-amber-100",  text: "text-amber-700",  icon: "💻" },
  Game:    { bg: "bg-green-100",  text: "text-green-700",  icon: "🎮" },
  Media:   { bg: "bg-purple-100", text: "text-purple-700", icon: "🖼️" },
  Content: { bg: "bg-rose-100",   text: "text-rose-700",   icon: "📄" },
};
function catStyle(cat: string) {
  return CATEGORY_COLORS[cat] ?? { bg: "bg-gray-100", text: "text-gray-600", icon: "📦" };
}

interface Props {
  onInsert: (pluginType: string) => void;
  mode: "button" | "slash";
  slashQuery?: string;
  onClose?: () => void;
  /** Anchor element — popup positions itself relative to this */
  anchorRef?: React.RefObject<HTMLElement | null>;
  /** Slash mode: register a key handler by key name (called with the key string) */
  onExternalKey?: (handler: (key: string) => void) => void;
}

export function BlockInserterPopup({
  onInsert,
  mode,
  slashQuery = "",
  onClose,
  anchorRef,
  onExternalKey,
}: Props) {
  const [query, setQuery] = useState(slashQuery);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const activeItemRef = useRef<HTMLButtonElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  const allCombined: AnyPlugin[] = [...allContentPlugins, ...allPlugins];
  const filtered = allCombined.filter(
    (p) =>
      p.label.toLowerCase().includes(query.toLowerCase()) ||
      p.category.toLowerCase().includes(query.toLowerCase())
  );
  const grouped: Record<string, AnyPlugin[]> = {};
  for (const p of filtered) {
    if (!grouped[p.category]) grouped[p.category] = [];
    grouped[p.category].push(p);
  }
  const flat = filtered;

  useEffect(() => { setActiveIdx(0); }, [query]);
  useEffect(() => { setQuery(slashQuery); }, [slashQuery]);

  // Scroll active item into view whenever it changes
  useEffect(() => {
    if (!activeItemRef.current || !listRef.current) return;
    const list = listRef.current;
    const item = activeItemRef.current;
    const listTop = list.scrollTop;
    const listBottom = listTop + list.clientHeight;
    const itemTop = item.offsetTop;
    const itemBottom = itemTop + item.offsetHeight;
    if (itemTop < listTop) {
      list.scrollTop = itemTop - 4;
    } else if (itemBottom > listBottom) {
      list.scrollTop = itemBottom - list.clientHeight + 4;
    }
  }, [activeIdx]);

  // Request window focus so the iframe receives keyboard events in the platform
  useEffect(() => { window.focus(); }, []);

  // Button mode: auto-focus search input using native autoFocus attr (most reliable)
  // Slash mode: don't steal focus — slash input stays focused, keys are forwarded

  // Calculate fixed position from anchor
  useEffect(() => {
    if (!anchorRef?.current) { setPos(null); return; }
    const rect = anchorRef.current.getBoundingClientRect();
    const popupH = 360;
    const popupW = 280;
    // Prefer above, fallback below
    const spaceAbove = rect.top;
    const spaceBelow = window.innerHeight - rect.bottom;
    let top: number;
    if (spaceAbove >= popupH + 8 || spaceAbove > spaceBelow) {
      top = Math.max(8, rect.top - popupH - 8);
    } else {
      top = rect.bottom + 8;
    }
    const left = Math.min(
      Math.max(8, rect.left),
      window.innerWidth - popupW - 8
    );
    setPos({ top, left });
  }, [anchorRef]);

  const handleKey = useCallback(
    (key: string) => {
      if (key === "ArrowDown") {
        setActiveIdx((i) => Math.min(i + 1, flat.length - 1));
      } else if (key === "ArrowUp") {
        setActiveIdx((i) => Math.max(i - 1, 0));
      } else if (key === "Enter") {
        setActiveIdx((i) => {
          if (flat[i]) { onInsert(flat[i].type); onClose?.(); }
          return i;
        });
      } else if (key === "Escape") {
        onClose?.();
      }
    },
    [flat, onInsert, onClose]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (["ArrowDown","ArrowUp","Enter","Escape"].includes(e.key)) {
        e.preventDefault();
        handleKey(e.key);
      }
    },
    [handleKey]
  );

  // Register key handler for slash mode
  useEffect(() => {
    onExternalKey?.(handleKey);
  }, [handleKey, onExternalKey]);

  const popup = (
    <div
      className="bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col"
      style={
        pos
          ? { position: "fixed", top: pos.top, left: pos.left, width: 280, maxHeight: 360, zIndex: 9999 }
          : { width: 280, maxHeight: 360 }
      }
      onKeyDown={mode === "button" ? handleKeyDown : undefined}
    >
      {/* Search — only shown in button mode */}
      {mode === "button" && (
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-gray-100">
          <svg className="w-4 h-4 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
          </svg>
          <input
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            ref={inputRef}
            className="flex-1 text-sm outline-none placeholder-gray-400 bg-transparent"
            placeholder="Search blocks…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          {query && (
            <button onClick={() => setQuery("")} className="text-gray-300 hover:text-gray-500">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      )}

      {/* In slash mode show query as header */}
      {mode === "slash" && query && (
        <div className="px-3 py-2 border-b border-gray-100 text-xs text-gray-400">
          /{query}
        </div>
      )}

      {/* List */}
      <div ref={listRef} className="overflow-y-auto flex-1 py-1.5">
        {flat.length === 0 ? (
          <div className="px-4 py-6 text-center text-sm text-gray-400">No blocks found</div>
        ) : (
          Object.entries(grouped).map(([category, plugins]) => {
            const cs = catStyle(category);
            return (
              <div key={category}>
                <div className="px-3 pt-2 pb-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{category}</span>
                </div>
                {plugins.map((p) => {
                  const globalIdx = flat.indexOf(p);
                  const isActive = globalIdx === activeIdx;
                  return (
                    <button
                      key={p.type}
                      ref={isActive ? activeItemRef : undefined}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors ${
                        isActive ? "bg-blue-50" : "hover:bg-gray-50"
                      }`}
                      onMouseEnter={() => setActiveIdx(globalIdx)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        onInsert(p.type);
                        onClose?.();
                      }}
                    >
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm flex-shrink-0 ${cs.bg}`}>
                        {cs.icon}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-800 leading-none">{p.label}</p>
                        <p className={`text-xs mt-0.5 ${cs.text}`}>{p.category}</p>
                      </div>
                      {isActive && (
                        <svg className="ml-auto w-3.5 h-3.5 text-blue-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })
        )}
      </div>

      <div className="px-3 py-2 border-t border-gray-100 flex items-center gap-3 text-[10px] text-gray-400">
        <span>↑↓ navigate</span>
        <span>↵ insert</span>
        <button
          onMouseDown={(e) => { e.preventDefault(); onClose?.(); }}
          className="ml-auto text-gray-300 hover:text-gray-500 transition-colors"
          title="Close (Esc)"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );

  // Render via portal into document.body so it's never clipped by overflow:hidden parents
  if (pos) return createPortal(popup, document.body);
  return popup;
}
