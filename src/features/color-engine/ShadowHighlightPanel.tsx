import React, { useState } from 'react';
import { Link2, Unlink2 } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';

interface RgbCardProps {
  title: string;
  rgb: [number, number, number];
  onChange: (next: [number, number, number]) => void;
}

const RgbSliderCard: React.FC<RgbCardProps> = ({ title, rgb, onChange }) => {
  const [linked, setLinked] = useState(true);

  const channels: { label: string; idx: 0 | 1 | 2; gradient: string }[] = [
    { label: 'R', idx: 0, gradient: 'linear-gradient(90deg, #0ea5e9, #ef4444)' },
    { label: 'G', idx: 1, gradient: 'linear-gradient(90deg, #d946ef, #22c55e)' },
    { label: 'B', idx: 2, gradient: 'linear-gradient(90deg, #eab308, #3b82f6)' },
  ];

  const handleChannelChange = (idx: 0 | 1 | 2, nextVal: number) => {
    if (linked) {
      onChange([nextVal, nextVal, nextVal]);
    } else {
      const next: [number, number, number] = [...rgb];
      next[idx] = nextVal;
      onChange(next);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-center">
        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-studio-bg border border-studio-border text-[10px] text-studio-muted">
          <span>{title}</span>
          <button
            type="button"
            onClick={() => setLinked((v) => !v)}
            title={linked ? 'Unlink RGB channels' : 'Link RGB channels'}
            className="text-amber-400 hover:text-amber-300"
          >
            {linked ? <Link2 className="w-3 h-3" /> : <Unlink2 className="w-3 h-3" />}
          </button>
        </div>
      </div>

      <div className="p-2 rounded-lg bg-studio-bg/70 border border-studio-border/70 space-y-2">
        {channels.map((ch) => {
          const chVal = rgb[ch.idx];
          return (
            <div key={ch.label} className="space-y-0.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-studio-muted font-medium">{ch.label}</span>
                <span className="font-mono text-studio-text tabular-nums">
                  {chVal.toFixed(2)}
                </span>
              </div>
              <div className="relative h-3 flex items-center">
                <div
                  className="w-full h-1 rounded-full opacity-80"
                  style={{ background: ch.gradient }}
                />
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.01}
                  value={chVal}
                  onChange={(e) => handleChannelChange(ch.idx, parseFloat(e.target.value))}
                  onDoubleClick={() => handleChannelChange(ch.idx, 0)}
                  className="absolute inset-0 w-full opacity-0 cursor-ew-resize"
                />
                <div
                  className="pointer-events-none absolute w-2.5 h-2.5 -translate-x-1/2 rounded-full bg-white shadow border border-black/40"
                  style={{ left: `${((chVal + 1) / 2) * 100}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ShadowHighlightPanel: React.FC = () => {
  const grade = useStudioStore((s) => s.activeGrade);
  const updateGrade = useStudioStore((s) => s.updateGrade);

  return (
    <div className="grid grid-cols-2 gap-2">
      <RgbSliderCard
        title="Shadows"
        rgb={grade.shadowsRgb}
        onChange={(next) => updateGrade((g) => ({ ...g, shadowsRgb: next }))}
      />
      <RgbSliderCard
        title="Highlights"
        rgb={grade.highlightsRgb}
        onChange={(next) => updateGrade((g) => ({ ...g, highlightsRgb: next }))}
      />
    </div>
  );
};
