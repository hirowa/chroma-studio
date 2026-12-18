import React, { useMemo, useRef, useState } from 'react';
import { Info, RotateCcw } from 'lucide-react';
import { buildSplineLut256 } from '@/features/color-engine/spline';
import type { SplinePoint } from '@/types/grade';

interface HorizontalCurveEditorProps {
  label: string;
  tooltip?: string;
  points: SplinePoint[];
  rainbowTrack?: boolean;
  strokeColor?: string;
  onChange: (points: SplinePoint[]) => void;
}

export const HorizontalCurveEditor: React.FC<HorizontalCurveEditorProps> = ({
  label,
  tooltip,
  points,
  rainbowTrack = false,
  strokeColor = '#e4e4e7',
  onChange,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [mode, setMode] = useState<'Cubic' | 'Linear' | 'Bezier'>('Cubic');

  const pathD = useMemo(() => {
    if (mode === 'Linear') {
      const sorted = [...points].sort((a, b) => a.x - b.x);
      return sorted
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${(p.x * 220).toFixed(1)} ${((1 - p.y) * 120).toFixed(1)}`)
        .join(' ');
    }
    const lut = buildSplineLut256(points);
    const cmds: string[] = [];
    for (let i = 0; i < 256; i += 4) {
      const x = (i / 255) * 220;
      const y = 120 - ((lut[i] ?? 128) / 255) * 120;
      cmds.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    const lastY = 120 - ((lut[255] ?? 128) / 255) * 120;
    cmds.push(`L 220 ${lastY.toFixed(1)}`);
    return cmds.join(' ');
  }, [points, mode]);

  const toNormalized = (clientX: number, clientY: number): SplinePoint => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0.5, y: 0.5 };
    const x = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, 1 - (clientY - rect.top) / rect.height));
    return { x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) };
  };

  const resetNeutral = () => {
    onChange([
      { x: 0, y: 0.5 },
      { x: 0.25, y: 0.5 },
      { x: 0.5, y: 0.5 },
      { x: 0.75, y: 0.5 },
      { x: 1, y: 0.5 },
    ]);
  };

  return (
    <div className="space-y-1.5 select-none">
      <div className="flex items-center gap-1.5 text-[11px]">
        <span className="font-medium text-studio-text">{label}</span>
        {tooltip && (
          <span
            title={tooltip}
            className="text-studio-muted hover:text-amber-400 cursor-help inline-flex items-center"
          >
            <Info className="w-3 h-3" />
          </span>
        )}
      </div>

      <div className="flex items-stretch gap-1.5">
        {/* Left Tick Ruler */}
        <div className="w-3 flex flex-col justify-between py-2">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div
              key={idx}
              className={`h-px ${idx === 4 ? 'w-3 bg-white/80' : 'w-2 bg-white/20'}`}
            />
          ))}
        </div>

        {/* Curve Canvas */}
        <svg
          ref={svgRef}
          viewBox="0 0 220 120"
          onPointerDown={(e) => {
            if ((e.target as Element).tagName === 'circle') return;
            const pt = toNormalized(e.clientX, e.clientY);
            const next = [...points, pt].sort((a, b) => a.x - b.x);
            const idx = next.findIndex((p) => p.x === pt.x && p.y === pt.y);
            onChange(next);
            setDragIndex(idx);
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (dragIndex === null) return;
            const pt = toNormalized(e.clientX, e.clientY);
            onChange(points.map((p, idx) => (idx === dragIndex ? pt : p)));
          }}
          onPointerUp={() => {
            if (dragIndex !== null) {
              setDragIndex(null);
              onChange([...points].sort((a, b) => a.x - b.x));
            }
          }}
          className="flex-1 h-[120px] bg-[#141418] rounded-lg border border-studio-border cursor-crosshair touch-none"
        >
          <defs>
            <linearGradient id="hueSpectrum" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="20%" stopColor="#eab308" />
              <stop offset="40%" stopColor="#22c55e" />
              <stop offset="60%" stopColor="#06b6d4" />
              <stop offset="80%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#ec4899" />
            </linearGradient>
          </defs>

          {/* Dot grid */}
          {[24, 48, 72, 96].map((y) =>
            [22, 44, 66, 88, 110, 132, 154, 176, 198].map((x) => (
              <circle
                key={`${x}-${y}`}
                cx={x}
                cy={y}
                r={0.8}
                fill="rgba(255,255,255,0.14)"
              />
            )),
          )}

          {/* Neutral center baseline */}
          <line
            x1={0}
            y1={60}
            x2={220}
            y2={60}
            stroke="rgba(255,255,255,0.14)"
            strokeDasharray="2 3"
          />

          <path
            d={pathD}
            fill="none"
            stroke={rainbowTrack ? 'url(#hueSpectrum)' : strokeColor}
            strokeWidth={2.2}
          />

          {points.map((pt, idx) => (
            <circle
              key={`${idx}-${pt.x}`}
              cx={pt.x * 220}
              cy={(1 - pt.y) * 120}
              r={4.5}
              fill="#f4f4f5"
              stroke="#141418"
              strokeWidth={1.5}
              className="cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => {
                e.stopPropagation();
                setDragIndex(idx);
                svgRef.current?.setPointerCapture(e.pointerId);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (points.length <= 2) return;
                onChange(points.filter((_, i) => i !== idx));
              }}
            />
          ))}
        </svg>

        {/* Right Rail: Points, Mode, Reset */}
        <div className="w-10 flex flex-col items-center justify-between py-1 text-[9px] text-studio-muted">
          <div className="text-center">
            <div className="text-xs font-semibold text-studio-text">{points.length}</div>
            <div>Points</div>
          </div>
          <button
            type="button"
            onClick={() =>
              setMode((m) => (m === 'Cubic' ? 'Linear' : m === 'Linear' ? 'Bezier' : 'Cubic'))
            }
            className="text-center hover:text-amber-400 transition-colors"
            title="Cycle curve interpolation mode"
          >
            <div className="text-[10px] font-medium text-studio-text">{mode}</div>
          </button>
          <button
            type="button"
            onClick={resetNeutral}
            className="flex flex-col items-center gap-0.5 hover:text-amber-400 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
};
