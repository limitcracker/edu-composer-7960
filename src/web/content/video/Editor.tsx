import type { EditorProps } from "../../lib/types";
import type { VideoConfig } from "./types";

export function VideoEditor({ config, onChange }: EditorProps<VideoConfig>) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
          YouTube URL
        </label>
        <input
          type="url"
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          placeholder="https://youtube.com/watch?v=..."
          value={config.url}
          onChange={(e) => onChange({ ...config, url: e.target.value })}
        />
        <p className="text-xs text-gray-400 mt-1">Paste a YouTube watch or youtu.be link.</p>
      </div>
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
          Caption <span className="font-normal text-gray-400">(optional)</span>
        </label>
        <input
          type="text"
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          placeholder="Caption shown below the video"
          value={config.caption}
          onChange={(e) => onChange({ ...config, caption: e.target.value })}
        />
      </div>
    </div>
  );
}
