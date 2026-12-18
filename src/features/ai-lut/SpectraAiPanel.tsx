import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CopyPlus,
  CornerDownLeft,
  Crosshair,
  Download,
  Loader2,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PanelSection } from '@/components/atoms/PanelSection';
import {
  fetchProviderModels,
  generateAiPreset,
  LLM_PROVIDERS,
} from '@/features/ai-lut/llmClient';
import { cloneGrade } from '@/features/color-engine/defaultGrade';
import { useStudioStore } from '@/store/useStudioStore';
import type { GradeParams, LlmProviderType, PresetItem } from '@/types/grade';

interface SpectraAiPanelProps {
  onExportCubeLut: (title: string) => void;
}

const COLS = 9;
const ROWS = 7;

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeVariantId(): string {
  const chars = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < 7; i++) {
    out += chars[Math.floor(Math.random() * chars.length)] ?? '0';
  }
  return out;
}

function synthesizeMatrixCell(
  seedId: string,
  row: number,
  col: number,
  base: GradeParams,
): { variantCode: string; delta: Partial<GradeParams>; previewTint: string } {
  const cellSeed = hashString(`${seedId}-${row}-${col}`);
  const rng = mulberry32(cellSeed);

  const normX = (col / (COLS - 1)) * 2 - 1; // -1..1 (cool -> warm)
  const normY = (row / (ROWS - 1)) * 2 - 1; // -1..1 (soft -> punchy)

  const exposure = Number(((rng() - 0.5) * 0.45).toFixed(2));
  const contrast = Number((0.12 + normY * 0.24 + (rng() - 0.5) * 0.14).toFixed(2));
  const temperature = Number((normX * 0.34 + (rng() - 0.5) * 0.16).toFixed(2));
  const tint = Number(((rng() - 0.5) * 0.24).toFixed(2));
  const vibrance = Number(((rng() - 0.4) * 0.38).toFixed(2));
  const shadowHue = Math.round((200 + normX * 45 + rng() * 60 + 360) % 360);
  const highlightHue = Math.round((35 + normX * 30 + rng() * 40 + 360) % 360);
  const shadowAmt = Number((0.12 + rng() * 0.32).toFixed(2));
  const highlightAmt = Number((0.1 + rng() * 0.28).toFixed(2));

  const hue = Math.round(((normX + 1) * 90 + rng() * 180) % 360);
  const alpha = (0.06 + rng() * 0.12).toFixed(2);

  return {
    variantCode: `${seedId.slice(0, 4)}${row}${col}`,
    previewTint: `hsla(${hue}, 45%, 42%, ${alpha})`,
    delta: {
      exposure,
      contrast,
      temperature,
      tint,
      vibrance,
      highlights: Number((-0.12 - rng() * 0.18).toFixed(2)),
      blacks: Number(((rng() - 0.35) * 0.2).toFixed(2)),
      splitTone: {
        shadowHue,
        shadowAmount: shadowAmt,
        highlightHue,
        highlightAmount: highlightAmt,
        balance: Number(((rng() - 0.5) * 0.3).toFixed(2)),
      },
      filmFx: {
        ...base.filmFx,
        printStrength: Number((0.25 + rng() * 0.4).toFixed(2)),
        halationAmount: Number((rng() * 0.28).toFixed(2)),
      },
    },
  };
}

const SAMPLE_PROMPTS = [
  '1970s Kodachrome desert sunset with warm halation and lifted matte blacks',
  'Moody cyberpunk Tokyo rain with cyan shadows and glowing neon highlights',
  'Clean Scandinavian editorial portrait with soft skin tones and gentle contrast',
  'High-contrast Ilford HP5 monochrome with rich silver grain',
];

