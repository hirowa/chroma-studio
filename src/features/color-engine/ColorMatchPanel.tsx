import React, { useRef, useState } from 'react';
import { FolderOpen, Link2, Unlink2 } from 'lucide-react';
import { computeColorMatchLut } from '@/features/color-engine/colorMatch';
import { useStudioStore } from '@/store/useStudioStore';

export interface MatchReferenceItem {
  id: string;
  name: string;
  dataUrl: string;
}

interface ColorMatchPanelProps {
  externalRefs: MatchReferenceItem[];
}

export const ColorMatchPanel: React.FC<ColorMatchPanelProps> = ({
  externalRefs,
}) => {
  const grade = useStudioStore((s) => s.activeGrade);
  const images = useStudioStore((s) => s.images);
  const activeImageId = useStudioStore((s) => s.activeImageId);
  const updateGrade = useStudioStore((s) => s.updateGrade);
  const setMatchLut = useStudioStore((s) => s.setMatchLut);

  const activeImage = images.find((i) => i.id === activeImageId) ?? null;

  const [customRefs, setCustomRefs] = useState<MatchReferenceItem[]>([]);
  const [activeRefId, setActiveRefId] = useState<string | null>(null);
  const [linkedMix, setLinkedMix] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const allRefs = [...customRefs, ...externalRefs];

  const loadHtmlImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = url;
    });

  const applyMatchFromUrl = async (id: string, dataUrl: string) => {
    setActiveRefId(id);
    try {
      const [refImg, srcImg] = await Promise.all([
        loadHtmlImage(dataUrl),
        activeImage ? loadHtmlImage(activeImage.url) : Promise.resolve(null),
      ]);
      const lut = computeColorMatchLut(refImg, srcImg, 'Color Match', 33);
      setMatchLut(lut);
    } catch {
      // Ignore failed decode
    }
  };

  const processReferenceFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const item: MatchReferenceItem = {
      id: `custom-ref-${Date.now()}`,
      name: file.name,
      dataUrl: url,
    };
    setCustomRefs((prev) => [item, ...prev]);
    applyMatchFromUrl(item.id, url);
  };

  const handleReset = () => {
    setActiveRefId(null);
    setMatchLut(null);
    updateGrade((g) => ({
      ...g,
      colorMix: 1,
      lumaMix: 1,
    }));
  };

  return (
    <div
      className="space-y-3"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) processReferenceFile(f);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) processReferenceFile(f);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* 6-Column Scrollable Reference Thumbnail Grid */}
      <div
        className={`grid grid-cols-6 gap-1.5 max-h-52 overflow-y-auto pr-1 rounded-lg ${
          dragOver ? 'ring-2 ring-amber-400 p-1' : ''
        }`}
      >
        {/* Tile 1: Folder Import */}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          title="Import Reference Image"
          className="aspect-[4/3] rounded-md bg-studio-elevated hover:bg-studio-border border border-studio-border/80 flex items-center justify-center text-studio-muted hover:text-amber-400 transition-colors"
        >
          <FolderOpen className="w-4 h-4" />
        </button>

        {/* Tile 2: Reset / None (/) */}
        <button
          type="button"
          onClick={handleReset}
          title="Clear Color Match"
          className={`aspect-[4/3] rounded-md bg-studio-elevated hover:bg-studio-border border flex items-center justify-center text-sm font-light transition-colors ${
            activeRefId === null
              ? 'border-amber-400/70 text-studio-text'
              : 'border-studio-border/80 text-studio-muted'
          }`}
        >
          /
        </button>

        {/* Tiles 3..N: Loaded Reference Images */}
        {allRefs.map((ref) => {
          const isSelected = activeRefId === ref.id;
          return (
            <button
              key={ref.id}
              type="button"
              onClick={() => applyMatchFromUrl(ref.id, ref.dataUrl)}
              title={ref.name}
              className={`aspect-[4/3] rounded-md overflow-hidden border transition-all ${
                isSelected
                  ? 'border-amber-400 ring-1 ring-amber-400 scale-[1.03]'
                  : 'border-studio-border/70 hover:border-amber-500/60'
              }`}
            >
              <img
                src={ref.dataUrl}
                alt={ref.name}
                className="w-full h-full object-cover"
              />
            </button>
          );
        })}
      </div>

      {/* Color & Tone Sliders with Center Link Button */}
      <div className="flex items-center gap-2">
        <div className="flex-1 space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-studio-muted">Color</span>
            <span className="font-mono text-studio-text">
              {Math.round(grade.colorMix * 100)}%
            </span>
          </div>
          <div className="relative h-3 flex items-center">
            <div
              className="w-full h-1 rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, #52525b, #22c55e, #06b6d4, #eab308, #ef4444)',
              }}
            />
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={grade.colorMix}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                updateGrade((g) => ({
                  ...g,
                  colorMix: v,
                  ...(linkedMix ? { lumaMix: v } : {}),
                }));
              }}
              className="absolute inset-0 w-full opacity-0 cursor-ew-resize"
            />
            <div
              className="pointer-events-none absolute w-2.5 h-2.5 -translate-x-1/2 rounded-full bg-white shadow"
              style={{ left: `${grade.colorMix * 100}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setLinkedMix((v) => !v)}
          title={linkedMix ? 'Unlink Color & Tone' : 'Link Color & Tone'}
          className={`p-1.5 rounded-full border transition-colors ${
            linkedMix
              ? 'bg-amber-500/20 border-amber-500/60 text-amber-400'
              : 'bg-studio-elevated border-studio-border text-studio-muted hover:text-studio-text'
          }`}
        >
          {linkedMix ? <Link2 className="w-3.5 h-3.5" /> : <Unlink2 className="w-3.5 h-3.5" />}
        </button>

        <div className="flex-1 space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-studio-muted">Tone</span>
            <span className="font-mono text-studio-text">
              {Math.round(grade.lumaMix * 100)}%
            </span>
          </div>
          <div className="relative h-3 flex items-center">
            <div className="w-full h-1 rounded-full bg-gradient-to-r from-zinc-700 to-zinc-200" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={grade.lumaMix}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                updateGrade((g) => ({
                  ...g,
                  lumaMix: v,
                  ...(linkedMix ? { colorMix: v } : {}),
                }));
              }}
              className="absolute inset-0 w-full opacity-0 cursor-ew-resize"
            />
            <div
              className="pointer-events-none absolute w-2.5 h-2.5 -translate-x-1/2 rounded-full bg-white shadow"
              style={{ left: `${grade.lumaMix * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
