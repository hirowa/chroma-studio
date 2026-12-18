import React, { useCallback, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { open as openDialog, save as saveDialog } from '@tauri-apps/plugin-dialog';
import { BulkSidebar } from '@/features/bulk/BulkSidebar';
import type { MatchReferenceItem } from '@/features/color-engine/ColorMatchPanel';
import { serializeCubeLut } from '@/features/color-engine/cubeLut';
import {
  ExportModal,
  type ImageExportRequest,
  type LutExportRequest,
} from '@/features/export/ExportModal';
import {
  encodeRgbTiff,
  renderLutPngBlob,
  serializeEeColorTxt,
  serializeResolveDctl,
  serializeSpi3d,
} from '@/features/export/exportEncoders';
import { GradingSidebar } from '@/features/grading-panels/GradingSidebar';
import { loadBundledMatchRefs } from '@/features/presets/bundledAssets';
import { TopToolbar } from '@/features/toolbar/TopToolbar';
import { ViewportCanvas, type ViewportHandle } from '@/features/viewport/ViewportCanvas';
import { useStudioStore } from '@/store/useStudioStore';

function loadImageDimensions(
  url: string,
): Promise<{ width: number; height: number; element: HTMLImageElement }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight, element: img });
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = url;
  });
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const App: React.FC = () => {
  const viewportRef = useRef<ViewportHandle | null>(null);
  const [scopePixels, setScopePixels] = useState<Uint8ClampedArray | null>(null);
  const [scopeSize, setScopeSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [toast, setToast] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportTab, setExportTab] = useState<'single' | 'batch'>('single');
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true);

  const bundledMatchRefs = useMemo<MatchReferenceItem[]>(() => loadBundledMatchRefs(), []);
  const addImages = useStudioStore((s) => s.addImages);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handlePixelsUpdated = useCallback(
    (pixels: Uint8ClampedArray, w: number, h: number) => {
      setScopePixels(pixels);
      setScopeSize({ w, h });
    },
    [],
  );

  const handleImportFiles = useCallback(
    async (files: FileList) => {
      const created: { id: string; name: string; url: string; width: number; height: number }[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const url = URL.createObjectURL(file);
        try {
          const { width, height } = await loadImageDimensions(url);
          created.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name,
            url,
            width,
            height,
          });
        } catch {
          URL.revokeObjectURL(url);
        }
      }
      if (created.length > 0) {
        addImages(created);
      }
    },
    [addImages],
  );

  const handleExportCubeLut = useCallback(
    async (req: LutExportRequest) => {
      const { activeGrade } = useStudioStore.getState();
      const gradeToBake =
        req.colorSpaceOverride === 'preview'
          ? activeGrade
          : { ...activeGrade, targetColorSpace: req.colorSpaceOverride };

      let fileContent = '';
      let ext = 'cube';
      if (req.format === 'xmp') {
        ext = 'xmp';
        const g = gradeToBake;
        fileContent = `<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
   xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/"
   crs:PresetType="Normal"
   crs:Name="${req.title.replace(/"/g, "'")}"
   crs:Exposure2012="${g.exposure.toFixed(2)}"
   crs:Contrast2012="${Math.round(g.contrast * 100)}"
   crs:Highlights2012="${Math.round(g.highlights * 100)}"
   crs:Shadows2012="${Math.round(g.shadows * 100)}"
   crs:Whites2012="${Math.round(g.whites * 100)}"
   crs:Blacks2012="${Math.round(g.blacks * 100)}"
   crs:IncrementalTemperature="${Math.round(g.temperature * 100)}"
   crs:IncrementalTint="${Math.round(g.tint * 100)}"
   crs:Vibrance="${Math.round(g.vibrance * 100)}"
   crs:Saturation="${Math.round(g.saturation * 100)}"
   crs:SplitToningShadowHue="${Math.round(g.splitTone.shadowHue)}"
   crs:SplitToningShadowSaturation="${Math.round(g.splitTone.shadowAmount * 100)}"
   crs:SplitToningHighlightHue="${Math.round(g.splitTone.highlightHue)}"
   crs:SplitToningHighlightSaturation="${Math.round(g.splitTone.highlightAmount * 100)}"
   crs:SplitToningBalance="${Math.round(g.splitTone.balance * 100)}"
  />
 </rdf:RDF>
</x:xmpmeta>\n`;
      } else {
        const lattice = viewportRef.current?.bake3dLut(req.size, gradeToBake);
        if (!lattice) {
          showToast('GPU pipeline is initializing. Try again in a moment.');
          return;
        }
        if (req.format === 'png_strip' || req.format === 'png_grid' || req.format === 'png_hald') {
          const mode =
            req.format === 'png_strip' ? 'strip' : req.format === 'png_grid' ? 'grid' : 'hald';
          const pngBlob = await renderLutPngBlob(mode, req.size, lattice);
          const pngName = `${req.title.replace(/[^a-z0-9_-]+/gi, '_')}_${req.format}.png`;
          const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
          if (isTauri) {
            const target = await saveDialog({
              defaultPath: pngName,
              filters: [{ name: 'LUT PNG Texture', extensions: ['png'] }],
            });
            if (target) {
              const bytes = new Uint8Array(await pngBlob.arrayBuffer());
              await invoke('save_file_bytes', {
                path: target,
                base64Data: uint8ToBase64(bytes),
              });
              showToast(`Exported LUT PNG: ${pngName}`);
            }
          } else {
            downloadBlob(pngBlob, pngName);
            showToast(`Exported LUT PNG: ${pngName}`);
          }
          return;
        }
        if (req.format === 'dctl') {
          ext = 'dctl';
          fileContent = serializeResolveDctl(req.title, req.size, lattice);
        } else if (req.format === 'spi3d') {
          ext = 'spi3d';
          fileContent = serializeSpi3d(req.size, lattice);
        } else if (req.format === 'txt') {
          ext = 'txt';
          fileContent = serializeEeColorTxt(req.size, lattice);
        } else {
          ext = 'cube';
          fileContent = serializeCubeLut(req.title, req.size, lattice);
        }
      }

      const safeName = `${req.title.replace(/[^a-z0-9_-]+/gi, '_')}.${ext}`;
      const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
      if (isTauri) {
        const target = await saveDialog({
          defaultPath: safeName,
          filters: [{ name: `${ext.toUpperCase()} LUT`, extensions: [ext] }],
        });
        if (target) {
          const bytes = new TextEncoder().encode(fileContent);
          await invoke('save_file_bytes', {
            path: target,
            base64Data: uint8ToBase64(bytes),
          });
          showToast(`Exported ${ext.toUpperCase()}: ${safeName}`);
        }
      } else {
        downloadBlob(new Blob([fileContent], { type: 'text/plain' }), safeName);
        showToast(`Exported ${ext.toUpperCase()}: ${safeName}`);
      }
    },
    [],
  );

  const handleExportSingle = useCallback(async (req: ImageExportRequest) => {
    const { images, activeImageId, activeGrade } = useStudioStore.getState();
    const active = images.find((i) => i.id === activeImageId);
    if (!active || !viewportRef.current) return;

    const gradeToRender =
      req.colorSpaceOverride === 'preview'
        ? activeGrade
        : { ...activeGrade, targetColorSpace: req.colorSpaceOverride };

    const { element } = await loadImageDimensions(active.url);
    const renderMime = req.mimeType === 'image/tiff' ? 'image/png' : req.mimeType;
    const dataUrl = viewportRef.current.renderImageToBase64(
      element,
      gradeToRender,
      renderMime,
      req.quality,
      req.scale,
    );
    if (!dataUrl) return;

    let bytes: Uint8Array;
    if (req.mimeType === 'image/tiff') {
      const img = await loadImageDimensions(dataUrl);
      const tmp = document.createElement('canvas');
      tmp.width = img.width;
      tmp.height = img.height;
      const ctx = tmp.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img.element, 0, 0);
      const px = ctx.getImageData(0, 0, img.width, img.height).data;
      bytes = encodeRgbTiff(px, img.width, img.height, req.dpi);
    } else {
      const res = await fetch(dataUrl);
      bytes = new Uint8Array(await (await res.blob()).arrayBuffer());
    }

    const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
    if (isTauri) {
      const ext = req.fileName.split('.').pop() ?? 'png';
      const target = await saveDialog({
        defaultPath: req.fileName,
        filters: [{ name: 'Image', extensions: [ext] }],
      });
      if (target) {
        await invoke('save_file_bytes', {
          path: target,
          base64Data: uint8ToBase64(bytes),
        });
        showToast(`Exported ${req.fileName}`);
      }
      return;
    }

    downloadBlob(
      new Blob([bytes.buffer as ArrayBuffer], { type: req.mimeType }),
      req.fileName,
    );
    showToast(`Exported ${req.fileName}`);
  }, []);

  const handleBatchExport = useCallback(async (req?: ImageExportRequest) => {
    const { images } = useStudioStore.getState();
    const selected = images.filter((i) => i.selected);
    if (selected.length === 0 || !viewportRef.current) return;

    const mimeType = req?.mimeType ?? 'image/jpeg';
    const renderMime = mimeType === 'image/tiff' ? 'image/png' : mimeType;
    const quality = req?.quality ?? 0.95;
    const scale = req?.scale ?? 1;
    const ext =
      mimeType === 'image/png'
        ? 'png'
        : mimeType === 'image/webp'
          ? 'webp'
          : mimeType === 'image/avif'
            ? 'avif'
            : mimeType === 'image/tiff'
              ? 'png'
              : 'jpg';

    const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
    if (isTauri) {
      const folder = await openDialog({
        directory: true,
        multiple: false,
        title: 'Choose Batch Export Folder',
      });
      if (!folder || typeof folder !== 'string') return;

      const items: { fileName: string; base64Data: string }[] = [];
      for (const item of selected) {
        const { element } = await loadImageDimensions(item.url);
        const gradeToRender =
          !req || req.colorSpaceOverride === 'preview'
            ? item.grade
            : { ...item.grade, targetColorSpace: req.colorSpaceOverride };
        const dataUrl = viewportRef.current.renderImageToBase64(
          element,
          gradeToRender,
          renderMime,
          quality,
          scale,
        );
        if (dataUrl) {
          items.push({
            fileName: item.name.replace(/\.[^.]+$/, '') + `_graded.${ext}`,
            base64Data: dataUrl,
          });
        }
      }

      const result = await invoke<{ writtenCount: number; errors: string[] }>(
        'batch_write_exports',
        { outputDir: folder, items },
      );
      showToast(
        `Batch exported ${result.writtenCount} photo${result.writtenCount === 1 ? '' : 's'}` +
          (result.errors.length > 0 ? ` (${result.errors.length} errors)` : ''),
      );
      return;
    }

    for (const item of selected) {
      const { element } = await loadImageDimensions(item.url);
      const dataUrl = viewportRef.current.renderImageToBase64(
        element,
        item.grade,
        renderMime,
        quality,
        1,
      );
      if (dataUrl) {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        downloadBlob(blob, item.name.replace(/\.[^.]+$/, '') + `_graded.${ext}`);
      }
    }
    showToast(`Exported ${selected.length} photos.`);
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col bg-studio-bg text-studio-text overflow-hidden">
      <TopToolbar
        leftSidebarOpen={leftSidebarOpen}
        onToggleLeftSidebar={() => setLeftSidebarOpen((v) => !v)}
        onOpenExport={() => {
          setExportTab('single');
          setExportOpen(true);
        }}
      />

      <main className="flex-1 flex min-h-0">
        {leftSidebarOpen && (
          <BulkSidebar
            scopePixels={scopePixels}
            scopeWidth={scopeSize.w}
            scopeHeight={scopeSize.h}
            onImportFiles={handleImportFiles}
            onBatchExport={async () => {
              setExportTab('batch');
              setExportOpen(true);
            }}
          />
        )}

        <ViewportCanvas
          ref={viewportRef}
          onPixelsUpdated={handlePixelsUpdated}
          onFilesDropped={handleImportFiles}
        />

        <GradingSidebar
          onExportCubeLut={(title) =>
            handleExportCubeLut({
              title,
              destination: 'DaVinci Resolve (.cube)',
              format: 'cube',
              size: 33,
              colorSpaceOverride: 'preview',
            })
          }
          externalMatchRefs={bundledMatchRefs}
        />
      </main>

      <ExportModal
        open={exportOpen}
        initialTab={exportTab}
        onClose={() => setExportOpen(false)}
        onExportSingle={handleExportSingle}
        onExportBatch={handleBatchExport}
        onExportLut={handleExportCubeLut}
      />

      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg bg-studio-elevated border border-amber-500/50 text-xs font-medium text-studio-text shadow-xl z-50">
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