export const SpectraAiPanel: React.FC<SpectraAiPanelProps> = ({ onExportCubeLut }) => {
  const llmConfig = useStudioStore((s) => s.llmConfig);
  const setLlmConfig = useStudioStore((s) => s.setLlmConfig);
  const activeGrade = useStudioStore((s) => s.activeGrade);
  const applyPartialGrade = useStudioStore((s) => s.applyPartialGrade);
  const updateGrade = useStudioStore((s) => s.updateGrade);
  const presets = useStudioStore((s) => s.presets);
  const savePreset = useStudioStore((s) => s.savePreset);
  const deletePreset = useStudioStore((s) => s.deletePreset);

  const aiLooks = useMemo(() => presets.filter((p) => p.source === 'ai'), [presets]);

  const baselineGradeRef = useRef<GradeParams>(cloneGrade(activeGrade));
  const [seedId, setSeedId] = useState<string>('82cK10R');
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number } | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // LLM state
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [lastGenerated, setLastGenerated] = useState<PresetItem | null>(null);

  const cells = useMemo(() => {
    const grid: {
      row: number;
      col: number;
      variantCode: string;
      delta: Partial<GradeParams>;
      previewTint: string;
    }[] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        grid.push({
          row: r,
          col: c,
          ...synthesizeMatrixCell(seedId, r, c, baselineGradeRef.current),
        });
      }
    }
    return grid;
  }, [seedId]);

  const activeCell = selectedCell
    ? cells.find((c) => c.row === selectedCell.row && c.col === selectedCell.col) ?? null
    : null;

  const handleSelectCell = (row: number, col: number) => {
    if (!selectedCell) {
      baselineGradeRef.current = cloneGrade(activeGrade);
    }
    setSelectedCell({ row, col });
    const cell = cells.find((c) => c.row === row && c.col === col);
    if (cell) {
      applyPartialGrade(cell.delta);
    }
  };

  const handleRegenerateMatrix = () => {
    setSeedId(makeVariantId());
    setSelectedCell(null);
  };

  const handleCancel = () => {
    updateGrade(() => cloneGrade(baselineGradeRef.current));
    setSelectedCell(null);
  };

  const handleApply = () => {
    baselineGradeRef.current = cloneGrade(activeGrade);
    setSelectedCell(null);
    setSavedNotice('Applied variant to grade.');
    setTimeout(() => setSavedNotice(null), 2000);
  };

  const handleSaveVariantAsPreset = () => {
    const name = `Spectra ${activeCell?.variantCode ?? seedId}`;
    savePreset({
      id: `spectra-${Date.now()}`,
      name,
      category: 'Spectra AI',
      source: 'ai',
      grade: cloneGrade(activeGrade),
    });
    setSavedNotice(`Saved "${name}" to Presets.`);
    setTimeout(() => setSavedNotice(null), 2500);
  };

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

  const handleGenerateLlm = async () => {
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
    <div className="text-xs">
      {/* Accordion 1: Spectra 9x7 Preset Generator & Remix Control Surface */}
      <PanelSection
        title="Spectra"
        tooltip="63-variant procedural remix matrix. Click any tile to preview a unique grade; Apply to commit or Cancel to revert."
        defaultOpen={true}
      >
        <div className="space-y-2.5">
          <span className="block text-[10px] text-studio-muted">
            Preset Generator and Remix Control Surface
          </span>

          <div className="flex gap-2">
            {/* 9x7 Matrix */}
            <div className="flex-1 grid grid-cols-9 gap-1">
              {cells.map((cell) => {
                const isSelected =
                  selectedCell?.row === cell.row && selectedCell?.col === cell.col;
                return (
                  <button
                    key={`${cell.row}-${cell.col}`}
                    type="button"
                    onClick={() => handleSelectCell(cell.row, cell.col)}
                    title={`Variant ${cell.variantCode}`}
                    style={{ backgroundColor: isSelected ? '#71717a' : cell.previewTint }}
                    className={`aspect-square rounded-[4px] border flex items-center justify-center transition-all ${
                      isSelected
                        ? 'border-white/80 scale-105 shadow'
                        : 'border-white/5 hover:border-amber-400/60'
                    }`}
                  >
                    {isSelected && <span className="w-2 h-2 rounded-full bg-white shadow" />}
                  </button>
                );
              })}
            </div>

            {/* Right Rail Buttons */}
            <div className="w-9 rounded-lg bg-studio-bg/80 border border-studio-border/60 py-1.5 flex flex-col items-center justify-between">
              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCancel}
                  title="Reset to Center / Base Grade"
                  className="w-7 h-7 rounded-full bg-studio-elevated hover:bg-studio-border flex items-center justify-center text-studio-text"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRegenerateMatrix}
                  title="Generate New 63-Variant Matrix"
                  className="w-7 h-7 rounded-full bg-studio-elevated hover:bg-studio-border flex items-center justify-center text-studio-text"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleSaveVariantAsPreset}
                title="Save Current Variant as Preset"
                className="w-7 h-7 rounded-full bg-studio-elevated hover:bg-studio-border flex items-center justify-center text-studio-text hover:text-amber-400"
              >
                <CopyPlus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Footer Bar */}
          <div className="pt-1.5 border-t border-studio-border/60 flex items-center justify-between">
            <span className="text-[10px] font-mono text-studio-muted">
              Variant ID: {activeCell?.variantCode ?? seedId}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCancel}
                className="px-2 py-1 text-[11px] font-medium text-studio-muted hover:text-studio-text"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="flex items-center gap-1 px-3 py-1 rounded-full bg-zinc-100 hover:bg-white text-black text-[11px] font-semibold"
              >
                <span>Apply</span>
                <CornerDownLeft className="w-3 h-3" />
              </button>
            </div>
          </div>

          {savedNotice && (
            <div className="text-[10px] text-emerald-400 text-center">{savedNotice}</div>
          )}
        </div>
      </PanelSection>

      {/* Accordion 2: LLM Look & LUT Synthesizer */}
      <PanelSection
        title="LLM LUT & Preset Generator"
        tooltip="Connect any local (Ollama, LM Studio) or cloud LLM to generate full multi-parameter color grades and export .cube LUTs."
        defaultOpen={true}
      >
        <div className="space-y-2.5">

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

        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe a film stock, lighting mood, or color palette..."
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

        <button
          type="button"
          disabled={loading || !prompt.trim()}
          onClick={handleGenerateLlm}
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
            <button
              type="button"
              onClick={() => onExportCubeLut(lastGenerated.name)}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded bg-studio-elevated hover:bg-studio-border text-studio-text font-medium transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Bake &amp; Export .cube LUT</span>
            </button>
          </div>
        )}
        </div>
      </PanelSection>

      {/* Accordion 3: Manage Saved AI Looks */}
      <PanelSection
        title={`Saved AI Looks (${aiLooks.length})`}
        tooltip="Apply any AI-generated look, edit its sliders/curves in Color/Wheels/Curves/FX, then click Save to update it, export .cube, or delete it."
        defaultOpen={aiLooks.length > 0}
      >
        {aiLooks.length === 0 ? (
          <p className="text-[11px] text-studio-muted">
            No AI looks saved yet. Generate one with Spectra or the LLM above.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
            {aiLooks.map((look) => (
              <div
                key={look.id}
                className="p-2 rounded-lg bg-studio-bg/70 border border-studio-border/70 flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => applyPartialGrade(look.grade)}
                  className="min-w-0 flex-1 text-left"
                  title="Click to apply and edit its values in Color / Wheels / Curves / FX"
                >
                  <div className="text-[11px] font-medium text-studio-text hover:text-amber-400 truncate">
                    {look.name}
                  </div>
                  {look.description && (
                    <div className="text-[10px] text-studio-muted truncate">
                      {look.description}
                    </div>
                  )}
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      savePreset({
                        ...look,
                        grade: cloneGrade(activeGrade),
                      });
                      setSavedNotice(`Updated "${look.name}" with current edits.`);
                      setTimeout(() => setSavedNotice(null), 2200);
                    }}
                    title="Overwrite this AI look with your current manual edits"
                    className="p-1 rounded hover:bg-studio-elevated text-studio-muted hover:text-amber-400"
                  >
                    <Save className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onExportCubeLut(look.name)}
                    title="Export as .cube 3D LUT"
                    className="p-1 rounded hover:bg-studio-elevated text-studio-muted hover:text-emerald-400"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePreset(look.id)}
                    title="Delete AI look"
                    className="p-1 rounded hover:bg-studio-elevated text-studio-muted hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </PanelSection>
    </div>
  );
};
