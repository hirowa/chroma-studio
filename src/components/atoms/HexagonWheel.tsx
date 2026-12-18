import React, { useRef, useState } from 'react';
import type { HueVectorAdjustment } from '@/types/grade';

interface HexagonWheelProps {
  title: string;
  vectors: HueVectorAdjustment[];
  selectedIdx: number;
  onSelect: (idx: number) => void;
  onChange: (idx: number, next: HueVectorAdjustment) => void;
}

const BASE_COLORS = ['#ef4444', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#ec4899'];

export const HexagonWheel: React.FC<HexagonWheelProps> = ({
  title,
  vectors,
  selectedIdx,
  onSelect,
  onChange,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const getCoords = (v: HueVectorAdjustment) => {
    const angleDeg = v.hueCenter + v.hueShift;
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    const r = Math.min(42, Math.max(10, 26 + v.saturation * 16));
    return {
      x: 50 + Math.cos(rad) * r,
      y: 50 + Math.sin(rad) * r,
    };
  };

  const handleMove = (clientX: number, clientY: number) => {
    if (dragIdx === null || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const normR = Math.min(1, Math.hypot(dx, dy) / (rect.width * 0.44));
    let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (deg < 0) deg += 360;

    const current = vectors[dragIdx];
    if (!current) return;
    let shift = ((deg - current.hueCenter + 540) % 360) - 180;
    shift = Math.min(30, Math.max(-30, shift));
    const sat = Math.min(1, Math.max(-1, (normR - 0.55) * 2.2));

    onChange(dragIdx, {
      ...current,
      hueShift: Math.round(shift),
      saturation: Number(sat.toFixed(2)),
    });
  };

  const active = vectors[selectedIdx] ?? vectors[0];
  const points = vectors.map(getCoords);
  const polygonStr = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="flex flex-col items-center gap-2 select-none">
      <div className="px-2.5 py-1 rounded-full bg-studio-bg border border-studio-border/80 text-[10px] font-mono text-studio-text">
        <span className="text-studio-muted mr-1">{title}</span>
        {active && (
          <span>
            H:{active.hueShift > 0 ? `+${active.hueShift}` : active.hueShift}° S:
            {Math.round((1 + active.saturation) * 100)}%
          </span>
        )}
      </div>

      <div
        className="relative w-28 h-28 rounded-full p-[2px]"
        style={{
          background:
            'conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #ec4899, #ef4444)',
        }}
      >
        <svg
          ref={svgRef}
          viewBox="0 0 100 100"
          onPointerMove={(e) => handleMove(e.clientX, e.clientY)}
          onPointerUp={() => setDragIdx(null)}
          className="w-full h-full rounded-full bg-[#16161b] touch-none"
        >
          <polygon
            points={polygonStr}
            fill="rgba(255,255,255,0.03)"
            stroke="rgba(255,255,255,0.2)"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
          {points.map((pt, i) => (
            <line
              key={`spoke-${i}`}
              x1={50}
              y1={50}
              x2={pt.x}
              y2={pt.y}
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="0.8"
              strokeDasharray="2 2"
            />
          ))}
          {points.map((pt, i) => {
            const isSel = i === selectedIdx;
            return (
              <circle
                key={`node-${i}`}
                cx={pt.x}
                cy={pt.y}
                r={isSel ? 5.5 : 4.2}
                fill={BASE_COLORS[i] ?? '#fff'}
                stroke={isSel ? '#ffffff' : '#141417'}
                strokeWidth={isSel ? 1.8 : 1}
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelect(i);
                  setDragIdx(i);
                  svgRef.current?.setPointerCapture(e.pointerId);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  const cur = vectors[i];
                  if (cur) {
                    onChange(i, { ...cur, hueShift: 0, saturation: 0, density: 0 });
                  }
                }}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
};
