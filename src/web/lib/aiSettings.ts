export type ProviderKind = "openai-compat" | "anthropic" | "google";

export interface AISettings {
  mode: "default" | "byok";
  provider: ProviderKind;
  baseURL: string;    // for openai-compat only
  apiKey: string;
  model: string;
}

const KEY = "educomposer-ai-settings";

const DEFAULTS: AISettings = {
  mode: "default",
  provider: "openai-compat",
  baseURL: "",
  apiKey: "",
  model: "gpt-4o-mini",
};

export function loadAISettings(): AISettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveAISettings(s: AISettings): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export interface Preset {
  id: string;
  label: string;
  provider: ProviderKind;
  baseURL: string;
  defaultModel: string;
  keyPlaceholder: string;
  keyHint: string;
  models: string[];   // quick-pick suggestions
}

export const PRESETS: Preset[] = [
  {
    id: "openai",
    label: "OpenAI",
    provider: "openai-compat",
    baseURL: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    keyPlaceholder: "sk-...",
    keyHint: "platform.openai.com/api-keys",
    models: ["gpt-4o-mini", "gpt-4o", "gpt-4-turbo", "gpt-3.5-turbo"],
  },
  {
    id: "anthropic",
    label: "Claude",
    provider: "anthropic",
    baseURL: "",
    defaultModel: "claude-3-5-haiku-20241022",
    keyPlaceholder: "sk-ant-...",
    keyHint: "console.anthropic.com/settings/keys",
    models: ["claude-3-5-haiku-20241022", "claude-3-5-sonnet-20241022", "claude-3-opus-20240229"],
  },
  {
    id: "google",
    label: "Gemini",
    provider: "google",
    baseURL: "",
    defaultModel: "gemini-2.0-flash",
    keyPlaceholder: "AIza...",
    keyHint: "aistudio.google.com/app/apikey",
    models: ["gemini-2.0-flash", "gemini-1.5-pro", "gemini-1.5-flash"],
  },
  {
    id: "groq",
    label: "Groq",
    provider: "openai-compat",
    baseURL: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
    keyPlaceholder: "gsk_...",
    keyHint: "console.groq.com/keys",
    models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "mixtral-8x7b-32768"],
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    provider: "openai-compat",
    baseURL: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o-mini",
    keyPlaceholder: "sk-or-...",
    keyHint: "openrouter.ai/keys",
    models: ["openai/gpt-4o-mini", "anthropic/claude-3.5-haiku", "google/gemini-flash-1.5"],
  },
  {
    id: "together",
    label: "Together AI",
    provider: "openai-compat",
    baseURL: "https://api.together.xyz/v1",
    defaultModel: "meta-llama/Llama-3-8b-chat-hf",
    keyPlaceholder: "...",
    keyHint: "api.together.ai/settings/api-keys",
    models: ["meta-llama/Llama-3-8b-chat-hf", "mistralai/Mixtral-8x7B-Instruct-v0.1"],
  },
  {
    id: "ollama",
    label: "Ollama",
    provider: "openai-compat",
    baseURL: "http://localhost:11434/v1",
    defaultModel: "llama3",
    keyPlaceholder: "ollama",
    keyHint: "No key needed — use any value",
    models: ["llama3", "mistral", "phi3", "gemma2"],
  },
  {
    id: "custom",
    label: "Custom",
    provider: "openai-compat",
    baseURL: "",
    defaultModel: "",
    keyPlaceholder: "...",
    keyHint: "Any OpenAI-compatible endpoint",
    models: [],
  },
];
