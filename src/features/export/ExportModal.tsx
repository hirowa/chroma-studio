import React, { useState } from 'react';
import { Download, Images, Loader2 } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import type { ColorSpaceId } from '@/types/grade';

export type ImageExportFormat = 'jpg_small' | 'jpg_orig' | 'png_small' | 'png_orig' | 'png_archival' | 'tiff_orig' | 'tiff_print' | 'webp' | 'avif';

export type LutExportFormat =
  | 'cube'
  | 'xmp'
  | 'dctl'
  | 'spi3d'
  | 'txt'
  | 'png_strip'
  | 'png_grid'
  | 'png_hald';

export interface ImageExportRequest {
  fileName: string;
  presetId: ImageExportFormat;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/avif' | 'image/tiff';
  quality: number;
  scale: number;
  dpi: number;
  colorSpaceOverride: ColorSpaceId | 'preview';
}

export interface LutExportRequest {
  title: string;
  destination: string;
  format: LutExportFormat;
  size: 16 | 17 | 32 | 33 | 64 | 65;
  colorSpaceOverride: ColorSpaceId | 'preview';
}

interface ExportModalProps {
  open: boolean;
  initialTab?: 'single' | 'batch';
  onClose: () => void;
  onExportSingle: (req: ImageExportRequest) => Promise<void>;
  onExportBatch: (req: ImageExportRequest) => Promise<void>;
  onExportLut: (req: LutExportRequest) => Promise<void>;
}

const IMAGE_PRESETS: {
  id: ImageExportFormat;
  label: string;
  mimeType: ImageExportRequest['mimeType'];
  quality: number;
  scale: number;
  dpi: number;
  ext: string;
}[] = [
  { id: 'jpg_small', label: 'JPG (Small)', mimeType: 'image/jpeg', quality: 0.8, scale: 0.5, dpi: 72, ext: 'jpg' },
  { id: 'jpg_orig', label: 'JPG (Original)', mimeType: 'image/jpeg', quality: 0.96, scale: 1, dpi: 300, ext: 'jpg' },
  { id: 'png_small', label: 'PNG (Small)', mimeType: 'image/png', quality: 1, scale: 0.5, dpi: 72, ext: 'png' },
  { id: 'png_orig', label: 'PNG (Original)', mimeType: 'image/png', quality: 1, scale: 1, dpi: 300, ext: 'png' },
  { id: 'png_archival', label: 'PNG (Archival)', mimeType: 'image/png', quality: 1, scale: 1, dpi: 600, ext: 'png' },
  { id: 'tiff_orig', label: 'TIFF (Original)', mimeType: 'image/tiff', quality: 1, scale: 1, dpi: 300, ext: 'tif' },
  { id: 'tiff_print', label: 'TIFF (Print 300dpi)', mimeType: 'image/tiff', quality: 1, scale: 1, dpi: 300, ext: 'tif' },
  { id: 'webp', label: 'WebP (High)', mimeType: 'image/webp', quality: 0.92, scale: 1, dpi: 96, ext: 'webp' },
  { id: 'avif', label: 'AVIF (High)', mimeType: 'image/avif', quality: 0.9, scale: 1, dpi: 96, ext: 'avif' },
];

const LUT_GROUPS: { group: string; items: { label: string; format: LutExportFormat }[] }[] = [
  {
    group: '3D LUT for Applications',
    items: [
      { label: 'Adobe Lightroom (XMP)', format: 'xmp' },
      { label: 'Adobe Camera RAW (XMP)', format: 'xmp' },
      { label: 'Adobe Photoshop', format: 'cube' },
      { label: 'Adobe Premiere', format: 'cube' },
      { label: 'Adobe After Effects', format: 'cube' },
      { label: 'DaVinci Resolve (LUT)', format: 'cube' },
      { label: 'DaVinci Resolve (DCTL)', format: 'dctl' },
      { label: 'CapCut', format: 'cube' },
      { label: 'Avid', format: 'cube' },
      { label: 'Final Cut Pro', format: 'cube' },
      { label: 'Affinity Photo', format: 'cube' },
      { label: 'Darktable', format: 'cube' },
      { label: 'LumaFusion', format: 'cube' },
      { label: 'Nucoda', format: 'cube' },
      { label: 'OCIO spi3d', format: 'spi3d' },
      { label: 'eeColor (TXT)', format: 'txt' },
      { label: 'Cube Generic', format: 'cube' },
      { label: 'smallHD Monitor', format: 'cube' },
      { label: 'Canon CLUT', format: 'cube' },
      { label: 'Sony Camera', format: 'cube' },
      { label: 'LUMIX Lab App', format: 'cube' },
      { label: 'Panasonic Varicam', format: 'cube' },
    ],
  },
  {
    group: 'Social Media Apps',
    items: [
      { label: 'TikTok Effect House', format: 'cube' },
      { label: 'Meta Spark Studio', format: 'cube' },
      { label: 'Snapchat Lens Studio', format: 'cube' },
    ],
  },
  {
    group: '3D Engines',
    items: [
      { label: 'Unreal Engine 5', format: 'cube' },
      { label: 'Unreal Engine 4', format: 'cube' },
      { label: 'Unity', format: 'cube' },
      { label: 'Cinema4D Redshift', format: 'cube' },
    ],
  },
  {
    group: 'LUT PNG Textures',
    items: [
      { label: 'Cube Strip 2D', format: 'png_strip' },
      { label: 'Cube Grid 2D', format: 'png_grid' },
      { label: 'Hald CLUT 3D', format: 'png_hald' },
    ],
  },
];

