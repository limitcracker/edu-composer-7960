import { useState } from "react";
import { createPortal } from "react-dom";
import type { ContentViewerProps } from "../../lib/types";
import type { VideoGalleryConfig, GalleryVideo } from "./types";

function toEmbedUrl(url: string): string | null {
  if (!url) return null;
  if (url.includes("youtube.com/embed/")) return url;
  const short = url.match(/youtu\.be\/([A-Za-z0-9_-]{11})/);
  if (short) return `https://www.youtube.com/embed/${short[1]}`;
  const watch = url.match(/[?&]v=([A-Za-z0-9_-]{11})/);
  if (watch) return `https://www.youtube.com/embed/${watch[1]}`;
  return null;
}

function toVideoId(url: string): string | null {
  const embed = toEmbedUrl(url);
  if (!embed) return null;
  const m = embed.match(/embed\/([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

function Thumbnail({ video, onClick }: { video: GalleryVideo; onClick: () => void }) {
  const id = toVideoId(video.url);
  const thumb = id ? `https://img.youtube.com/vi/${id}/mqdefault.jpg` : null;

  return (
    <button
      onClick={onClick}
      className="group relative w-full rounded-xl overflow-hidden border border-gray-200 hover:border-blue-300 hover:shadow-lg transition-all bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-400"
      style={{ paddingBottom: "56.25%" }}
    >
      {thumb ? (
        <img
          src={thumb}
          alt={video.title || "Video"}
          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-200">
          <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" />
          </svg>
        </div>
      )}
      {/* Play overlay */}
      <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/20 transition-colors">
        <div className="w-12 h-12 rounded-full bg-white/90 group-hover:bg-white flex items-center justify-center shadow-lg transition-all group-hover:scale-110">
          <svg className="w-5 h-5 text-red-600 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
        </div>
      </div>
      {/* Title bar */}
      {video.title && (
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent px-3 py-2">
          <p className="text-white text-xs font-medium truncate">{video.title}</p>
        </div>
      )}
    </button>
  );
}

function Lightbox({ video, onClose }: { video: GalleryVideo; onClose: () => void }) {
  const embedUrl = toEmbedUrl(video.url);

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close */}
        <button
          onClick={onClose}
          className="absolute -top-10 right-0 text-white/70 hover:text-white transition-colors flex items-center gap-1.5 text-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
          </svg>
          Close
        </button>
        {video.title && (
          <p className="text-white font-semibold mb-2 truncate">{video.title}</p>
        )}
        <div className="relative w-full rounded-xl overflow-hidden" style={{ paddingBottom: "56.25%" }}>
          {embedUrl ? (
            <iframe
              className="absolute inset-0 w-full h-full"
              src={`${embedUrl}?autoplay=1`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              title={video.title || "Video"}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
              <p className="text-white/60 text-sm">Invalid YouTube URL</p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

const COLS: Record<number, string> = {
  2: "grid-cols-2",
  3: "grid-cols-2 sm:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-4",
};

export function VideoGalleryViewer({ config }: ContentViewerProps<VideoGalleryConfig>) {
  const [active, setActive] = useState<GalleryVideo | null>(null);
  const { heading, videos, columns } = config;
  const validVideos = videos.filter((v) => v.url.trim());

  if (validVideos.length === 0) {
    return (
      <div className="flex items-center justify-center h-24 rounded-xl bg-gray-50 border-2 border-dashed border-gray-200">
        <p className="text-sm text-gray-400">No videos added yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {heading && <h3 className="text-base font-bold text-gray-800">{heading}</h3>}
      <div className={`grid gap-3 ${COLS[columns] ?? "grid-cols-2"}`}>
        {validVideos.map((v, i) => (
          <Thumbnail key={i} video={v} onClick={() => setActive(v)} />
        ))}
      </div>
      {active && <Lightbox video={active} onClose={() => setActive(null)} />}
    </div>
  );
}
