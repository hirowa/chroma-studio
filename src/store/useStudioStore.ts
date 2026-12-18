import { create } from 'zustand';
import {
  cloneGrade,
  createDefaultGrade,
  mergePartialGrade,
} from '@/features/color-engine/defaultGrade';
import { BUILTIN_PRESETS } from '@/features/presets/builtinPresets';
import { loadBundledPresets } from '@/features/presets/bundledAssets';
import type {
  BulkImageItem,
  CubeLutData,
  GradeParams,
  LlmProviderConfig,
  PresetItem,
  ScopeMode,
} from '@/types/grade';

export type RightPanelTab =
  | 'color'
  | 'wheels'
  | 'curves'
  | 'fx'
  | 'spectra';

const LLM_STORAGE_KEY = 'chroma_studio_llm_config_v1';
const CUSTOM_PRESETS_KEY = 'chroma_studio_custom_presets_v1';

function loadInitialLlmConfig(): LlmProviderConfig {
  try {
    const raw = localStorage.getItem(LLM_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as LlmProviderConfig;
    }
  } catch {
    // Fallback to default local Ollama config
  }
  return {
    provider: 'ollama',
    baseUrl: 'http://localhost:11434',
    apiKey: '',
    model: 'llama3.2',
    temperature: 0.4,
  };
}

function loadCustomPresets(): PresetItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (raw) {
      return JSON.parse(raw) as PresetItem[];
    }
  } catch {
    // Ignore corrupt localStorage
  }
  return [];
}

interface StudioState {
  images: BulkImageItem[];
  activeImageId: string | null;
  activeGrade: GradeParams;
  clipboardGrade: GradeParams | null;
  history: GradeParams[];
  historyIndex: number;
  activeLut: CubeLutData | null;
  matchLut: CubeLutData | null;

  bypass: boolean;
  splitEnabled: boolean;
  splitPosition: number;
  zoom: number;
  scopeMode: ScopeMode;
  activeTab: RightPanelTab;

  presets: PresetItem[];
  llmConfig: LlmProviderConfig;

  addImages: (items: Omit<BulkImageItem, 'grade' | 'selected'>[]) => void;
  selectActiveImage: (id: string) => void;
  toggleImageChecked: (id: string) => void;
  selectAllImages: (checked: boolean) => void;
  removeImage: (id: string) => void;

  updateGrade: (updater: (prev: GradeParams) => GradeParams, recordHistory?: boolean) => void;
  applyPartialGrade: (partial: Partial<GradeParams>) => void;
  applyActiveGradeToChecked: () => number;
  copyGrade: () => void;
  pasteGrade: () => void;
  resetGrade: () => void;
  undo: () => void;
  redo: () => void;

  setActiveLut: (lut: CubeLutData | null) => void;
  setMatchLut: (lut: CubeLutData | null) => void;
  setBypass: (bypass: boolean) => void;
  setSplitEnabled: (enabled: boolean) => void;
  setSplitPosition: (pos: number) => void;
  setZoom: (zoom: number) => void;
  setScopeMode: (mode: ScopeMode) => void;
  setActiveTab: (tab: RightPanelTab) => void;

  savePreset: (preset: PresetItem) => void;
  addPortablePresets: (items: PresetItem[]) => void;
  deletePreset: (id: string) => void;
  setLlmConfig: (config: LlmProviderConfig) => void;
}

