import { useState, useRef, useEffect } from "react";
import { loadAISettings } from "../lib/aiSettings";

interface Props {
  blockType: string;
  existingConfig?: unknown;
  onGenerated: (config: unknown) => void;
}

export function GenerateButton({ blockType, existingConfig, onGenerated }: Props) {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState("");
  const [constraints, setConstraints] = useState("");
  const [language, setLanguage] = useState<"English" | "Greek">("English");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  async function generate() {
    if (!topic.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const aiSettings = loadAISettings();
      const byok = aiSettings.mode === "byok" && aiSettings.apiKey
        ? {
            provider: aiSettings.provider,
            baseURL: aiSettings.baseURL,
            apiKey: aiSettings.apiKey,
            model: aiSettings.model,
          }
        : undefined;

      const res = await fetch("/api/generate-activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: blockType,
          topic: topic.trim(),
          constraints: constraints.trim() || undefined,
          language,
          existingConfig,
          byok,
        }),
      });
      const data = await res.json() as { config?: unknown; error?: string };
      if (!res.ok || data.error) {
        setError(data.error ?? "Generation failed");
      } else {
        onGenerated(data.config);
        setOpen(false);
        setTopic("");
        setConstraints("");
      }
    } catch (err: any) {
      setError(err.message ?? "Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative" ref={panelRef}>
      {/* Trigger button */}
      <button
        onClick={() => setOpen((v) => !v)}
        title="Generate with AI"
        className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg transition-colors"
      >
        <span className="text-sm leading-none">✦</span>
        Generate
      </button>

      {/* Popover */}
      {open && (
        <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-xl shadow-lg border border-gray-100 p-4 z-50 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-gray-700 uppercase tracking-widest">AI Generate</p>
            <button
              onClick={() => setOpen(false)}
              className="text-gray-400 hover:text-gray-600 text-lg leading-none"
            >
              ×
            </button>
          </div>

          {/* Topic */}
          <div className="space-y-1">
            <label className="text-xs text-gray-500 font-medium">Topic *</label>
            <input
              type="text"
              placeholder="e.g. Python variables"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && generate()}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-400"
              autoFocus
            />
          </div>

          {/* Constraints */}
          <div className="space-y-1">
            <label className="text-xs text-gray-500 font-medium">Constraints <span className="text-gray-400">(optional)</span></label>
            <input
              type="text"
              placeholder="e.g. for 8th grade, beginner level"
              value={constraints}
              onChange={(e) => setConstraints(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
          </div>

          {/* Language */}
          <div className="space-y-1">
            <label className="text-xs text-gray-500 font-medium">Language</label>
            <div className="flex gap-2">
              {(["English", "Greek"] as const).map((lang) => (
                <button
                  key={lang}
                  onClick={() => setLanguage(lang)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    language === lang
                      ? "bg-purple-600 text-white border-purple-600"
                      : "bg-white text-gray-600 border-gray-200 hover:border-purple-300"
                  }`}
                >
                  {lang === "English" ? "🇬🇧 English" : "🇬🇷 Greek"}
                </button>
              ))}
            </div>
          </div>

          {/* Error */}
          {error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          {/* Generate button */}
          <button
            onClick={generate}
            disabled={!topic.trim() || loading}
            className="w-full py-2 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <span className="inline-block w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Generating…
              </>
            ) : (
              <>✦ Generate</>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
