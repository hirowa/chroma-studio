import React, { useRef, useState } from 'react';

interface XYPadProps {
  title: string;
  xLabel: string;
  yLabel: string;
  xValue: number;
  yValue: number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  defaultX?: number;
  defaultY?: number;
  gradientCss?: string;
  onChange: (x: number, y: number) => void;
}

export const XYPad: React.FC<XYPadProps> = ({
  title,
  xLabel,
  yLabel,
  xValue,
  yValue,
  xMin,
  xMax,
  yMin,
  yMax,
  defaultX = 0,
  defaultY = 0,
  gradientCss = 'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.06), rgba(14,14,17,0.95))',
  onChange,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const normX = Math.min(1, Math.max(0, (xValue - xMin) / Math.max(1e-5, xMax - xMin)));
  const normY = Math.min(1, Math.max(0, (yValue - yMin) / Math.max(1e-5, yMax - yMin)));

  const updateFromPointer = (clientX: number, clientY: number, shiftKey: boolean, altKey: boolean) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const rx = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const ry = Math.min(1, Math.max(0, 1 - (clientY - rect.top) / rect.height));
    const nextX = altKey ? xValue : Number((xMin + rx * (xMax - xMin)).toFixed(3));
    const nextY = shiftKey ? yValue : Number((yMin + ry * (yMax - yMin)).toFixed(3));
    onChange(nextX, nextY);
  };

  return (
    <div className="space-y-1.5 select-none">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-studio-text">{title}</span>
        <span className="font-mono text-[10px] text-studio-muted tabular-nums">
          {xLabel}: {xValue.toFixed(2)} · {yLabel}: {yValue.toFixed(2)}
        </span>
      </div>
      <div
        ref={padRef}
        onPointerDown={(e) => {
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromPointer(e.clientX, e.clientY, e.shiftKey, e.altKey);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          updateFromPointer(e.clientX, e.clientY, e.shiftKey, e.altKey);
        }}
        onPointerUp={() => setDragging(false)}
        onDoubleClick={() => onChange(defaultX, defaultY)}
        title="Drag to adjust · Shift=lock X · Alt=lock Y · Double-click=reset"
        style={{ background: gradientCss }}
        className="relative w-full h-28 rounded-lg border border-studio-border overflow-hidden cursor-crosshair touch-none"
      >
        {/* Center crosshairs */}
        <div className="absolute inset-y-0 left-1/2 w-px bg-white/10 pointer-events-none" />
        <div className="absolute inset-x-0 top-1/2 h-px bg-white/10 pointer-events-none" />

        {/* Axis labels */}
        <span className="absolute top-1 left-1.5 text-[9px] text-white/40 pointer-events-none">
          +{yLabel}
        </span>
        <span className="absolute bottom-1 right-1.5 text-[9px] text-white/40 pointer-events-none">
          +{xLabel}
        </span>

        {/* Control puck */}
        <div
          className="absolute w-3.5 h-3.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-amber-400 border-2 border-studio-bg shadow-[0_0_10px_rgba(245,158,11,0.7)] pointer-events-none"
          style={{
            left: `${normX * 100}%`,
            bottom: `${normY * 100}%`,
          }}
        />
      </div>
    </div>
  );
};
