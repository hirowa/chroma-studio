import React, { useRef, useState } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  unit?: string;
  size?: number;
  accentColor?: string;
  onChange: (value: number) => void;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  defaultValue = 0,
  unit = '',
  size = 54,
  accentColor = '#f59e0b',
  onChange,
}) => {
  const [dragging, setDragging] = useState(false);
  const startYRef = useRef(0);
  const startValRef = useRef(value);

  const norm = Math.min(1, Math.max(0, (value - min) / Math.max(1e-5, max - min)));
  const startAngle = -135;
  const endAngle = 135;
  const angleDeg = startAngle + norm * (endAngle - startAngle);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(true);
    startYRef.current = e.clientY;
    startValRef.current = value;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const sensitivity = e.shiftKey ? 450 : 140;
    const delta = (startYRef.current - e.clientY) / sensitivity;
    const next = Math.min(max, Math.max(min, startValRef.current + delta * (max - min)));
    onChange(Number(next.toFixed(3)));
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  const r = 21;
  const cx = 28;
  const cy = 28;
  const polarToCartesian = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  const arcStart = polarToCartesian(startAngle);
  const arcEnd = polarToCartesian(angleDeg);
  const largeArc = angleDeg - startAngle > 180 ? 1 : 0;

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={() => onChange(defaultValue)}
        title={`${label}: ${value.toFixed(2)}${unit} (Drag up/down · Shift=fine · Double-click=reset)`}
        style={{ width: size, height: size }}
        className="relative cursor-ns-resize touch-none"
      >
        <svg viewBox="0 0 56 56" className="w-full h-full drop-shadow">
          {/* Outer track */}
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="#18181d"
            stroke="#2e2e38"
            strokeWidth={3}
          />
          {/* Active arc */}
          {norm > 0.005 && (
            <path
              d={`M ${arcStart.x} ${arcStart.y} A ${r} ${r} 0 ${largeArc} 1 ${arcEnd.x} ${arcEnd.y}`}
              fill="none"
              stroke={accentColor}
              strokeWidth={3}
              strokeLinecap="round"
            />
          )}
          {/* Inner metallic dial */}
          <circle
            cx={cx}
            cy={cy}
            r={15}
            fill="url(#knobGrad)"
            stroke="#3a3a46"
            strokeWidth={1}
          />
          <defs>
            <radialGradient id="knobGrad" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#3c3c47" />
              <stop offset="100%" stopColor="#1b1b20" />
            </radialGradient>
          </defs>
          {/* Indicator notch */}
          <g transform={`rotate(${angleDeg} ${cx} ${cy})`}>
            <line
              x1={cx}
              y1={cy - 5}
              x2={cx}
              y2={cy - 13}
              stroke={accentColor}
              strokeWidth={2}
              strokeLinecap="round"
            />
          </g>
        </svg>
      </div>
      <span className="text-[10px] text-studio-muted text-center leading-tight">
        {label}
      </span>
      <span className="text-[10px] font-mono text-studio-text/90 tabular-nums">
        {value.toFixed(max > 10 ? 0 : 2)}
        {unit}
      </span>
    </div>
  );
};
