import React, { useMemo, useRef, useState } from 'react';
import { buildSplineLut256 } from '@/features/color-engine/spline';
import type { SplinePoint } from '@/types/grade';

interface CurveEditorProps {
  label: string;
  strokeColor: string;
  points: SplinePoint[];
  onChange: (points: SplinePoint[]) => void;
}

export const CurveEditor: React.FC<CurveEditorProps> = ({
  label,
  strokeColor,
  points,
  onChange,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const pathD = useMemo(() => {
    const lut = buildSplineLut256(points);
    const cmds: string[] = [];
    for (let i = 0; i < 256; i += 4) {
      const x = (i / 255) * 200;
      const y = 200 - ((lut[i] ?? 0) / 255) * 200;
      cmds.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    const lastY = 200 - ((lut[255] ?? 255) / 255) * 200;
    cmds.push(`L 200 ${lastY.toFixed(1)}`);
    return cmds.join(' ');
  }, [points]);

  const toNormalized = (clientX: number, clientY: number): SplinePoint => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0.5, y: 0.5 };
    const x = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, 1 - (clientY - rect.top) / rect.height));
    return { x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) };
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).tagName === 'circle') return;
    const pt = toNormalized(e.clientX, e.clientY);
    const next = [...points, pt].sort((a, b) => a.x - b.x);
    const idx = next.findIndex((p) => p.x === pt.x && p.y === pt.y);
    onChange(next);
    setDragIndex(idx);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragIndex === null) return;
    const pt = toNormalized(e.clientX, e.clientY);
    const next = points.map((p, idx) => (idx === dragIndex ? pt : p));
    onChange(next);
  };

  const handlePointerUp = () => {
    if (dragIndex !== null) {
      setDragIndex(null);
      onChange([...points].sort((a, b) => a.x - b.x));
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-studio-muted">{label}</span>
        <button
          type="button"
          onClick={() =>
            onChange([
              { x: 0, y: 0 },
              { x: 1, y: 1 },
            ])
          }
          className="text-[10px] text-studio-muted hover:text-amber-400"
        >
          Reset
        </button>
      </div>
      <svg
        ref={svgRef}
        viewBox="0 0 200 200"
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="w-full aspect-square bg-[#0e0e11] rounded border border-studio-border cursor-crosshair select-none touch-none"
      >
        {[50, 100, 150].map((g) => (
          <g key={g} stroke="rgba(255,255,255,0.06)" strokeWidth="1">
            <line x1={g} y1={0} x2={g} y2={200} />
            <line x1={0} y1={g} x2={200} y2={g} />
          </g>
        ))}
        <line x1={0} y1={200} x2={200} y2={0} stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
        <path d={pathD} fill="none" stroke={strokeColor} strokeWidth="2" />
        {points.map((pt, idx) => (
          <circle
            key={`${idx}-${pt.x}`}
            cx={pt.x * 200}
            cy={(1 - pt.y) * 200}
            r={5}
            fill={strokeColor}
            stroke="#141417"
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
      <p className="text-[10px] text-studio-muted">
        Click to add point · Drag to shape · Double-click point to delete
      </p>
    </div>
  );
};
