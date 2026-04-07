import { useState } from "react";
import type { ContentViewerProps } from "../../lib/types";
import type { AccordionConfig } from "./types";
import { MarkdownRenderer } from "../../lib/markdown";

export function AccordionViewer({ config }: ContentViewerProps<AccordionConfig>) {
  const [open, setOpen] = useState<Set<number>>(new Set());

  function toggle(i: number) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) {
        next.delete(i);
      } else {
        if (!config.allowMultiple) next.clear();
        next.add(i);
      }
      return next;
    });
  }

  return (
    <div className="space-y-3">
      {config.heading && (
        <h2 className="text-xl font-black text-gray-900">{config.heading}</h2>
      )}

      <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
        {config.items.map((item, i) => {
          const isOpen = open.has(i);
          return (
            <div key={i}>
              <button
                onClick={() => toggle(i)}
                className={`w-full flex items-center justify-between gap-3 px-5 py-4 text-left transition-colors ${
                  isOpen ? "bg-purple-50" : "bg-white hover:bg-gray-50"
                }`}
              >
                <span className={`text-sm font-semibold ${isOpen ? "text-purple-800" : "text-gray-800"}`}>
                  {item.title || <span className="text-gray-400 italic">Untitled panel</span>}
                </span>
                <svg
                  className={`w-4 h-4 flex-shrink-0 transition-transform duration-200 ${
                    isOpen ? "rotate-180 text-purple-500" : "text-gray-400"
                  }`}
                  fill="none" stroke="currentColor" viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {/* Animated body */}
              <div className={`overflow-hidden transition-all duration-200 ${isOpen ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"}`}>
                <div className="px-5 pb-5 pt-2 bg-white border-t border-gray-100">
                  {item.body?.trim() ? (
                    <MarkdownRenderer className="text-sm">{item.body}</MarkdownRenderer>
                  ) : (
                    <p className="text-sm text-gray-400 italic">No content.</p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
