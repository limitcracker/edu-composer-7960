import type { EditorProps } from "../../lib/types";
import type { VideoGalleryConfig, GalleryVideo } from "./types";

function toVideoId(url: string): string | null {
  if (!url) return null;
  if (url.includes("youtube.com/embed/")) {
    const m = url.match(/embed\/([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }
  const short = url.match(/youtu\.be\/([A-Za-z0-9_-]{11})/);
  if (short) return short[1];
  const watch = url.match(/[?&]v=([A-Za-z0-9_-]{11})/);
  return watch ? watch[1] : null;
}

export function VideoGalleryEditor({ config, onChange }: EditorProps<VideoGalleryConfig>) {
  const { heading, videos, columns } = config;

  function updateVideo(i: number, patch: Partial<GalleryVideo>) {
    const next = videos.map((v, idx) => idx === i ? { ...v, ...patch } : v);
    onChange({ ...config, videos: next });
  }

  function addVideo() {
    onChange({ ...config, videos: [...videos, { url: "", title: "" }] });
  }

  function removeVideo(i: number) {
    onChange({ ...config, videos: videos.filter((_, idx) => idx !== i) });
  }

  function moveVideo(i: number, dir: -1 | 1) {
    const next = [...videos];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange({ ...config, videos: next });
  }

  return (
    <div className="space-y-4">
      {/* Heading */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Heading</label>
        <input
          type="text"
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
          placeholder="Optional heading…"
          value={heading}
          onChange={(e) => onChange({ ...config, heading: e.target.value })}
        />
      </div>

      {/* Columns */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Columns</label>
        <div className="flex gap-2">
          {([2, 3, 4] as const).map((n) => (
            <button
              key={n}
              onClick={() => onChange({ ...config, columns: n })}
              className={`flex-1 py-1.5 text-sm font-semibold rounded-lg border-2 transition-all ${
                columns === n
                  ? "border-blue-500 bg-blue-50 text-blue-700"
                  : "border-gray-200 text-gray-500 hover:border-gray-300"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {/* Videos */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Videos</label>
        <div className="space-y-2">
          {videos.map((v, i) => {
            const id = toVideoId(v.url);
            const thumb = id ? `https://img.youtube.com/vi/${id}/default.jpg` : null;
            return (
              <div key={i} className="flex gap-2 items-start p-2 rounded-xl border border-gray-200 bg-gray-50">
                {/* Thumbnail preview */}
                <div className="w-14 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-gray-200">
                  {thumb ? (
                    <img src={thumb} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" />
                      </svg>
                    </div>
                  )}
                </div>

                {/* Inputs */}
                <div className="flex-1 min-w-0 space-y-1">
                  <input
                    type="url"
                    className="w-full px-2 py-1 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-400 bg-white"
                    placeholder="YouTube URL…"
                    value={v.url}
                    onChange={(e) => updateVideo(i, { url: e.target.value })}
                  />
                  <input
                    type="text"
                    className="w-full px-2 py-1 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-400 bg-white"
                    placeholder="Title (optional)"
                    value={v.title}
                    onChange={(e) => updateVideo(i, { title: e.target.value })}
                  />
                </div>

                {/* Controls */}
                <div className="flex flex-col gap-0.5 flex-shrink-0">
                  <button
                    onClick={() => moveVideo(i, -1)}
                    disabled={i === 0}
                    className="p-1 rounded text-gray-400 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed"
                    title="Move up"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" />
                    </svg>
                  </button>
                  <button
                    onClick={() => moveVideo(i, 1)}
                    disabled={i === videos.length - 1}
                    className="p-1 rounded text-gray-400 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed"
                    title="Move down"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  <button
                    onClick={() => removeVideo(i)}
                    className="p-1 rounded text-gray-400 hover:text-red-500"
                    title="Remove"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={addVideo}
          className="mt-2 w-full py-2 text-sm font-medium text-blue-600 border-2 border-dashed border-blue-200 rounded-xl hover:border-blue-400 hover:bg-blue-50 transition-colors"
        >
          + Add video
        </button>
      </div>
    </div>
  );
}
