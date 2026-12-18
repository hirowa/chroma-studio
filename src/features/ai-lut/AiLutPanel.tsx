import React, { useState } from 'react';
import {
  Download,
  Loader2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import {
  fetchProviderModels,
  generateAiPreset,
  LLM_PROVIDERS,
} from '@/features/ai-lut/llmClient';
import { useStudioStore } from '@/store/useStudioStore';
import type { LlmProviderType, PresetItem } from '@/types/grade';

interface AiLutPanelProps {
  onExportCubeLut: (title: string) => void;
}

const SAMPLE_PROMPTS = [
  '1970s Kodachrome desert sunset with warm halation and lifted matte blacks',
  'Moody cyberpunk Tokyo rain with cyan shadows and glowing neon highlights',
  'Clean Scandinavian editorial portrait with soft skin tones and gentle contrast',
  'High-contrast Ilford HP5 monochrome with rich silver grain',
];

export const AiLutPanel: React.FC<AiLutPanelProps> = ({ onExportCubeLut }) => {
  const llmConfig = useStudioStore((s) => s.llmConfig);
  const setLlmConfig = useStudioStore((s) => s.setLlmConfig);
  const applyPartialGrade = useStudioStore((s) => s.applyPartialGrade);
  const savePreset = useStudioStore((s) => s.savePreset);

  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [lastGenerated, setLastGenerated] = useState<PresetItem | null>(null);

  const selectedProviderMeta =
    LLM_PROVIDERS.find((p) => p.id === llmConfig.provider) ?? LLM_PROVIDERS[0]!;

  const handleProviderChange = (provider: LlmProviderType) => {
    const meta = LLM_PROVIDERS.find((p) => p.id === provider);
    if (!meta) return;
    setFetchedModels([]);
    setError(null);
    setLlmConfig({
      ...llmConfig,
      provider,
      baseUrl: meta.defaultBaseUrl,
      model: meta.defaultModel,
    });
  };

  const handleFetchModels = async () => {
    setError(null);
    setFetchingModels(true);
    try {
      const models = await fetchProviderModels(llmConfig);
      setFetchedModels(models);
      if (models.length === 0) {
        setError('No models returned by this endpoint.');
      } else if (models[0] && !models.includes(llmConfig.model)) {
        setLlmConfig({ ...llmConfig, model: models[0] });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setFetchingModels(false);
    }
  };

  const handleGenerate = async () => {
    setError(null);
    setLoading(true);
    try {
      const preset = await generateAiPreset(llmConfig, prompt);
      setLastGenerated(preset);
      applyPartialGrade(preset.grade);
      savePreset(preset);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-3 space-y-4 text-xs">
      <div className="space-y-1">
        <div className="flex items-center gap-1.5 text-amber-400 font-semibold">
          <Sparkles className="w-4 h-4" />
          <span>AI LUT &amp; Preset Generator</span>
        </div>
        <p className="text-[11px] text-studio-muted leading-relaxed">
          Connect any local (Ollama, LM Studio) or cloud LLM to synthesize JSON
          color grades and bake them into `.cube` 3D LUTs.
        </p>
      </div>

      {/* Provider Configuration */}
      <div className="p-2.5 rounded-lg bg-studio-elevated/60 border border-studio-border space-y-2.5">
        <div className="space-y-1">
          <label className="block text-[11px] text-studio-muted">LLM Provider</label>
          <select
            value={llmConfig.provider}
            onChange={(e) => handleProviderChange(e.target.value as LlmProviderType)}
            className="w-full bg-studio-bg border border-studio-border rounded px-2 py-1.5 text-xs text-studio-text focus:outline-none focus:border-amber-500"
          >
            {LLM_PROVIDERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] text-studio-muted">Endpoint Base URL</label>
          <input
            type="text"
            value={llmConfig.baseUrl}
            onChange={(e) => setLlmConfig({ ...llmConfig, baseUrl: e.target.value })}
            placeholder={selectedProviderMeta.defaultBaseUrl}
            className="w-full bg-studio-bg border border-studio-border rounded px-2 py-1.5 text-xs text-studio-text font-mono focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="block text-[11px] text-studio-muted">Model</label>
            <button
              type="button"
              disabled={fetchingModels}
              onClick={handleFetchModels}
              className="flex items-center gap-1 text-[10px] text-amber-400 hover:text-amber-300 disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${fetchingModels ? 'animate-spin' : ''}`} />
              <span>{fetchingModels ? 'Fetching...' : 'Fetch Models'}</span>
            </button>
          </div>
          {fetchedModels.length > 0 && (
            <select
              value={fetchedModels.includes(llmConfig.model) ? llmConfig.model : ''}
              onChange={(e) => {
                if (e.target.value) {
                  setLlmConfig({ ...llmConfig, model: e.target.value });
                }
              }}
              className="w-full bg-studio-bg border border-studio-border rounded px-2 py-1.5 text-xs text-studio-text font-mono focus:outline-none focus:border-amber-500"
            >
              <option value="" disabled>
                Select fetched model ({fetchedModels.length})...
              </option>
              {fetchedModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          )}
          <input
            type="text"
            value={llmConfig.model}
            onChange={(e) => setLlmConfig({ ...llmConfig, model: e.target.value })}
            placeholder={selectedProviderMeta.defaultModel}
            className="w-full bg-studio-bg border border-studio-border rounded px-2 py-1.5 text-xs text-studio-text font-mono focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] text-studio-muted">
            API Key {selectedProviderMeta.isLocal ? '(Optional)' : ''}
          </label>
          <input
            type="password"
            value={llmConfig.apiKey}
            onChange={(e) => setLlmConfig({ ...llmConfig, apiKey: e.target.value })}
            placeholder={selectedProviderMeta.isLocal ? 'Not required' : 'sk-...'}
            className="w-full bg-studio-bg border border-studio-border rounded px-2 py-1.5 text-xs text-studio-text font-mono focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Prompt Input */}
      <div className="space-y-2">
        <label className="block text-[11px] font-medium text-studio-text">
          Describe Your Look / Film Stock / Mood
        </label>
        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g. Warm golden-hour Kodak Portra vibe with soft halation and rich skin tones..."
          className="w-full bg-studio-bg border border-studio-border rounded-lg p-2 text-xs text-studio-text focus:outline-none focus:border-amber-500 resize-none"
        />
        <div className="flex flex-wrap gap-1">
          {SAMPLE_PROMPTS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setPrompt(sample)}
              className="text-[10px] px-2 py-1 rounded bg-studio-elevated hover:bg-studio-border text-studio-muted hover:text-studio-text text-left truncate max-w-full transition-colors"
            >
              {sample}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={loading || !prompt.trim()}
        onClick={handleGenerate}
        className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-semibold transition-colors"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Synthesizing Look...</span>
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4" />
            <span>Generate &amp; Apply Look</span>
          </>
        )}
      </button>

      {error && (
        <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 flex items-start gap-2 text-[11px]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="break-words">{error}</span>
        </div>
      )}

      {lastGenerated && (
        <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 space-y-2">
          <div className="flex items-center gap-1.5 text-emerald-300 font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            <span>{lastGenerated.name}</span>
          </div>
          {lastGenerated.description && (
            <p className="text-[11px] text-studio-muted">{lastGenerated.description}</p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onExportCubeLut(lastGenerated.name)}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded bg-studio-elevated hover:bg-studio-border text-studio-text font-medium transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Bake &amp; Export .cube LUT</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
