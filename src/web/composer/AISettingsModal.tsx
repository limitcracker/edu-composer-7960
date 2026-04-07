import { useState } from "react";
import { loadAISettings, saveAISettings, PRESETS, type AISettings, type Preset } from "../lib/aiSettings";
import { Modal } from "../components/Modal";

interface Props { onClose: () => void; }

export function AISettingsModal({ onClose }: Props) {
  const [settings, setSettings] = useState<AISettings>(loadAISettings);
  const [saved, setSaved] = useState(false);
  const [showKey, setShowKey] = useState(false);

  const activePreset: Preset =
    PRESETS.find((p) => {
      if (p.provider !== settings.provider) return false;
      if (p.provider === "openai-compat" && p.baseURL && p.baseURL !== settings.baseURL) return false;
      return true;
    }) ?? PRESETS.find((p) => p.id === "custom")!;

  function applyPreset(preset: Preset) {
    setSettings((s) => ({
      ...s,
      mode: "byok",
      provider: preset.provider,
      baseURL: preset.baseURL,
      model: s.model && preset.models.includes(s.model) ? s.model : preset.defaultModel,
    }));
    setSaved(false);
  }

  function set<K extends keyof AISettings>(key: K, val: AISettings[K]) {
    setSettings((s) => ({ ...s, [key]: val }));
    setSaved(false);
  }

  function handleSave() {
    saveAISettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function handleReset() {
    const fresh: AISettings = { mode: "default", provider: "openai-compat", baseURL: "", apiKey: "", model: "gpt-4o-mini" };
    setSettings(fresh);
    saveAISettings(fresh);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const showBaseURL = settings.provider === "openai-compat";

  return (
    <Modal onClose={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">

        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <span className="text-purple-600">✦</span> AI Settings
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">Configure your AI provider for content generation.</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

          {/* Mode */}
          <div className="flex gap-2">
            <ModeButton active={settings.mode === "default"} onClick={() => set("mode", "default")}
              label="Runable Default" description="Built-in AI gateway" />
            <ModeButton active={settings.mode === "byok"} onClick={() => set("mode", "byok")}
              label="Bring Your Own Key" description="Your API key & model" />
          </div>

          {settings.mode === "byok" && (
            <>
              {/* Provider grid */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Provider</label>
                <div className="grid grid-cols-4 gap-2">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => applyPreset(p)}
                      className={`px-2 py-2.5 text-xs font-semibold rounded-xl border-2 transition-all flex flex-col items-center gap-1.5 ${
                        activePreset.id === p.id
                          ? "border-purple-500 bg-purple-50 text-purple-700"
                          : "border-gray-200 text-gray-600 hover:border-purple-200 hover:bg-purple-50/50"
                      }`}
                    >
                      <ProviderIcon id={p.id} active={activePreset.id === p.id} />
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Base URL — only for openai-compat */}
              {showBaseURL && (
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Base URL</label>
                  <input
                    type="url"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono"
                    placeholder="https://api.openai.com/v1"
                    value={settings.baseURL}
                    onChange={(e) => set("baseURL", e.target.value)}
                  />
                  <p className="text-xs text-gray-400 mt-1">OpenAI-compatible endpoint.</p>
                </div>
              )}

              {/* API Key */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">API Key</label>
                <div className="relative">
                  <input
                    type={showKey ? "text" : "password"}
                    className="w-full px-3 py-2 pr-10 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono"
                    placeholder={activePreset.keyPlaceholder}
                    value={settings.apiKey}
                    onChange={(e) => set("apiKey", e.target.value)}
                    autoComplete="off"
                  />
                  <button type="button" onClick={() => setShowKey((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <EyeIcon open={showKey} />
                  </button>
                </div>
                <p className="text-xs text-gray-400 mt-1">
                  Get yours at <span className="font-medium text-gray-500">{activePreset.keyHint}</span>
                  {" · "}Stored in your browser only.
                </p>
              </div>

              {/* Model */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Model</label>
                {activePreset.models.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {activePreset.models.map((m) => (
                      <button
                        key={m}
                        onClick={() => set("model", m)}
                        className={`px-2.5 py-1 text-xs font-mono rounded-lg border transition-all ${
                          settings.model === m
                            ? "bg-purple-600 text-white border-purple-600"
                            : "border-gray-200 text-gray-500 hover:border-purple-300"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
                <input
                  type="text"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono"
                  placeholder={activePreset.defaultModel || "model-name"}
                  value={settings.model}
                  onChange={(e) => set("model", e.target.value)}
                />
                <p className="text-xs text-gray-400 mt-1">Type any model your provider supports.</p>
              </div>

              {/* Ollama hint */}
              {activePreset.id === "ollama" && (
                <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 space-y-1">
                  <p className="font-semibold">Ollama — enable CORS first:</p>
                  <code className="block bg-amber-100 rounded px-2 py-1 font-mono text-[11px]">OLLAMA_ORIGINS=* ollama serve</code>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-5 pt-4 border-t border-gray-100 flex items-center gap-3 flex-shrink-0">
          <button onClick={handleReset} className="text-xs text-gray-400 hover:text-gray-600 underline underline-offset-2 transition-colors">
            Reset to default
          </button>
          <div className="flex-1" />
          <button onClick={onClose} className="px-4 py-2.5 text-sm font-semibold text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            className={`px-5 py-2.5 text-sm font-bold rounded-xl transition-all ${
              saved ? "bg-green-500 text-white" : "bg-purple-600 hover:bg-purple-700 text-white"
            }`}
          >
            {saved ? "✓ Saved" : "Save"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ── Provider icons ────────────────────────────────────────────────────────────
function ProviderIcon({ id, active }: { id: string; active: boolean }) {
  const cls = `w-6 h-6 ${active ? "opacity-100" : "opacity-60"}`;
  switch (id) {
    case "openai":     return <OpenAIIcon className={cls} />;
    case "anthropic":  return <AnthropicIcon className={cls} />;
    case "google":     return <GeminiIcon className={cls} />;
    case "groq":       return <span className={`text-base font-black ${active ? "text-purple-700" : "text-gray-500"}`}>G</span>;
    case "openrouter": return <span className={`text-base ${active ? "text-purple-700" : "text-gray-400"}`}>⌘</span>;
    case "together":   return <span className={`text-base ${active ? "text-purple-700" : "text-gray-400"}`}>∞</span>;
    case "ollama":     return <span className="text-base">🦙</span>;
    default:           return <span className="text-base">🔧</span>;
  }
}

function OpenAIIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387 2.019-1.168a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.41-.663zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z"/>
    </svg>
  );
}

function AnthropicIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M13.827 3.52h3.603L24 20h-3.603l-6.57-16.48zm-7.258 0h3.767L16.906 20h-3.674l-1.343-3.461H5.017L3.674 20H0L6.569 3.52zm4.132 9.959L8.453 7.687 6.205 13.48h4.496z"/>
    </svg>
  );
}

function GeminiIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 24A14.304 14.304 0 0 0 0 12 14.304 14.304 0 0 0 12 0a14.305 14.305 0 0 0 12 12 14.305 14.305 0 0 0-12 12"/>
    </svg>
  );
}

// ── Mode button ───────────────────────────────────────────────────────────────
function ModeButton({ active, onClick, label, description }: {
  active: boolean; onClick: () => void; label: string; description: string;
}) {
  return (
    <button onClick={onClick} className={`flex-1 text-left px-4 py-3 rounded-xl border-2 transition-all ${active ? "border-purple-500 bg-purple-50" : "border-gray-200 hover:border-gray-300"}`}>
      <div className="flex items-center gap-2 mb-0.5">
        <span className={`w-3 h-3 rounded-full border-2 flex-shrink-0 ${active ? "border-purple-500 bg-purple-500" : "border-gray-300"}`} />
        <span className={`text-sm font-bold ${active ? "text-purple-700" : "text-gray-700"}`}>{label}</span>
      </div>
      <p className="text-xs text-gray-400 pl-5">{description}</p>
    </button>
  );
}

// ── Eye icon ──────────────────────────────────────────────────────────────────
function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
    </svg>
  ) : (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
  );
}
