import React, { useRef, useState } from 'react';

interface ColorWheelProps {
  title: string;
  hueDeg: number; // 0..360
  amount: number; // 0..1
  icon?: React.ReactNode;
  onChange: (hueDeg: number, amount: number) => void;
}

export const ColorWheel: React.FC<ColorWheelProps> = ({
  title,
  hueDeg,
  amount,
  icon,
  onChange,
}) => {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const updateFromPointer = (clientX: number, clientY: number) => {
    const rect = wheelRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const maxR = rect.width / 2;
    const dist = Math.min(1, Math.hypot(dx, dy) / maxR);
    // 0 deg at top (12 o'clock), clockwise
    let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    onChange(Math.round(deg), Number(dist.toFixed(2)));
  };

  const rad = ((hueDeg - 90) * Math.PI) / 180;
  const px = 50 + Math.cos(rad) * amount * 46;
  const py = 50 + Math.sin(rad) * amount * 46;

  return (
    <div className="flex flex-col items-center gap-2 select-none">
      {/* Pill Readout */}
      <div className="px-2.5 py-1 rounded-full bg-studio-bg border border-studio-border/80 flex items-center gap-1.5 text-[10px] font-mono text-studio-text">
        {icon}
        <span className="text-studio-muted">{title}</span>
        <span>
          H:{Math.round(hueDeg)}° S:{Math.round(amount * 100)}%
        </span>
      </div>

      {/* Circular Wheel */}
      <div
        ref={wheelRef}
        onPointerDown={(e) => {
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerUp={() => setDragging(false)}
        onDoubleClick={() => onChange(hueDeg, 0)}
        title={`${title} Wheel (Double-click to reset)`}
        className="relative w-28 h-28 rounded-full border-2 border-studio-border shadow-inner cursor-crosshair touch-none overflow-hidden"
        style={{
          background:
            'radial-gradient(circle, #1b1b20 0%, rgba(27,27,32,0.55) 45%, transparent 100%), conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #ec4899, #ef4444)',
        }}
      >
        <div
          className="absolute w-3 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white border-2 border-studio-bg shadow-md pointer-events-none"
          style={{ left: `${px}%`, top: `${py}%` }}
        />
      </div>
    </div>
  );
};
