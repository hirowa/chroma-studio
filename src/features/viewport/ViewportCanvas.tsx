import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Upload } from 'lucide-react';
import { WebGLColorRenderer } from '@/features/color-engine/WebGLRenderer';
import { useStudioStore } from '@/store/useStudioStore';
import type { GradeParams } from '@/types/grade';

export interface ViewportHandle {
  bake3dLut: (size: 16 | 17 | 32 | 33 | 64 | 65, overrideGrade?: GradeParams) => Float32Array | null;
  renderImageToBase64: (
    img: HTMLImageElement,
    grade: GradeParams,
    mimeType: string,
    quality: number,
    scale: number,
  ) => string | null;
}

interface ViewportCanvasProps {
  onPixelsUpdated: (pixels: Uint8ClampedArray, width: number, height: number) => void;
  onFilesDropped: (files: FileList) => void;
}

export const ViewportCanvas = forwardRef<ViewportHandle, ViewportCanvasProps>(
  ({ onPixelsUpdated, onFilesDropped }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const rendererRef = useRef<WebGLColorRenderer | null>(null);
    const loadedImageRef = useRef<HTMLImageElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);

    const images = useStudioStore((s) => s.images);
    const activeImageId = useStudioStore((s) => s.activeImageId);
    const activeGrade = useStudioStore((s) => s.activeGrade);
    const activeLut = useStudioStore((s) => s.activeLut);
    const matchLut = useStudioStore((s) => s.matchLut);
    const bypass = useStudioStore((s) => s.bypass);
    const splitEnabled = useStudioStore((s) => s.splitEnabled);
    const splitPosition = useStudioStore((s) => s.splitPosition);
    const setSplitPosition = useStudioStore((s) => s.setSplitPosition);
    const zoom = useStudioStore((s) => s.zoom);
    const scopeMode = useStudioStore((s) => s.scopeMode);

    const analysisModeId =
      scopeMode === 'neutral_grey'
        ? 1
        : scopeMode === 'skin_tone'
          ? 2
          : scopeMode === 'exposure_zones'
            ? 3
            : scopeMode === 'clipping_zones'
              ? 4
              : scopeMode === 'temperature_map'
                ? 5
                : scopeMode === 'false_colors'
                  ? 6
                  : 0;

    const [draggingSplit, setDraggingSplit] = useState(false);
    const [dragOver, setDragOver] = useState(false);

    const activeImage = images.find((img) => img.id === activeImageId) ?? null;

    useImperativeHandle(ref, () => ({
      bake3dLut: (size, overrideGrade) => {
        if (!rendererRef.current) return null;
        return rendererRef.current.bake3dLut(overrideGrade ?? activeGrade, size);
      },
      renderImageToBase64: (img, grade, mimeType, quality, scale) => {
        const renderer = rendererRef.current;
        const canvas = canvasRef.current;
        if (!renderer || !canvas) return null;

        const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
        const targetH = Math.max(1, Math.round(img.naturalHeight * scale));
        const prevW = canvas.width;
        const prevH = canvas.height;

        canvas.width = targetW;
        canvas.height = targetH;
        renderer.setImage(img, targetW, targetH);
        renderer.render(grade, { bypass: false, splitPosition: -1 });
        const dataUrl = canvas.toDataURL(mimeType, quality);

        // Restore live viewport state
        canvas.width = prevW;
        canvas.height = prevH;
        if (loadedImageRef.current) {
          renderer.setImage(loadedImageRef.current, prevW, prevH);
          renderer.render(activeGrade, {
            bypass,
            splitPosition: splitEnabled ? splitPosition : -1,
          });
        }
        return dataUrl;
      },
    }));

    // Initialize WebGL2 renderer
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const renderer = new WebGLColorRenderer(canvas);
      rendererRef.current = renderer;
      return () => {
        renderer.dispose();
        rendererRef.current = null;
      };
    }, []);

    // Upload 3D LUT when changed
    useEffect(() => {
      rendererRef.current?.setLut3d(activeLut);
    }, [activeLut]);

    useEffect(() => {
      rendererRef.current?.setMatchLut3d(matchLut);
    }, [matchLut]);

    // Load active image into GPU texture
    useEffect(() => {
      if (!activeImage) {
        loadedImageRef.current = null;
        return;
      }

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        loadedImageRef.current = img;
        const canvas = canvasRef.current;
        const renderer = rendererRef.current;
        if (!canvas || !renderer) return;

        // Cap live preview texture to 2048px on longest edge for 60-120fps responsiveness
        const maxDim = 2048;
        const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));

        renderer.setImage(img, canvas.width, canvas.height);
        renderer.render(activeGrade, {
          bypass,
          splitPosition: splitEnabled ? splitPosition : -1,
          analysisMode: analysisModeId,
        });
        onPixelsUpdated(renderer.readCanvasPixels(), canvas.width, canvas.height);
      };
      img.src = activeImage.url;
    }, [activeImage?.id, activeImage?.url]);

    // Re-render on grade/view changes
    useEffect(() => {
      const canvas = canvasRef.current;
      const renderer = rendererRef.current;
      if (!canvas || !renderer || !loadedImageRef.current) return;

      const raf = requestAnimationFrame(() => {
        renderer.render(activeGrade, {
          bypass,
          splitPosition: splitEnabled ? splitPosition : -1,
          analysisMode: analysisModeId,
        });
        onPixelsUpdated(renderer.readCanvasPixels(), canvas.width, canvas.height);
      });
      return () => cancelAnimationFrame(raf);
    }, [activeGrade, activeLut, matchLut, bypass, splitEnabled, splitPosition, analysisModeId]);

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingSplit || !canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
      setSplitPosition(relX);
    };

    return (
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerUp={() => setDraggingSplit(false)}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files.length > 0) {
            onFilesDropped(e.dataTransfer.files);
          }
        }}
        className={`relative flex-1 flex items-center justify-center bg-[#0d0d10] overflow-hidden select-none ${
          dragOver ? 'ring-2 ring-amber-500 ring-inset' : ''
        }`}
      >
        {!activeImage && (
          <div className="text-center space-y-3 p-8 max-w-md border border-dashed border-studio-border rounded-xl bg-studio-panel/50">
            <div className="mx-auto w-12 h-12 rounded-full bg-amber-500/15 text-amber-400 flex items-center justify-center">
              <Upload className="w-6 h-6" />
            </div>
            <h2 className="text-base font-semibold text-studio-text">
              Drop Photos or Click Import
            </h2>
            <p className="text-xs text-studio-muted leading-relaxed">
              Hardware-accelerated WebGL2 color pipeline. Supports bulk photo grading,
              real-time scopes, .cube 3D LUTs, and AI preset generation.
            </p>
          </div>
        )}
        <div
          className={`relative flex items-center justify-center transition-transform duration-75 ${
            activeImage ? '' : 'hidden'
          }`}
          style={{ transform: `scale(${zoom})` }}
        >
          <canvas
            ref={canvasRef}
            className="block max-w-[calc(100vw-600px)] max-h-[calc(100vh-110px)] object-contain shadow-2xl rounded-sm"
          />
          {activeImage && splitEnabled && (
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingSplit(true);
              }}
              style={{ left: `${splitPosition * 100}%` }}
              className="absolute top-0 bottom-0 w-0.5 bg-amber-400 cursor-ew-resize shadow-[0_0_8px_rgba(0,0,0,0.8)]"
            >
              <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 px-1.5 py-1 rounded bg-amber-500 text-black text-[9px] font-bold tracking-wider">
                A|B
              </div>
            </div>
          )}
          {activeImage && activeGrade.mask.enabled && (
            <div
              className="pointer-events-none absolute border border-dashed border-amber-400/70 rounded-full"
              style={{
                left: `${(activeGrade.mask.centerX - activeGrade.mask.radiusX) * 100}%`,
                top: `${(activeGrade.mask.centerY - activeGrade.mask.radiusY) * 100}%`,
                width: `${activeGrade.mask.radiusX * 200}%`,
                height: `${activeGrade.mask.radiusY * 200}%`,
              }}
            />
          )}
        </div>
      </div>
    );
  },
);

ViewportCanvas.displayName = 'ViewportCanvas';
