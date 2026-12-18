import React from 'react';
import { RotaryKnob } from '@/components/atoms/RotaryKnob';
import { SliderControl } from '@/components/atoms/SliderControl';

interface FxSliderSpec {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  unit?: string;
  onChange: (value: number) => void;
}

interface FxCardProps {
  knobLabel: string;
  knobValue: number;
  knobMin: number;
  knobMax: number;
  knobDefault?: number;
  knobAccent?: string;
  onKnobChange: (value: number) => void;
  sliders: FxSliderSpec[];
}

export const FxCard: React.FC<FxCardProps> = ({
  knobLabel,
  knobValue,
  knobMin,
  knobMax,
  knobDefault = 0,
  knobAccent = '#f59e0b',
  onKnobChange,
  sliders,
}) => {
  return (
    <div className="p-2.5 rounded-lg bg-studio-bg/60 border border-studio-border/60 flex items-center gap-3">
      <div className="shrink-0">
        <RotaryKnob
          label={knobLabel}
          value={knobValue}
          min={knobMin}
          max={knobMax}
          defaultValue={knobDefault}
          size={78}
          accentColor={knobAccent}
          onChange={onKnobChange}
        />
      </div>
      <div className="flex-1 min-w-0 space-y-2">
        {sliders.map((s) => (
          <SliderControl
            key={s.label}
            label={s.label}
            value={s.value}
            min={s.min}
            max={s.max}
            step={s.step}
            defaultValue={s.defaultValue}
            unit={s.unit}
            onChange={s.onChange}
          />
        ))}
      </div>
    </div>
  );
};
