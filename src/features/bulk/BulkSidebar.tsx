import React, { useRef, useState } from 'react';
import {
  CheckSquare,
  CopyCheck,
  FolderOutput,
  ImagePlus,
  Loader2,
  Square,
  Trash2,
} from 'lucide-react';
import { ScopesPanel } from '@/features/scopes/ScopesPanel';
import { useStudioStore } from '@/store/useStudioStore';

interface BulkSidebarProps {
  scopePixels: Uint8ClampedArray | null;
  scopeWidth: number;
  scopeHeight: number;
  onImportFiles: (files: FileList) => void;
  onBatchExport: () => Promise<void>;
}

export const BulkSidebar: React.FC<BulkSidebarProps> = ({
  scopePixels,
  scopeWidth,
  scopeHeight,
  onImportFiles,
  onBatchExport,
}) => {
  const images = useStudioStore((s) => s.images);
  const activeImageId = useStudioStore((s) => s.activeImageId);
  const selectActiveImage = useStudioStore((s) => s.selectActiveImage);
  const toggleImageChecked = useStudioStore((s) => s.toggleImageChecked);
  const selectAllImages = useStudioStore((s) => s.selectAllImages);
  const removeImage = useStudioStore((s) => s.removeImage);
  const applyActiveGradeToChecked = useStudioStore((s) => s.applyActiveGradeToChecked);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [bulkStatus, setBulkStatus] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const selectedCount = images.filter((i) => i.selected).length;
  const allChecked = images.length > 0 && selectedCount === images.length;

  const handleApplyBulk = () => {
    const count = applyActiveGradeToChecked();
    setBulkStatus(`Applied grade to ${count} photo${count === 1 ? '' : 's'}.`);
    setTimeout(() => setBulkStatus(null), 2500);
  };

  const handleExportBulk = async () => {
    setExporting(true);
    try {
      await onBatchExport();
    } finally {
      setExporting(false);
    }
  };

  return (
    <aside className="w-[260px] shrink-0 bg-studio-panel border-r border-studio-border flex flex-col h-full">
      {/* Header & Import */}
      <div className="p-2.5 border-b border-studio-border space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-studio-text">
            Batch Queue ({images.length})
          </span>
          {images.length > 0 && (
            <button
              type="button"
              onClick={() => selectAllImages(!allChecked)}
              className="text-[10px] text-amber-400 hover:underline flex items-center gap-1"
            >
              {allChecked ? <CheckSquare className="w-3 h-3" /> : <Square className="w-3 h-3" />}
              {allChecked ? 'Unselect All' : 'Select All'}
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onImportFiles(e.target.files);
            }
            e.target.value = '';
          }}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded bg-amber-500 hover:bg-amber-400 text-black font-semibold text-xs transition-colors"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>Import Photos (Bulk)</span>
        </button>

        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={handleApplyBulk}
              title="Apply current grade to all checked photos"
              className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-studio-elevated hover:bg-studio-border disabled:opacity-40 text-[11px] font-medium text-studio-text transition-colors"
            >
              <CopyCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>Sync ({selectedCount})</span>
            </button>
            <button
              type="button"
              disabled={selectedCount === 0 || exporting}
              onClick={handleExportBulk}
              title="Batch export checked photos"
              className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-studio-elevated hover:bg-studio-border disabled:opacity-40 text-[11px] font-medium text-studio-text transition-colors"
            >
              {exporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              ) : (
                <FolderOutput className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span>Export ({selectedCount})</span>
            </button>
          </div>
        )}

        {bulkStatus && (
          <div className="text-[11px] text-emerald-400 text-center">{bulkStatus}</div>
        )}
      </div>

      {/* Image List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {images.map((img) => {
          const isActive = img.id === activeImageId;
          return (
            <div
              key={img.id}
              onClick={() => selectActiveImage(img.id)}
              className={`group flex items-center gap-2 p-1.5 rounded-lg cursor-pointer border transition-colors ${
                isActive
                  ? 'bg-studio-elevated border-amber-500/70'
                  : 'bg-studio-bg/50 border-transparent hover:border-studio-border'
              }`}
            >
              <input
                type="checkbox"
                checked={img.selected}
                onClick={(e) => e.stopPropagation()}
                onChange={() => toggleImageChecked(img.id)}
                className="accent-amber-500 shrink-0"
              />
              <img
                src={img.url}
                alt={img.name}
                className="w-10 h-10 object-cover rounded bg-black shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-medium text-studio-text truncate">
                  {img.name}
                </div>
                <div className="text-[10px] text-studio-muted">
                  {img.width}×{img.height}
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeImage(img.id);
                }}
                className="opacity-0 group-hover:opacity-100 p-1 text-studio-muted hover:text-red-400 transition-opacity"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Real-Time Scopes */}
      <ScopesPanel
        pixels={scopePixels}
        pixelWidth={scopeWidth}
        pixelHeight={scopeHeight}
      />
    </aside>
  );
};
