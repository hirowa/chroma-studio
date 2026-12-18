import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  CircleDot,
  Film,
  Link2,
  Moon,
  Plus,
  Search,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Unlink2,
  Upload,
} from 'lucide-react';
import { ColorWheel } from '@/components/atoms/ColorWheel';
import { FxCard } from '@/components/atoms/FxCard';
import { HexagonWheel } from '@/components/atoms/HexagonWheel';
import { PanelSection } from '@/components/atoms/PanelSection';
import { SliderControl } from '@/components/atoms/SliderControl';
import { XYPad } from '@/components/atoms/XYPad';
import { SpectraAiPanel } from '@/features/ai-lut/SpectraAiPanel';
import { ColorMatchPanel, type MatchReferenceItem } from '@/features/color-engine/ColorMatchPanel';
import { COLOR_SPACE_GROUPS, COLOR_SPACE_LIST } from '@/features/color-engine/colorSpaces';
import { createDefaultGrade } from '@/features/color-engine/defaultGrade';
import { ShadowHighlightPanel } from '@/features/color-engine/ShadowHighlightPanel';
import { HorizontalCurveEditor } from '@/components/atoms/HorizontalCurveEditor';
import { parsePresetFileContent } from '@/features/presets/presetLoader';
import { useStudioStore, type RightPanelTab } from '@/store/useStudioStore';
import type { ColorSpaceId } from '@/types/grade';

interface GradingSidebarProps {
  onExportCubeLut: (title: string) => void;
  externalMatchRefs: MatchReferenceItem[];
}