export const useStudioStore = create<StudioState>((set, get) => ({
  images: [],
  activeImageId: null,
  activeGrade: createDefaultGrade(),
  clipboardGrade: null,
  history: [createDefaultGrade()],
  historyIndex: 0,
  activeLut: null,
  matchLut: null,

  bypass: false,
  splitEnabled: false,
  splitPosition: 0.5,
  zoom: 1,
  scopeMode: 'histogram',
  activeTab: 'color',

  presets: [...BUILTIN_PRESETS, ...loadBundledPresets(), ...loadCustomPresets()],
  llmConfig: loadInitialLlmConfig(),

  addImages: (newItems) => {
    set((state) => {
      const created: BulkImageItem[] = newItems.map((item) => ({
        ...item,
        grade: createDefaultGrade(),
        selected: true,
      }));
      const merged = [...state.images, ...created];
      const nextActiveId = state.activeImageId ?? created[0]?.id ?? null;
      const nextActiveGrade =
        state.activeImageId === null && created[0]
          ? cloneGrade(created[0].grade)
          : state.activeGrade;
      return {
        images: merged,
        activeImageId: nextActiveId,
        activeGrade: nextActiveGrade,
        history: state.activeImageId === null ? [cloneGrade(nextActiveGrade)] : state.history,
        historyIndex: state.activeImageId === null ? 0 : state.historyIndex,
      };
    });
  },

  selectActiveImage: (id) => {
    const found = get().images.find((img) => img.id === id);
    if (!found) return;
    const g = cloneGrade(found.grade);
    set({
      activeImageId: id,
      activeGrade: g,
      history: [cloneGrade(g)],
      historyIndex: 0,
    });
  },

  toggleImageChecked: (id) => {
    set((state) => ({
      images: state.images.map((img) =>
        img.id === id ? { ...img, selected: !img.selected } : img,
      ),
    }));
  },

  selectAllImages: (checked) => {
    set((state) => ({
      images: state.images.map((img) => ({ ...img, selected: checked })),
    }));
  },

  removeImage: (id) => {
    set((state) => {
      const remaining = state.images.filter((img) => img.id !== id);
      if (state.activeImageId !== id) {
        return { images: remaining };
      }
      const next = remaining[0] ?? null;
      const nextGrade = next ? cloneGrade(next.grade) : createDefaultGrade();
      return {
        images: remaining,
        activeImageId: next?.id ?? null,
        activeGrade: nextGrade,
        history: [cloneGrade(nextGrade)],
        historyIndex: 0,
      };
    });
  },

  updateGrade: (updater, recordHistory = true) => {
    set((state) => {
      const next = updater(cloneGrade(state.activeGrade));
      const updatedImages = state.activeImageId
        ? state.images.map((img) =>
            img.id === state.activeImageId ? { ...img, grade: cloneGrade(next) } : img,
          )
        : state.images;

      if (!recordHistory) {
        return { activeGrade: next, images: updatedImages };
      }

      const trimmed = state.history.slice(0, state.historyIndex + 1);
      const nextHistory = [...trimmed, cloneGrade(next)].slice(-40);
      return {
        activeGrade: next,
        images: updatedImages,
        history: nextHistory,
        historyIndex: nextHistory.length - 1,
      };
    });
  },

  applyPartialGrade: (partial) => {
    get().updateGrade((prev) => mergePartialGrade(prev, partial), true);
  },

  applyActiveGradeToChecked: () => {
    const { activeGrade, images } = get();
    let count = 0;
    const updated = images.map((img) => {
      if (!img.selected) return img;
      count++;
      return { ...img, grade: cloneGrade(activeGrade) };
    });
    set({ images: updated });
    return count;
  },

  copyGrade: () => {
    set((state) => ({ clipboardGrade: cloneGrade(state.activeGrade) }));
  },

  pasteGrade: () => {
    const clip = get().clipboardGrade;
    if (!clip) return;
    get().updateGrade(() => cloneGrade(clip), true);
  },

  resetGrade: () => {
    set({ matchLut: null });
    get().updateGrade(() => createDefaultGrade(), true);
  },

  undo: () => {
    set((state) => {
      if (state.historyIndex <= 0) return state;
      const idx = state.historyIndex - 1;
      const next = cloneGrade(state.history[idx]!);
      return {
        activeGrade: next,
        historyIndex: idx,
        images: state.activeImageId
          ? state.images.map((img) =>
              img.id === state.activeImageId ? { ...img, grade: cloneGrade(next) } : img,
            )
          : state.images,
      };
    });
  },

  redo: () => {
    set((state) => {
      if (state.historyIndex >= state.history.length - 1) return state;
      const idx = state.historyIndex + 1;
      const next = cloneGrade(state.history[idx]!);
      return {
        activeGrade: next,
        historyIndex: idx,
        images: state.activeImageId
          ? state.images.map((img) =>
              img.id === state.activeImageId ? { ...img, grade: cloneGrade(next) } : img,
            )
          : state.images,
      };
    });
  },

  setActiveLut: (lut) => set({ activeLut: lut }),
  setMatchLut: (lut) => set({ matchLut: lut }),
  setBypass: (bypass) => set({ bypass }),
  setSplitEnabled: (splitEnabled) => set({ splitEnabled }),
  setSplitPosition: (splitPosition) =>
    set({ splitPosition: Math.min(0.98, Math.max(0.02, splitPosition)) }),
  setZoom: (zoom) => set({ zoom: Math.min(4, Math.max(0.25, zoom)) }),
  setScopeMode: (scopeMode) => set({ scopeMode }),
  setActiveTab: (activeTab) => set({ activeTab }),

  savePreset: (preset) => {
    set((state) => {
      const nextPresets = [preset, ...state.presets.filter((p) => p.id !== preset.id)];
      const customOnly = nextPresets.filter((p) => p.source !== 'builtin');
      try {
        localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(customOnly));
      } catch {
        // Ignore storage quota errors
      }
      return { presets: nextPresets };
    });
  },

  addPortablePresets: (items) => {
    if (items.length === 0) return;
    set((state) => {
      const existingIds = new Set(state.presets.map((p) => p.id));
      const fresh = items.filter((p) => !existingIds.has(p.id));
      return { presets: [...state.presets, ...fresh] };
    });
  },

  deletePreset: (id) => {
    set((state) => {
      const nextPresets = state.presets.filter((p) => p.id !== id || p.source === 'builtin');
      const customOnly = nextPresets.filter((p) => p.source !== 'builtin');
      try {
        localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(customOnly));
      } catch {
        // Ignore
      }
      return { presets: nextPresets };
    });
  },

  setLlmConfig: (llmConfig) => {
    try {
      localStorage.setItem(LLM_STORAGE_KEY, JSON.stringify(llmConfig));
    } catch {
      // Ignore
    }
    set({ llmConfig });
  },
}));