const LUT_SIZES: (16 | 17 | 32 | 33 | 64 | 65)[] = [16, 17, 32, 33, 64, 65];

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  initialTab = 'single',
  onClose,
  onExportSingle,
  onExportBatch,
  onExportLut,
}) => {
  const images = useStudioStore((s) => s.images);
  const activeImageId = useStudioStore((s) => s.activeImageId);
  const activeImage = images.find((i) => i.id === activeImageId) ?? null;
  const checkedCount = images.filter((i) => i.selected).length;

  const [tab, setTab] = useState<'single' | 'batch'>(initialTab);
  const [fileName, setFileName] = useState(
    activeImage ? activeImage.name.replace(/\.[^.]+$/, '') : 'chroma-export',
  );
  const [presetId, setPresetId] = useState<ImageExportFormat>('png_orig');
  const [lutDestLabel, setLutDestLabel] = useState('Adobe Lightroom (XMP)');
  const [lutSize, setLutSize] = useState<16 | 17 | 32 | 33 | 64 | 65>(64);
  const [colorMgmt, setColorMgmt] = useState<ColorSpaceId | 'preview'>('preview');
  const [busy, setBusy] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  if (!open) return null;

  const fmt = IMAGE_PRESETS.find((f) => f.id === presetId) ?? IMAGE_PRESETS[3]!;
  const allLutItems = LUT_GROUPS.flatMap((g) => g.items);
  const lutDest = allLutItems.find((d) => d.label === lutDestLabel) ?? allLutItems[0]!;
  const resolvedName =
    (fileName.trim() || activeImage?.name.replace(/\.[^.]+$/, '') || 'chroma-export') +
    `.${fmt.ext}`;

  const handleSaveImage = async () => {
    setExportError(null);
    setBusy(true);
    try {
      const req: ImageExportRequest = {
        fileName: resolvedName,
        presetId: fmt.id,
        mimeType: fmt.mimeType,
        quality: fmt.quality,
        scale: fmt.scale,
        dpi: fmt.dpi,
        colorSpaceOverride: colorMgmt,
      };
      if (tab === 'batch') {
        await onExportBatch(req);
      } else {
        await onExportSingle(req);
      }
    } catch (err) {
      setExportError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLut = async () => {
    setExportError(null);
    setBusy(true);
    try {
      await onExportLut({
        title: fileName.trim() || activeImage?.name.replace(/\.[^.]+$/, '') || 'Chroma Studio LUT',
        destination: lutDest.label,
        format: lutDest.format,
        size: lutSize,
        colorSpaceOverride: colorMgmt,
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-studio-panel border border-studio-border shadow-2xl overflow-hidden text-xs"
      >
        {/* Top Modal Tabs */}
        <div className="flex items-center justify-between px-3 border-b border-studio-border bg-studio-bg/60">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setTab('single')}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-colors ${
                tab === 'single'
                  ? 'border-amber-500 text-studio-text bg-studio-panel'
                  : 'border-transparent text-studio-muted hover:text-studio-text'
              }`}
            >
              {activeImage && (
                <img
                  src={activeImage.url}
                  alt=""
                  className="w-5 h-5 rounded object-cover"
                />
              )}
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('batch')}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-colors ${
                tab === 'batch'
                  ? 'border-amber-500 text-studio-text bg-studio-panel'
                  : 'border-transparent text-studio-muted hover:text-studio-text'
              }`}
            >
              <Images className="w-4 h-4" />
              <span>Batch Export ({checkedCount})</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-studio-text hover:bg-studio-elevated"
          >
            Done
          </button>
        </div>

        {/* Body */}
        <div className="divide-y divide-studio-border">
          {/* Export Settings */}
          <div className="p-4 space-y-3">
            <h3 className="text-sm font-semibold text-studio-text">
              {tab === 'batch' ? `Batch Export Settings (${checkedCount} selected)` : 'Export Settings'}
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] text-studio-muted">
                  {tab === 'batch' ? 'Filename Prefix' : 'File Name'}
                </label>
                <input
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  placeholder="IMG-export"
                  className="w-full bg-studio-bg border border-studio-border rounded-lg px-3 py-2 text-xs text-studio-text focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] text-studio-muted">Settings</label>
                <select
                  value={presetId}
                  onChange={(e) => setPresetId(e.target.value as ImageExportFormat)}
                  className="w-full bg-studio-bg border border-studio-border rounded-lg px-3 py-2 text-xs text-studio-text focus:outline-none focus:border-amber-500"
                >
                  <optgroup label="Presets">
                    {IMAGE_PRESETS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={busy || (tab === 'single' ? !activeImage : checkedCount === 0)}
              onClick={handleSaveImage}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-zinc-100 hover:bg-white disabled:opacity-40 text-black font-semibold text-xs transition-colors"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {tab === 'batch'
                  ? `Batch Export ${checkedCount} Image${checkedCount === 1 ? '' : 's'}`
                  : 'Save Image As'}
              </span>
            </button>
          </div>

          {/* Export 3D LUT */}
          <div className="p-4 space-y-3">
            <h3 className="text-sm font-semibold text-studio-text">Export 3D LUT</h3>
            <p className="text-[11px] text-studio-muted leading-relaxed">
              3D LUTs allow you to apply the color you&apos;ve created here to videos, images, and
              renders across third-party apps and devices. Note that LUTs encode color transforms,{' '}
              <strong className="text-studio-text">but not</strong> effects like Grain or Halation.
            </p>

            <div className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-5 space-y-1">
                <label className="block text-[11px] text-studio-muted">Destination</label>
                <select
                  value={lutDestLabel}
                  onChange={(e) => setLutDestLabel(e.target.value)}
                  className="w-full bg-studio-bg border border-studio-border rounded-lg px-2.5 py-2 text-xs text-studio-text focus:outline-none focus:border-amber-500"
                >
                  {LUT_GROUPS.map((grp) => (
                    <optgroup key={grp.group} label={grp.group}>
                      {grp.items.map((d) => (
                        <option key={d.label} value={d.label}>
                          {d.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div className="col-span-3 space-y-1">
                <label className="block text-[11px] text-studio-muted">Size</label>
                <select
                  value={lutSize}
                  onChange={(e) =>
                    setLutSize(Number(e.target.value) as 16 | 17 | 32 | 33 | 64 | 65)
                  }
                  className="w-full bg-studio-bg border border-studio-border rounded-lg px-2.5 py-2 text-xs text-studio-text focus:outline-none focus:border-amber-500"
                >
                  {LUT_SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s}³
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-4">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSaveLut}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-full bg-zinc-100 hover:bg-white disabled:opacity-40 text-black font-semibold text-xs transition-colors"
                >
                  <span>Save LUT As</span>
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Color Management */}
          <div className="p-4 space-y-1.5">
            <label className="block text-[11px] text-studio-muted">Color Management</label>
            <select
              value={colorMgmt}
              onChange={(e) => setColorMgmt(e.target.value as ColorSpaceId | 'preview')}
              className="w-full bg-studio-bg border border-studio-border rounded-lg px-3 py-2 text-xs text-studio-text focus:outline-none focus:border-amber-500"
            >
              <option value="preview">Same as preview</option>
              <optgroup label="Photography">
                <option value="DisplayP3">Display P3</option>
                <option value="sRGB">sRGB / P3 D65</option>
                <option value="Rec709">Rec.709</option>
              </optgroup>
              <optgroup label="Color Grading">
                <option value="ACEScct">ACEScct</option>
                <option value="DaVinciWideGamut">DaVinci Wide Gamut Intermediate</option>
                <option value="LogC3">Arri Log-C v3</option>
                <option value="LogC4">Arri Log-C v4</option>
                <option value="REDLog3G10">RED LOG3G10 WideGamutRGB</option>
              </optgroup>
            </select>
          </div>

          {exportError && (
            <div className="px-4 py-2.5 bg-red-500/10 text-red-300 text-[11px]">
              {exportError}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