export const GradingSidebar: React.FC<GradingSidebarProps> = ({
  onExportCubeLut,
  externalMatchRefs,
}) => {
  const activeTab = useStudioStore((s) => s.activeTab);
  const setActiveTab = useStudioStore((s) => s.setActiveTab);
  const grade = useStudioStore((s) => s.activeGrade);
  const updateGrade = useStudioStore((s) => s.updateGrade);
  const applyPartialGrade = useStudioStore((s) => s.applyPartialGrade);
  const resetGrade = useStudioStore((s) => s.resetGrade);
  const presets = useStudioStore((s) => s.presets);
  const savePreset = useStudioStore((s) => s.savePreset);
  const deletePreset = useStudioStore((s) => s.deletePreset);
  const addPortablePresets = useStudioStore((s) => s.addPortablePresets);
  const activeLut = useStudioStore((s) => s.activeLut);
  const setActiveLut = useStudioStore((s) => s.setActiveLut);

  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [presetCategory, setPresetCategory] = useState<string>('All Packs');
  const [presetSearch, setPresetSearch] = useState('');
  const [showPresetSearch, setShowPresetSearch] = useState(false);
  const [selectedHueIdx, setSelectedHueIdx] = useState(0);
  const [linkRefraction, setLinkRefraction] = useState(true);
  const [refractionMix, setRefractionMix] = useState(0.6);

  const jsonPresetInputRef = useRef<HTMLInputElement | null>(null);

  const tabs: { id: RightPanelTab; label: string; icon: React.ReactNode }[] = [
    { id: 'color', label: 'Color', icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'wheels', label: 'Wheels', icon: <CircleDot className="w-3.5 h-3.5" /> },
    { id: 'curves', label: 'Curves', icon: <Activity className="w-3.5 h-3.5" /> },
    { id: 'fx', label: 'FX', icon: <Film className="w-3.5 h-3.5" /> },
    { id: 'spectra', label: 'AI', icon: <Sparkles className="w-3.5 h-3.5" /> },
  ];

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of presets) {
      const cat = p.source === 'ai' ? 'Spectra AI' : p.category || 'Custom';
      map.set(cat, (map.get(cat) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [presets]);

  const filteredPresets = useMemo(() => {
    const q = presetSearch.trim().toLowerCase();
    return presets.filter((p) => {
      const cat = p.source === 'ai' ? 'Spectra AI' : p.category || 'Custom';
      if (presetCategory !== 'All Packs' && cat !== presetCategory) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [presets, presetCategory, presetSearch]);

  const handleImportJsonPresets = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    for (const file of Array.from(files)) {
      try {
        const text = await file.text();
        const loaded = parsePresetFileContent(file.name, text);
        addPortablePresets(loaded);
      } catch {
        // Ignore invalid JSON
      }
    }
    e.target.value = '';
  };

  const handleSaveCurrentAsPreset = () => {
    const name = `Custom Look ${presets.filter((p) => p.source === 'custom').length + 1}`;
    const item = {
      id: `custom-${Date.now()}`,
      name,
      category: 'Custom',
      source: 'custom' as const,
      grade,
    };
    savePreset(item);
    setSelectedPresetId(item.id);
  };

  return (
    <aside className="w-[340px] shrink-0 bg-studio-panel border-l border-studio-border flex flex-col h-full">
      {/* Tab Strip */}
      <div className="grid grid-cols-5 border-b border-studio-border bg-studio-bg/60">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium transition-colors border-b-2 ${
              activeTab === tab.id
                ? 'border-amber-500 text-amber-400 bg-studio-panel'
                : 'border-transparent text-studio-muted hover:text-studio-text'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Global IDT -> ODT Color Space Bar */}
      <div className="px-2.5 py-1.5 border-b border-studio-border bg-studio-bg/40 flex items-center gap-1.5 text-[10px]">
        <div className="flex-1 min-w-0">
          <span className="block text-[9px] uppercase tracking-wider text-studio-muted mb-0.5">
            Input (IDT)
          </span>
          <select
            value={grade.sourceColorSpace}
            onChange={(e) =>
              updateGrade((g) => ({
                ...g,
                sourceColorSpace: e.target.value as ColorSpaceId,
              }))
            }
            className="w-full bg-studio-panel border border-studio-border rounded px-1.5 py-1 text-[11px] text-studio-text focus:outline-none focus:border-amber-500"
          >
            {COLOR_SPACE_GROUPS.map((grp) => (
              <optgroup key={grp} label={grp}>
                {COLOR_SPACE_LIST.filter((cs) => cs.group === grp).map((cs) => (
                  <option key={cs.id} value={cs.id}>
                    {cs.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <span className="text-studio-muted pt-3.5">→</span>
        <div className="flex-1 min-w-0">
          <span className="block text-[9px] uppercase tracking-wider text-studio-muted mb-0.5">
            Output (ODT)
          </span>
          <select
            value={grade.targetColorSpace}
            onChange={(e) =>
              updateGrade((g) => ({
                ...g,
                targetColorSpace: e.target.value as ColorSpaceId,
              }))
            }
            className="w-full bg-studio-panel border border-studio-border rounded px-1.5 py-1 text-[11px] text-studio-text focus:outline-none focus:border-amber-500"
          >
            {COLOR_SPACE_GROUPS.map((grp) => (
              <optgroup key={grp} label={grp}>
                {COLOR_SPACE_LIST.filter((cs) => cs.group === grp).map((cs) => (
                  <option key={cs.id} value={cs.id}>
                    {cs.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'color' && (
          <>
            {activeLut && (
              <PanelSection title="Active 3D LUT">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-amber-400 truncate">LUT: {activeLut.title}</span>
                    <button
                      type="button"
                      onClick={() => setActiveLut(null)}
                      className="text-studio-muted hover:text-red-400"
                    >
                      Clear
                    </button>
                  </div>
                  <SliderControl
                    label="LUT Strength"
                    value={grade.lutStrength}
                    min={0}
                    max={1}
                    defaultValue={1}
                    onChange={(v) => updateGrade((g) => ({ ...g, lutStrength: v }))}
                  />
                </div>
              </PanelSection>
            )}

            {/* Presets Pill Grid */}
            <PanelSection
              title="Presets"
              tooltip="Browse, apply, save, or import JSON preset packs. Hover custom presets to delete."
              onReset={() => {
                setSelectedPresetId(null);
                resetGrade();
              }}
            >
              <div className="flex items-center justify-between gap-1.5">
                <select
                  value={presetCategory}
                  onChange={(e) => setPresetCategory(e.target.value)}
                  className="flex-1 min-w-0 bg-studio-bg border border-studio-border rounded-lg px-2 py-1 text-[11px] font-medium text-studio-text focus:outline-none focus:border-amber-500"
                >
                  <option value="All Packs">All Packs ({presets.length})</option>
                  {categoryCounts.map(([cat, count]) => (
                    <option key={cat} value={cat}>
                      {cat} ({count})
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowPresetSearch((v) => !v)}
                    title="Search presets"
                    className="p-1.5 rounded-full bg-studio-elevated hover:bg-studio-border text-studio-muted hover:text-studio-text"
                  >
                    <Search className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCurrentAsPreset}
                    title="Save current grade as preset"
                    className="p-1.5 rounded-full bg-studio-elevated hover:bg-studio-border text-studio-muted hover:text-amber-400"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => jsonPresetInputRef.current?.click()}
                    title="Import JSON Preset Pack"
                    className="p-1.5 rounded-full bg-studio-elevated hover:bg-studio-border text-studio-muted hover:text-amber-400"
                  >
                    <Upload className="w-3 h-3" />
                  </button>
                  <input
                    ref={jsonPresetInputRef}
                    type="file"
                    accept=".json"
                    multiple
                    onChange={handleImportJsonPresets}
                    className="hidden"
                  />
                </div>
              </div>

              {showPresetSearch && (
                <input
                  type="text"
                  value={presetSearch}
                  onChange={(e) => setPresetSearch(e.target.value)}
                  placeholder="Filter presets..."
                  className="w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-xs text-studio-text focus:outline-none focus:border-amber-500"
                />
              )}

              <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pr-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPresetId(null);
                    resetGrade();
                  }}
                  title="Neutral / Reset"
                  className={`px-3 py-2 rounded-lg border text-xs transition-colors ${
                    selectedPresetId === null
                      ? 'bg-studio-elevated border-studio-border text-studio-text'
                      : 'bg-studio-bg/60 border-studio-border/50 text-studio-muted hover:text-studio-text'
                  }`}
                >
                  /
                </button>
                {filteredPresets.map((preset) => {
                  const isActive = selectedPresetId === preset.id;
                  const canDelete = preset.source !== 'builtin';
                  return (
                    <div
                      key={preset.id}
                      onClick={() => {
                        setSelectedPresetId(preset.id);
                        applyPartialGrade(preset.grade);
                      }}
                      className={`group relative px-2.5 py-2 rounded-lg border text-[11px] font-medium cursor-pointer flex items-center gap-1.5 transition-colors ${
                        isActive
                          ? 'bg-studio-elevated border-white/60 text-amber-400'
                          : 'bg-studio-bg/60 border-studio-border/50 text-studio-muted hover:text-studio-text hover:border-studio-border'
                      }`}
                    >
                      {isActive && (
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                      )}
                      <span>{preset.name}</span>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (selectedPresetId === preset.id) setSelectedPresetId(null);
                            deletePreset(preset.id);
                          }}
                          title="Delete Preset"
                          className="opacity-0 group-hover:opacity-100 text-studio-muted hover:text-red-400 transition-opacity"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </PanelSection>

            {/* Color Match AI */}
            <PanelSection
              title="Color Match"
              tooltip="Transfers tonal curves, white balance, saturation, and split-tone palette from a reference image onto your current photo."
            >
              <ColorMatchPanel externalRefs={externalMatchRefs} />
            </PanelSection>

            {/* Balance Dual 2D XY Pads */}
            <PanelSection
              title="Balance"
              tooltip="2-Axis control pads for Exposure × Saturation and Temperature × Tint. Hold Shift/Alt to lock an axis; double-click to reset."
              onReset={() =>
                updateGrade((g) => ({
                  ...g,
                  exposure: 0,
                  temperature: 0,
                  tint: 0,
                  saturation: 0,
                  vibrance: 0,
                }))
              }
            >
              <div className="grid grid-cols-2 gap-2">
                <XYPad
                  title="Exp × Sat"
                  xLabel="Sat"
                  yLabel="Exp"
                  xValue={grade.saturation}
                  yValue={grade.exposure}
                  xMin={-1}
                  xMax={1}
                  yMin={-3}
                  yMax={3}
                  gradientCss="conic-gradient(from 45deg, #27272a, #be185d, #18181b, #e4e4e7, #fb923c, #27272a)"
                  onChange={(sat, exp) =>
                    updateGrade((g) => ({ ...g, saturation: sat, exposure: exp }))
                  }
                />
                <XYPad
                  title="Tnt × Tmp"
                  xLabel="Tmp"
                  yLabel="Tnt"
                  xValue={grade.temperature}
                  yValue={grade.tint}
                  xMin={-1}
                  xMax={1}
                  yMin={-1}
                  yMax={1}
                  gradientCss="conic-gradient(from 0deg, #9333ea, #f97316, #15803d, #1d4ed8, #9333ea)"
                  onChange={(temp, tint) =>
                    updateGrade((g) => ({ ...g, temperature: temp, tint }))
                  }
                />
              </div>
              <SliderControl
                label="Vibrance"
                value={grade.vibrance}
                min={-1}
                max={1}
                onChange={(v) => updateGrade((g) => ({ ...g, vibrance: v }))}
              />
            </PanelSection>

            {/* Shadow Highlight RGB Sliders */}
            <PanelSection
              title="Shadow Highlight"
              tooltip="Adjust shadow and highlight brightness neutrally (linked) or introduce subtle RGB color shifts (unlinked)."
              defaultOpen={false}
              onReset={() =>
                updateGrade((g) => ({
                  ...g,
                  shadows: 0,
                  highlights: 0,
                  shadowsRgb: [0, 0, 0],
                  highlightsRgb: [0, 0, 0],
                }))
              }
            >
              <ShadowHighlightPanel />
            </PanelSection>
          </>
        )}

        {activeTab === 'wheels' && (
          <>
            <PanelSection
              title="Scattering"
              tooltip="Add physically modeled shadow and highlight color tinting. Drag inside each wheel for hue angle and intensity."
              onReset={() =>
                updateGrade((g) => ({
                  ...g,
                  splitTone: createDefaultGrade().splitTone,
                }))
              }
            >
              <div className="grid grid-cols-2 gap-2 py-1">
                <ColorWheel
                  title="Shadow"
                  icon={<Moon className="w-3 h-3 text-studio-muted" />}
                  hueDeg={grade.splitTone.shadowHue}
                  amount={grade.splitTone.shadowAmount}
                  onChange={(h, a) =>
                    updateGrade((g) => ({
                      ...g,
                      splitTone: { ...g.splitTone, shadowHue: h, shadowAmount: a },
                    }))
                  }
                />
                <ColorWheel
                  title="Highlight"
                  icon={<Sun className="w-3 h-3 text-studio-muted" />}
                  hueDeg={grade.splitTone.highlightHue}
                  amount={grade.splitTone.highlightAmount}
                  onChange={(h, a) =>
                    updateGrade((g) => ({
                      ...g,
                      splitTone: { ...g.splitTone, highlightHue: h, highlightAmount: a },
                    }))
                  }
                />
              </div>
              <SliderControl
                label="Shadow / Highlight Balance"
                value={grade.splitTone.balance}
                min={-1}
                max={1}
                onChange={(v) =>
                  updateGrade((g) => ({ ...g, splitTone: { ...g.splitTone, balance: v } }))
                }
              />
            </PanelSection>

            <PanelSection
              title="Refraction"
              tooltip="Filmic 6-vector HSL color remapping. Drag Red, Yellow, Green, Cyan, Blue, or Magenta nodes to shift hue and saturation."
              onReset={() =>
                updateGrade((g) => ({
                  ...g,
                  hueVectors: createDefaultGrade().hueVectors,
                }))
              }
            >
              <div className="flex items-center justify-center mb-2">
                <button
                  type="button"
                  onClick={() => setLinkRefraction((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-studio-bg border border-studio-border text-[10px] font-mono text-studio-text"
                >
                  {linkRefraction ? (
                    <Link2 className="w-3 h-3 text-amber-400" />
                  ) : (
                    <Unlink2 className="w-3 h-3 text-studio-muted" />
                  )}
                  <span>{refractionMix.toFixed(3)}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 py-1">
                <HexagonWheel
                  title="Shadows"
                  vectors={grade.hueVectors}
                  selectedIdx={selectedHueIdx}
                  onSelect={setSelectedHueIdx}
                  onChange={(idx, next) =>
                    updateGrade((g) => {
                      const arr = [...g.hueVectors];
                      arr[idx] = next;
                      return { ...g, hueVectors: arr };
                    })
                  }
                />
                <HexagonWheel
                  title="Highlights"
                  vectors={grade.hueVectors}
                  selectedIdx={selectedHueIdx}
                  onSelect={setSelectedHueIdx}
                  onChange={(idx, next) =>
                    updateGrade((g) => {
                      const arr = [...g.hueVectors];
                      arr[idx] = next;
                      return { ...g, hueVectors: arr };
                    })
                  }
                />
              </div>

              <SliderControl
                label="Split Threshold"
                value={refractionMix}
                min={0}
                max={1}
                defaultValue={0.6}
                onChange={setRefractionMix}
              />
            </PanelSection>
          </>
        )}

        {activeTab === 'curves' && (
          <div className="divide-y divide-studio-border/60">
            <div className="p-3">
              <HorizontalCurveEditor
                label="Exposure Curve"
                tooltip="Shape brightness across shadows, midtones, and highlights."
                points={grade.lumaCurve}
                onChange={(pts) => updateGrade((g) => ({ ...g, lumaCurve: pts }))}
              />
            </div>
            <div className="p-3">
              <HorizontalCurveEditor
                label="Contrast Curve"
                tooltip="Sculpt tonal contrast distribution across luminance zones."
                points={grade.radianceCurve}
                onChange={(pts) => updateGrade((g) => ({ ...g, radianceCurve: pts }))}
              />
            </div>
            <div className="p-3">
              <HorizontalCurveEditor
                label="Density Curve"
                tooltip="Deepen or lighten specific color channels across the spectrum."
                rainbowTrack
                points={grade.redCurve}
                onChange={(pts) => updateGrade((g) => ({ ...g, redCurve: pts }))}
              />
            </div>
            <div className="p-3">
              <HorizontalCurveEditor
                label="Chroma Curve"
                tooltip="Balance green/magenta chromaticity and muted vs. vivid tones."
                rainbowTrack
                points={grade.greenCurve}
                onChange={(pts) => updateGrade((g) => ({ ...g, greenCurve: pts }))}
              />
            </div>
            <div className="p-3">
              <HorizontalCurveEditor
                label="Radiance Curve"
                tooltip="Adjust blue/yellow tonal luminance and sky depth."
                rainbowTrack
                points={grade.blueCurve}
                onChange={(pts) => updateGrade((g) => ({ ...g, blueCurve: pts }))}
              />
            </div>
          </div>
        )}

        {activeTab === 'fx' && (
          <>
            <PanelSection
              title="Spotlight FX"
              tooltip="Dynamic radial re-illumination and analog print contrast pop. Spatial FX (not baked into .cube LUTs)."
              onReset={() =>
                updateGrade((g) => ({
                  ...g,
                  filmFx: { ...g.filmFx, relightAmount: 0 },
                }))
              }
            >
              <FxCard
                knobLabel="Spotlight"
                knobValue={grade.filmFx.relightAmount}
                knobMin={-1}
                knobMax={1}
                onKnobChange={(v) =>
                  updateGrade((g) => ({ ...g, filmFx: { ...g.filmFx, relightAmount: v } }))
                }
                sliders={[
                  {
                    label: 'Contrast Pop',
                    value: grade.contrast,
                    min: -1,
                    max: 1,
                    onChange: (v) => updateGrade((g) => ({ ...g, contrast: v })),
                  },
                  {
                    label: 'Print Strength',
                    value: grade.filmFx.printStrength,
                    min: 0,
                    max: 1,
                    onChange: (v) =>
                      updateGrade((g) => ({ ...g, filmFx: { ...g.filmFx, printStrength: v } })),
                  },
                  {
                    label: 'Print Warmth',
                    value: grade.filmFx.printWarmth,
                    min: -1,
                    max: 1,
                    onChange: (v) =>
                      updateGrade((g) => ({ ...g, filmFx: { ...g.filmFx, printWarmth: v } })),
                  },
                ]}
              />
            </PanelSection>

            <PanelSection
              title="Halation FX"
              tooltip="Simulates warm red-orange film halation glow around bright specular highlights."
              onReset={() =>
                updateGrade((g) => ({
                  ...g,
                  filmFx: { ...g.filmFx, halationAmount: 0, halationThreshold: 0.75 },
                }))
              }
            >
              <FxCard
                knobLabel="Halation"
                knobValue={grade.filmFx.halationAmount}
                knobMin={0}
                knobMax={1}
                knobAccent="#f97316"
                onKnobChange={(v) =>
                  updateGrade((g) => ({ ...g, filmFx: { ...g.filmFx, halationAmount: v } }))
                }
                sliders={[
                  {
                    label: 'Threshold',
                    value: grade.filmFx.halationThreshold,
                    min: 0.3,
                    max: 1,
                    defaultValue: 0.75,
                    onChange: (v) =>
                      updateGrade((g) => ({
                        ...g,
                        filmFx: { ...g.filmFx, halationThreshold: v },
                      })),
                  },
                  {
                    label: 'Saturation',
                    value: grade.saturation,
                    min: -1,
                    max: 1,
                    onChange: (v) => updateGrade((g) => ({ ...g, saturation: v })),
                  },
                  {
                    label: 'Whites',
                    value: grade.whites,
                    min: -1,
                    max: 1,
                    onChange: (v) => updateGrade((g) => ({ ...g, whites: v })),
                  },
                ]}
              />
            </PanelSection>

            <PanelSection
              title="Diffusion FX"
              tooltip="Optical highlight bloom and atmospheric black-level fog inspired by mist filters."
              onReset={() =>
                updateGrade((g) => ({
                  ...g,
                  filmFx: { ...g.filmFx, diffusionAmount: 0 },
                }))
              }
            >
              <FxCard
                knobLabel="Diffusion"
                knobValue={grade.filmFx.diffusionAmount}
                knobMin={0}
                knobMax={1}
                onKnobChange={(v) =>
                  updateGrade((g) => ({ ...g, filmFx: { ...g.filmFx, diffusionAmount: v } }))
                }
                sliders={[
                  {
                    label: 'Blacks / Fog',
                    value: grade.blacks,
                    min: -1,
                    max: 1,
                    onChange: (v) => updateGrade((g) => ({ ...g, blacks: v })),
                  },
                  {
                    label: 'Highlights',
                    value: grade.highlights,
                    min: -1,
                    max: 1,
                    onChange: (v) => updateGrade((g) => ({ ...g, highlights: v })),
                  },
                  {
                    label: 'Shadows',
                    value: grade.shadows,
                    min: -1,
                    max: 1,
                    onChange: (v) => updateGrade((g) => ({ ...g, shadows: v })),
                  },
                ]}
              />
            </PanelSection>

            <PanelSection
              title="Texture FX"
              tooltip="Volumetric analog film grain, grain size, and contrast-adaptive acutance sharpening."
              onReset={() =>
                updateGrade((g) => ({
                  ...g,
                  filmFx: {
                    ...g.filmFx,
                    grainAmount: 0,
                    grainSize: 1.2,
                    sharpness: 0,
                  },
                }))
              }
            >
              <FxCard
                knobLabel="Film Grain"
                knobValue={grade.filmFx.grainAmount}
                knobMin={0}
                knobMax={1}
                onKnobChange={(v) =>
                  updateGrade((g) => ({ ...g, filmFx: { ...g.filmFx, grainAmount: v } }))
                }
                sliders={[
                  {
                    label: 'Grain Size',
                    value: grade.filmFx.grainSize,
                    min: 0.5,
                    max: 3,
                    defaultValue: 1.2,
                    onChange: (v) =>
                      updateGrade((g) => ({ ...g, filmFx: { ...g.filmFx, grainSize: v } })),
                  },
                  {
                    label: 'Acutance / Sharp',
                    value: grade.filmFx.sharpness,
                    min: 0,
                    max: 1,
                    onChange: (v) =>
                      updateGrade((g) => ({ ...g, filmFx: { ...g.filmFx, sharpness: v } })),
                  },
                  {
                    label: 'Print Strength',
                    value: grade.filmFx.printStrength,
                    min: 0,
                    max: 1,
                    onChange: (v) =>
                      updateGrade((g) => ({ ...g, filmFx: { ...g.filmFx, printStrength: v } })),
                  },
                ]}
              />
            </PanelSection>
          </>
        )}

        {activeTab === 'spectra' && (
          <SpectraAiPanel onExportCubeLut={onExportCubeLut} />
        )}
      </div>
    </aside>
  );
};
