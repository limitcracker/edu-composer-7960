import { useEffect, useRef, useState } from "react";
import type { ContentViewerProps } from "../../lib/types";
import type { DiagramConfig } from "./types";

// Lazy-loaded mermaid instance
type MermaidModule = typeof import("mermaid").default;
let mermaidInstance: MermaidModule | null = null;
let mermaidLoading: Promise<MermaidModule> | null = null;

async function getMermaid(): Promise<MermaidModule> {
  if (mermaidInstance) return mermaidInstance;
  if (!mermaidLoading) {
    mermaidLoading = import("mermaid").then((m) => {
      const mod = m.default;
      mod.initialize({ startOnLoad: false, theme: "default", securityLevel: "loose", fontFamily: "inherit" });
      mermaidInstance = mod;
      return mod;
    });
  }
  return mermaidLoading;
}

let idCounter = 0;

export function DiagramViewer({ config }: ContentViewerProps<DiagramConfig>) {
  const { code, caption } = config;
  const containerRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(`mermaid-${++idCounter}`);
  const [error, setError] = useState<string | null>(null);
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    if (!code.trim()) { setSvg(null); setError(null); return; }
    setError(null);
    let cancelled = false;

    getMermaid().then((m) => {
      if (cancelled) return;
      return m.render(idRef.current, code.trim());
    }).then((result) => {
      if (cancelled || !result) return;
      setSvg(result.svg);
      idCounter++;
      idRef.current = `mermaid-${idCounter}`;
    }).catch((err: unknown) => {
      if (cancelled) return;
      setError(err instanceof Error ? err.message : String(err));
      setSvg(null);
    });

    return () => { cancelled = true; };
  }, [code]);

  if (!code.trim()) {
    return (
      <div className="flex items-center justify-center h-24 rounded-xl bg-gray-50 border-2 border-dashed border-gray-200">
        <p className="text-sm text-gray-400">No diagram code yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {error ? (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3">
          <p className="text-xs font-semibold text-red-600 mb-1">Syntax error</p>
          <pre className="text-xs text-red-500 whitespace-pre-wrap font-mono">{error}</pre>
        </div>
      ) : svg ? (
        <div
          ref={containerRef}
          className="flex justify-center overflow-x-auto rounded-xl bg-white border border-gray-100 p-4"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="flex items-center justify-center h-24 rounded-xl bg-gray-50">
          <div className="w-5 h-5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
      {caption && (
        <p className="text-xs text-center text-gray-400 italic">{caption}</p>
      )}
    </div>
  );
}
