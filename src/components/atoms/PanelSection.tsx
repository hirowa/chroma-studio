import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Info, RotateCcw } from 'lucide-react';

interface PanelSectionProps {
  title: string;
  tooltip?: string;
  defaultOpen?: boolean;
  onReset?: () => void;
  children: React.ReactNode;
}

export const PanelSection: React.FC<PanelSectionProps> = ({
  title,
  tooltip,
  defaultOpen = true,
  onReset,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-studio-border/70">
      <div className="flex items-center justify-between px-3 py-2 bg-studio-panel/60">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-studio-text/90 hover:text-amber-400 transition-colors"
          >
            {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            {title}
          </button>
          {tooltip && (
            <span
              title={tooltip}
              className="text-studio-muted hover:text-amber-400 cursor-help inline-flex items-center"
            >
              <Info className="w-3 h-3" />
            </span>
          )}
        </div>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            title={`Reset ${title}`}
            className="p-1 rounded text-studio-muted hover:text-studio-text hover:bg-studio-elevated transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        )}
      </div>
      {open && <div className="px-3 py-2.5 space-y-2.5">{children}</div>}
    </div>
  );
};
