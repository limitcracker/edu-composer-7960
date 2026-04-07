import type { ContentViewerProps } from "../../lib/types";
import type { VideoConfig } from "./types";

function toEmbedUrl(url: string): string | null {
  if (!url) return null;
  // Already an embed URL
  if (url.includes("youtube.com/embed/")) return url;
  // youtu.be/ID
  const shortMatch = url.match(/youtu\.be\/([A-Za-z0-9_-]{11})/);
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;
  // youtube.com/watch?v=ID
  const watchMatch = url.match(/[?&]v=([A-Za-z0-9_-]{11})/);
  if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}`;
  return null;
}

export function VideoViewer({ config }: ContentViewerProps<VideoConfig>) {
  const embedUrl = toEmbedUrl(config.url ?? "");

  return (
    <div className="space-y-3">
      {embedUrl ? (
        <div className="relative w-full" style={{ paddingBottom: "56.25%" }}>
          <iframe
            className="absolute inset-0 w-full h-full rounded-xl border border-gray-200"
            src={embedUrl}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            title={config.caption || "Video"}
          />
        </div>
      ) : (
        <div className="flex items-center justify-center w-full h-40 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50">
          <p className="text-sm text-gray-400">
            {config.url ? "Invalid YouTube URL" : "No video URL set"}
          </p>
        </div>
      )}
      {config.caption && (
        <p className="text-sm text-gray-500 text-center">{config.caption}</p>
      )}
    </div>
  );
}
