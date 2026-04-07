import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { LessonBlock } from "../lib/types";
import { registry } from "../activities/registry";
import { contentRegistry } from "../content/registry";

const CATEGORY_BADGE: Record<string, { bg: string; text: string }> = {
  Quiz:    { bg: "bg-blue-100",   text: "text-blue-700" },
  Code:    { bg: "bg-amber-100",  text: "text-amber-700" },
  Game:    { bg: "bg-green-100",  text: "text-green-700" },
  Media:   { bg: "bg-purple-100", text: "text-purple-700" },
  Content: { bg: "bg-rose-100",   text: "text-rose-700" },
};

interface Props {
  block: LessonBlock;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onTitleChange: (t: string) => void;
  onToggleHidden: () => void;
}

export function ActivityBlockCard({ block, isSelected, onSelect, onDelete, onTitleChange, onToggleHidden }: Props) {
  const plugin = block.kind === "activity"
    ? registry.get(block.type)
    : contentRegistry.get(block.type);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
    data: { source: "canvas", blockId: block.id },
  });

  const style = { transform: CSS.Transform.toString(transform), transition };
  const badge = plugin ? (CATEGORY_BADGE[plugin.category] ?? { bg: "bg-gray-100", text: "text-gray-600" }) : { bg: "bg-gray-100", text: "text-gray-600" };

  const isContent = block.kind === "content";
  const isHidden = block.hidden ?? false;

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onSelect}
      className={`group relative flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 bg-white transition-all cursor-pointer ${
        isDragging ? "opacity-30 shadow-2xl scale-95 z-50" : ""
      } ${isHidden ? "opacity-50" : ""} ${
        isSelected
          ? "border-blue-500 shadow-md shadow-blue-100"
          : "border-gray-200 hover:border-gray-300 hover:shadow-sm"
      }`}
    >
      {/* Drag handle */}
      <div
        {...listeners}
        {...attributes}
        className="flex-shrink-0 cursor-grab active:cursor-grabbing text-gray-300 hover:text-gray-400 transition-colors p-0.5"
        onClick={(e) => e.stopPropagation()}
      >
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
          <circle cx="9" cy="7" r="1.5" />
          <circle cx="15" cy="7" r="1.5" />
          <circle cx="9" cy="12" r="1.5" />
          <circle cx="15" cy="12" r="1.5" />
          <circle cx="9" cy="17" r="1.5" />
          <circle cx="15" cy="17" r="1.5" />
        </svg>
      </div>

      {/* Badge */}
      <span className={`flex-shrink-0 text-xs font-bold px-2 py-0.5 rounded-md ${badge.bg} ${badge.text}`}>
        {plugin?.category ?? "?"}
      </span>

      {/* Title */}
      <input
        className="flex-1 min-w-0 text-sm font-medium text-gray-800 bg-transparent border-none outline-none focus:ring-0 truncate"
        value={block.title ?? plugin?.label ?? block.type}
        onChange={(e) => onTitleChange(e.target.value)}
        onClick={(e) => e.stopPropagation()}
        placeholder="Untitled"
      />

      {/* Points badge — activity only */}
      {!isContent && (
        <span className="flex-shrink-0 text-xs text-gray-400 font-medium">
          {(block as import("../lib/types").ActivityBlock).points}pt
        </span>
      )}

      {/* Hidden label */}
      {isHidden && (
        <span className="flex-shrink-0 text-[10px] font-bold text-gray-400 uppercase tracking-wide">
          Hidden
        </span>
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
      >
        {isHidden ? <EyeOffIcon /> : <EyeIcon />}
      </button>

      {/* Delete */}
      <button
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
        className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-md hover:bg-red-50 text-gray-400 hover:text-red-500"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    </div>
  );
}

function EyeIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
    </svg>
  );
}
