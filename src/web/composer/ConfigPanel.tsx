import type { LessonBlock, ActivityBlock } from "../lib/types";
import { registry } from "../activities/registry";
import { contentRegistry } from "../content/registry";
import { useLessonStore } from "../useLesson";
import { GenerateButton } from "./GenerateButton";

interface Props {
  block: LessonBlock;
}

export function ConfigPanel({ block }: Props) {
  const updateConfig = useLessonStore((s) => s.updateConfig);
  const updateBlock = useLessonStore((s) => s.updateBlock);

  // ── Content block ──────────────────────────────────────────────────────────
  if (block.kind === "content") {
    const plugin = contentRegistry.get(block.type);
    if (!plugin) {
      return (
        <div className="p-6 text-sm text-gray-400">
          Unknown content type: <code>{block.type}</code>
        </div>
      );
    }

    return (
      <div className="flex flex-col h-full">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Content Block</h2>
          <div className="flex items-center justify-between mt-0.5">
            <p className="text-sm font-semibold text-gray-800">{plugin.label}</p>
            <GenerateButton
              blockType={block.type}
              existingConfig={block.config}
              onGenerated={(cfg) => updateConfig(block.id, cfg)}
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <plugin.Editor
            config={block.config}
            onChange={(next) => updateConfig(block.id, next)}
          />
        </div>
      </div>
    );
  }

  // ── Activity block ─────────────────────────────────────────────────────────
  const plugin = registry.get(block.type);
  const activityBlock = block as ActivityBlock;

  if (!plugin) {
    return (
      <div className="p-6 text-sm text-gray-400">
        Unknown activity type: <code>{block.type}</code>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-100">
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Configure Block</h2>
        <div className="flex items-center justify-between mt-0.5">
          <p className="text-sm font-semibold text-gray-800">{plugin.label}</p>
          <GenerateButton
            blockType={block.type}
            existingConfig={block.config}
            onGenerated={(cfg) => updateConfig(block.id, cfg)}
          />
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        <plugin.Editor
          config={block.config}
          onChange={(next) => updateConfig(block.id, next)}
        />
      </div>

      {/* Block settings — activity only */}
      <div className="border-t border-gray-100 px-5 py-4 space-y-3">
        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Block Settings</h3>

        <div className="flex items-center gap-3">
          <label className="text-sm text-gray-600 w-16">Points</label>
          <input
            type="number"
            min={0}
            max={100}
            className="w-20 px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={activityBlock.points}
            onChange={(e) => updateBlock(block.id, { points: Math.max(0, parseInt(e.target.value) || 0) })}
          />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-600">Required</p>
            <p className="text-xs text-gray-400">Must be answered to proceed</p>
          </div>
          <button
            onClick={() => updateBlock(block.id, { required: !activityBlock.required })}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
              activityBlock.required ? "bg-blue-500" : "bg-gray-300"
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
                activityBlock.required ? "translate-x-4.5" : "translate-x-0.5"
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
