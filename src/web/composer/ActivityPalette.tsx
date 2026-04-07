import { useDraggable } from "@dnd-kit/core";
import type { ActivityPlugin, ContentPlugin } from "../lib/types";
import { getPluginsByCategory } from "../activities/registry";
import { allContentPlugins } from "../content/registry";
import { useLessonStore } from "../useLesson";

type AnyPlugin = ActivityPlugin | ContentPlugin;

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string; dot: string }> = {
  Quiz:    { bg: "bg-blue-50",   text: "text-blue-700",   border: "border-blue-200",   dot: "bg-blue-400" },
  Code:    { bg: "bg-amber-50",  text: "text-amber-700",  border: "border-amber-200",  dot: "bg-amber-400" },
  Game:    { bg: "bg-green-50",  text: "text-green-700",  border: "border-green-200",  dot: "bg-green-400" },
  Media:   { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200", dot: "bg-purple-400" },
  Content: { bg: "bg-rose-50",   text: "text-rose-700",   border: "border-rose-200",   dot: "bg-rose-400" },
};

function defaultColor() {
  return { bg: "bg-gray-50", text: "text-gray-700", border: "border-gray-200", dot: "bg-gray-400" };
}

function PaletteItem({ plugin }: { plugin: AnyPlugin }) {
  const addBlock = useLessonStore((s) => s.addBlock);

  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette:${plugin.type}`,
    data: { source: "palette", pluginType: plugin.type },
  });

  const color = CATEGORY_COLORS[plugin.category] ?? defaultColor();

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => addBlock(plugin.type)}
      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border cursor-grab active:cursor-grabbing select-none transition-all ${color.bg} ${color.border} ${
        isDragging ? "opacity-30 scale-95" : "hover:shadow-sm hover:brightness-95"
      }`}
      title={`Click or drag to add ${plugin.label}`}
    >
      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${color.dot}`} />
      <span className="text-sm font-medium text-gray-700 flex-1">{plugin.label}</span>
      <svg className="w-3.5 h-3.5 text-gray-300 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
        <circle cx="7" cy="6" r="1.5" />
        <circle cx="13" cy="6" r="1.5" />
        <circle cx="7" cy="10" r="1.5" />
        <circle cx="13" cy="10" r="1.5" />
        <circle cx="7" cy="14" r="1.5" />
        <circle cx="13" cy="14" r="1.5" />
      </svg>
    </div>
  );
}

function CategorySection({ category, plugins }: { category: string; plugins: AnyPlugin[] }) {
  const color = CATEGORY_COLORS[category] ?? defaultColor();
  return (
    <div>
      <div className="flex items-center gap-2 mb-2 px-1">
        <span className={`inline-block w-2 h-2 rounded-full ${color.dot}`} />
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{category}</span>
      </div>
      <div className="space-y-1.5">
        {plugins.map((p) => (
          <PaletteItem key={p.type} plugin={p} />
        ))}
      </div>
    </div>
  );
}

export function ActivityPalette() {
  const activityGroups = getPluginsByCategory();
  const contentByCategory: Record<string, AnyPlugin[]> = {};
  for (const p of allContentPlugins) {
    if (!contentByCategory[p.category]) contentByCategory[p.category] = [];
    contentByCategory[p.category].push(p);
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-gray-100">
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Blocks</h2>
        <p className="text-xs text-gray-400 mt-1">Click or drag to add</p>
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {/* Content blocks first */}
        {Object.entries(contentByCategory).map(([category, plugins]) => (
          <CategorySection key={category} category={category} plugins={plugins} />
        ))}

        {/* Divider */}
        <div className="flex items-center gap-2 px-1">
          <div className="flex-1 h-px bg-gray-200" />
          <span className="text-xs text-gray-400 font-medium">Activities</span>
          <div className="flex-1 h-px bg-gray-200" />
        </div>

        {/* Activity blocks */}
        {Object.entries(activityGroups).map(([category, plugins]) => (
          <CategorySection key={category} category={category} plugins={plugins as AnyPlugin[]} />
        ))}
      </div>
    </div>
  );
}
