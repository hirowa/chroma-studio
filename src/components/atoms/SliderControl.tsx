import React from 'react';

interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  unit?: string;
  onChange: (value: number) => void;
}

export const SliderControl: React.FC<SliderControlProps> = ({
  label,
  value,
  min,
  max,
  step = 0.01,
  defaultValue = 0,
  unit = '',
  onChange,
}) => {
  const pct = ((value - min) / Math.max(1e-5, max - min)) * 100;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span
          className="text-studio-muted hover:text-studio-text cursor-pointer select-none"
          title="Double-click to reset"
          onDoubleClick={() => onChange(defaultValue)}
        >
          {label}
        </span>
        <span className="font-mono text-[11px] text-studio-text tabular-nums">
          {value.toFixed(step >= 1 ? 0 : 2)}
          {unit}
        </span>
      </div>
      <div className="relative flex items-center h-4">
        <div className="w-full h-1 rounded-full bg-studio-elevated overflow-hidden">
          <div
            className="h-full bg-amber-500/80"
            style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
          />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          onDoubleClick={() => onChange(defaultValue)}
          className="absolute inset-0 w-full opacity-0 cursor-ew-resize"
        />
      </div>
    </div>
  );
};
