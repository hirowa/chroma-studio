import React, { useRef } from 'react';
import {
  ClipboardCopy,
  ClipboardPaste,
  Columns2,
  Download,
  Eye,
  EyeOff,
  PanelLeftClose,
  PanelLeftOpen,
  Redo2,
  RotateCcw,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { parseCubeLut } from '@/features/color-engine/cubeLut';
import { useStudioStore } from '@/store/useStudioStore';

interface TopToolbarProps {
  leftSidebarOpen: boolean;
  onToggleLeftSidebar: () => void;
  onOpenExport: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  leftSidebarOpen,
  onToggleLeftSidebar,
  onOpenExport,
}) => {
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const historyIndex = useStudioStore((s) => s.historyIndex);
  const historyLen = useStudioStore((s) => s.history.length);
  const copyGrade = useStudioStore((s) => s.copyGrade);
  const pasteGrade = useStudioStore((s) => s.pasteGrade);
  const clipboardGrade = useStudioStore((s) => s.clipboardGrade);
  const resetGrade = useStudioStore((s) => s.resetGrade);
  const bypass = useStudioStore((s) => s.bypass);
  const setBypass = useStudioStore((s) => s.setBypass);
  const splitEnabled = useStudioStore((s) => s.splitEnabled);
  const setSplitEnabled = useStudioStore((s) => s.setSplitEnabled);
  const zoom = useStudioStore((s) => s.zoom);
  const setZoom = useStudioStore((s) => s.setZoom);
  const setActiveLut = useStudioStore((s) => s.setActiveLut);

  const lutInputRef = useRef<HTMLInputElement | null>(null);

  const handleImportCube = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCubeLut(text, file.name.replace(/\.cube$/i, ''));
      setActiveLut(parsed);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to parse .cube LUT');
    }
    e.target.value = '';
  };

  return (
    <header className="h-11 shrink-0 bg-studio-panel border-b border-studio-border px-3 flex items-center justify-between gap-3">
      {/* Brand + Sidebar Toggle */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleLeftSidebar}
          title={leftSidebarOpen ? 'Collapse Left Sidebar' : 'Expand Left Sidebar'}
          className="p-1.5 rounded hover:bg-studio-elevated text-studio-muted hover:text-studio-text transition-colors"
        >
          {leftSidebarOpen ? (
            <PanelLeftClose className="w-4 h-4" />
          ) : (
            <PanelLeftOpen className="w-4 h-4" />
          )}
        </button>
        <div className="w-6 h-6 rounded bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center text-black font-black text-xs">
          C
        </div>
        <span className="text-sm font-bold tracking-tight text-studio-text">
          Chroma Studio
        </span>
      </div>

      {/* Center Grade & View Controls */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={historyIndex <= 0}
          onClick={undo}
          title="Undo"
          className="p-1.5 rounded hover:bg-studio-elevated disabled:opacity-35 text-studio-text"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={historyIndex >= historyLen - 1}
          onClick={redo}
          title="Redo"
          className="p-1.5 rounded hover:bg-studio-elevated disabled:opacity-35 text-studio-text"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <div className="w-px h-4 bg-studio-border mx-1" />

        <button
          type="button"
          onClick={copyGrade}
          title="Copy Grade"
          className="p-1.5 rounded hover:bg-studio-elevated text-studio-text"
        >
          <ClipboardCopy className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={!clipboardGrade}
          onClick={pasteGrade}
          title="Paste Grade"
          className="p-1.5 rounded hover:bg-studio-elevated disabled:opacity-35 text-studio-text"
        >
          <ClipboardPaste className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={resetGrade}
          title="Reset All Adjustments"
          className="p-1.5 rounded hover:bg-studio-elevated text-studio-text"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <div className="w-px h-4 bg-studio-border mx-1" />

        <button
          type="button"
          onClick={() => setSplitEnabled(!splitEnabled)}
          title="Split-Screen A/B Compare"
          className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
            splitEnabled
              ? 'bg-amber-500 text-black'
              : 'bg-studio-elevated text-studio-text hover:bg-studio-border'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5" />
          <span>Split</span>
        </button>

        <button
          type="button"
          onClick={() => setBypass(!bypass)}
          title="Bypass Grade (Original)"
          className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
            bypass
              ? 'bg-amber-500 text-black'
              : 'bg-studio-elevated text-studio-text hover:bg-studio-border'
          }`}
        >
          {bypass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          <span>Bypass</span>
        </button>

        <div className="w-px h-4 bg-studio-border mx-1" />

        <button
          type="button"
          onClick={() => setZoom(zoom - 0.25)}
          title="Zoom Out"
          className="p-1.5 rounded hover:bg-studio-elevated text-studio-text"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <span className="text-[11px] font-mono w-10 text-center text-studio-muted">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom(zoom + 0.25)}
          title="Zoom In"
          className="p-1.5 rounded hover:bg-studio-elevated text-studio-text"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
      </div>

      {/* Right LUT & Export Actions */}
      <div className="flex items-center gap-1.5">
        <input
          ref={lutInputRef}
          type="file"
          accept=".cube"
          onChange={handleImportCube}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => lutInputRef.current?.click()}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-studio-elevated hover:bg-studio-border text-xs font-medium text-studio-text transition-colors"
        >
          <Upload className="w-3.5 h-3.5 text-amber-400" />
          <span>Import .cube</span>
        </button>
        <button
          type="button"
          onClick={onOpenExport}
          className="flex items-center gap-1.5 px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-black text-xs font-semibold transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
};
