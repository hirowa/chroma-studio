import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import type { ScopeMode } from '@/types/grade';

interface ScopesPanelProps {
  pixels: Uint8ClampedArray | null;
  pixelWidth: number;
  pixelHeight: number;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d < 1e-4) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

export const ScopesPanel: React.FC<ScopesPanelProps> = ({
  pixels,
  pixelWidth,
  pixelHeight,
}) => {
  const scopeMode = useStudioStore((s) => s.scopeMode);
  const setScopeMode = useStudioStore((s) => s.setScopeMode);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [expanded, setExpanded] = useState(false);
  const [stats, setStats] = useState<{ avgLuma: number; blackClip: number; whiteClip: number }>({
    avgLuma: 0,
    blackClip: 0,
    whiteClip: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0e0e11';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = (h / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    if (!pixels || pixels.length === 0 || pixelWidth === 0 || pixelHeight === 0) {
      setStats({ avgLuma: 0, blackClip: 0, whiteClip: 0 });
      return;
    }

    const totalPx = pixelWidth * pixelHeight;
    const stride = Math.max(1, Math.floor(totalPx / 24000));
    let sampled = 0;
    let lumaSum = 0;
    let blackCount = 0;
    let whiteCount = 0;

    for (let i = 0; i < totalPx; i += stride) {
      const idx = i * 4;
      const r = pixels[idx] ?? 0;
      const g = pixels[idx + 1] ?? 0;
      const b = pixels[idx + 2] ?? 0;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      lumaSum += lum;
      if (r <= 2 && g <= 2 && b <= 2) blackCount++;
      if (r >= 253 && g >= 253 && b >= 253) whiteCount++;
      sampled++;
    }

    setStats({
      avgLuma: Math.round((lumaSum / Math.max(1, sampled) / 255) * 100),
      blackClip: Number(((blackCount / Math.max(1, sampled)) * 100).toFixed(1)),
      whiteClip: Number(((whiteCount / Math.max(1, sampled)) * 100).toFixed(1)),
    });

    if (scopeMode === 'histogram' || scopeMode === 'luma_dist') {
      const histR = new Uint32Array(256);
      const histG = new Uint32Array(256);
      const histB = new Uint32Array(256);
      const histL = new Uint32Array(256);

      for (let i = 0; i < totalPx; i += stride) {
        const idx = i * 4;
        const r = pixels[idx] ?? 0;
        const g = pixels[idx + 1] ?? 0;
        const b = pixels[idx + 2] ?? 0;
        const l = Math.min(255, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b));
        histR[r]!++;
        histG[g]!++;
        histB[b]!++;
        histL[l]!++;
      }

      let maxVal = 1;
      for (let i = 2; i < 254; i++) {
        maxVal = Math.max(
          maxVal,
          scopeMode === 'luma_dist' ? histL[i]! : Math.max(histR[i]!, histG[i]!, histB[i]!),
        );
      }

      const drawChannel = (hist: Uint32Array, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let i = 0; i < 256; i++) {
          const x = (i / 255) * w;
          const barH = Math.min(1, (hist[i] ?? 0) / maxVal) * (h - 6);
          ctx.lineTo(x, h - barH);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      };

      if (scopeMode === 'luma_dist') {
        drawChannel(histL, 'rgba(244, 244, 245, 0.78)');
      } else {
        ctx.globalCompositeOperation = 'screen';
        drawChannel(histR, 'rgba(239, 68, 68, 0.58)');
        drawChannel(histG, 'rgba(34, 197, 94, 0.58)');
        drawChannel(histB, 'rgba(59, 130, 246, 0.58)');
        ctx.globalCompositeOperation = 'source-over';
      }
      return;
    }

    if (scopeMode === 'hue_dist') {
      const bins = new Uint32Array(72);
      for (let i = 0; i < totalPx; i += stride) {
        const idx = i * 4;
        const [hue, sat] = rgbToHsl(
          (pixels[idx] ?? 0) / 255,
          (pixels[idx + 1] ?? 0) / 255,
          (pixels[idx + 2] ?? 0) / 255,
        );
        if (sat > 0.05) {
          const bin = Math.min(71, Math.floor(hue * 72));
          bins[bin]!++;
        }
      }
      const maxBin = Math.max(1, ...bins);
      const barW = w / 72;
      for (let i = 0; i < 72; i++) {
        const barH = ((bins[i] ?? 0) / maxBin) * (h - 8);
        ctx.fillStyle = `hsl(${Math.round((i / 72) * 360)}, 85%, 55%)`;
        ctx.fillRect(i * barW, h - barH, Math.max(1, barW - 0.5), barH);
      }
      return;
    }

    if (scopeMode === 'sat_dist') {
      const bins = new Uint32Array(64);
      for (let i = 0; i < totalPx; i += stride) {
        const idx = i * 4;
        const [, sat] = rgbToHsl(
          (pixels[idx] ?? 0) / 255,
          (pixels[idx + 1] ?? 0) / 255,
          (pixels[idx + 2] ?? 0) / 255,
        );
        const bin = Math.min(63, Math.floor(sat * 64));
        bins[bin]!++;
      }
      const maxBin = Math.max(1, ...bins);
      const barW = w / 64;
      for (let i = 0; i < 64; i++) {
        const barH = ((bins[i] ?? 0) / maxBin) * (h - 8);
        const luma = 35 + (i / 63) * 55;
        ctx.fillStyle = `hsl(38, ${Math.round((i / 63) * 95)}%, ${luma}%)`;
        ctx.fillRect(i * barW, h - barH, Math.max(1, barW - 0.5), barH);
      }
      return;
    }

    if (scopeMode === 'parade') {
      const thirdW = w / 3;
      const stepX = Math.max(1, Math.floor(pixelWidth / thirdW));
      const stepY = Math.max(1, Math.floor(pixelHeight / 85));
      const channels = [
        { offset: 0, xStart: 0, color: 'rgba(239, 68, 68, 0.25)' },
        { offset: 1, xStart: thirdW, color: 'rgba(34, 197, 94, 0.25)' },
        { offset: 2, xStart: thirdW * 2, color: 'rgba(59, 130, 246, 0.25)' },
      ];
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.moveTo(thirdW, 0);
      ctx.lineTo(thirdW, h);
      ctx.moveTo(thirdW * 2, 0);
      ctx.lineTo(thirdW * 2, h);
      ctx.stroke();

      for (const ch of channels) {
        ctx.fillStyle = ch.color;
        for (let x = 0; x < pixelWidth; x += stepX) {
          const cx = ch.xStart + (x / pixelWidth) * thirdW;
          for (let y = 0; y < pixelHeight; y += stepY) {
            const idx = (y * pixelWidth + x) * 4;
            const val = pixels[idx + ch.offset] ?? 0;
            const cy = h - 2 - (val / 255) * (h - 4);
            ctx.fillRect(cx, cy, 1.4, 1.4);
          }
        }
      }
      return;
    }

    if (scopeMode === 'waveform') {
      const stepX = Math.max(1, Math.floor(pixelWidth / w));
      const stepY = Math.max(1, Math.floor(pixelHeight / 90));
      for (let x = 0; x < pixelWidth; x += stepX) {
        const canvasX = Math.floor((x / pixelWidth) * w);
        for (let y = 0; y < pixelHeight; y += stepY) {
          const idx = (y * pixelWidth + x) * 4;
          const r = pixels[idx] ?? 0;
          const g = pixels[idx + 1] ?? 0;
          const b = pixels[idx + 2] ?? 0;
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.28)`;
          const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          const canvasY = h - 2 - (luma / 255) * (h - 4);
          ctx.fillRect(canvasX, canvasY, 1.5, 1.5);
        }
      }
      return;
    }

    if (scopeMode === 'vectorscope') {
      const cx = w / 2;
      const cy = h / 2;
      const rad = Math.min(w, h) * 0.44;
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();

      const skinAngle = (-123 * Math.PI) / 180;
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(skinAngle) * rad, cy + Math.sin(skinAngle) * rad);
      ctx.stroke();

      const targets: [number, number, number, string][] = [
        [1, 0, 0, '#ef4444'],
        [1, 1, 0, '#eab308'],
        [0, 1, 0, '#22c55e'],
        [0, 1, 1, '#06b6d4'],
        [0, 0, 1, '#3b82f6'],
        [1, 0, 1, '#ec4899'],
      ];
      for (const [tr, tg, tb, col] of targets) {
        const tcb = -0.168736 * tr - 0.331264 * tg + 0.5 * tb;
        const tcr = 0.5 * tr - 0.418688 * tg - 0.081312 * tb;
        const tx = cx + tcb * rad * 1.65;
        const ty = cy - tcr * rad * 1.65;
        ctx.strokeStyle = col;
        ctx.strokeRect(tx - 3, ty - 3, 6, 6);
      }

      const vStep = Math.max(1, Math.floor(totalPx / 14000));
      for (let i = 0; i < totalPx; i += vStep) {
        const idx = i * 4;
        const r = (pixels[idx] ?? 0) / 255;
        const g = (pixels[idx + 1] ?? 0) / 255;
        const b = (pixels[idx + 2] ?? 0) / 255;
        const cb = -0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 0.5 * r - 0.418688 * g - 0.081312 * b;
        const px = cx + cb * rad * 1.9;
        const py = cy - cr * rad * 1.9;
        ctx.fillStyle = `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, 0.48)`;
        ctx.fillRect(px, py, 1.5, 1.5);
      }
      return;
    }

    // Analysis overlay active on main viewport
    ctx.fillStyle = '#a1a1aa';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Live Analysis Overlay Active on Viewport', w / 2, h / 2 - 4);
    ctx.fillStyle = '#f59e0b';
    ctx.font = '10px monospace';
    ctx.fillText('Switch back to Histograms / Scopes to clear', w / 2, h / 2 + 14);
  }, [pixels, pixelWidth, pixelHeight, scopeMode]);

  return (
    <div className="border-t border-studio-border bg-studio-panel p-2 space-y-1.5">
      <div className="flex items-center gap-1.5">
        <select
          value={scopeMode}
          onChange={(e) => setScopeMode(e.target.value as ScopeMode)}
          className="flex-1 min-w-0 bg-studio-bg border border-studio-border rounded px-2 py-1 text-[11px] text-studio-text focus:outline-none focus:border-amber-500"
        >
          <optgroup label="Histograms">
            <option value="histogram">RGB Histogram</option>
            <option value="hue_dist">Hue Distribution</option>
            <option value="sat_dist">Saturation Distribution</option>
            <option value="luma_dist">Luminance Distribution</option>
          </optgroup>
          <optgroup label="Scopes">
            <option value="vectorscope">VectorScope</option>
            <option value="waveform">RGB Waveform</option>
            <option value="parade">RGB Parade</option>
          </optgroup>
          <optgroup label="Analysis (Viewport Overlay)">
            <option value="neutral_grey">Neutral Grey Mask</option>
            <option value="skin_tone">Skin Tone Mask</option>
            <option value="exposure_zones">Exposure Zones</option>
            <option value="clipping_zones">Clipping Zones</option>
            <option value="temperature_map">Temperature Map</option>
            <option value="false_colors">False Colors</option>
          </optgroup>
        </select>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          title={expanded ? 'Compact Scope' : 'Expand Scope'}
          className="p-1.5 rounded bg-studio-elevated hover:bg-studio-border text-studio-muted hover:text-studio-text"
        >
          {expanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
        </button>
      </div>

      <canvas
        ref={canvasRef}
        width={240}
        height={expanded ? 190 : 115}
        className={`w-full rounded border border-studio-border/80 ${
          expanded ? 'h-[190px]' : 'h-[115px]'
        }`}
      />

      <div className="flex items-center justify-between text-[9px] font-mono text-studio-muted px-0.5">
        <span>Avg: {stats.avgLuma}%</span>
        <span className={stats.blackClip > 1 ? 'text-amber-400' : ''}>
          Blk: {stats.blackClip}%
        </span>
        <span className={stats.whiteClip > 1 ? 'text-red-400' : ''}>
          Wht: {stats.whiteClip}%
        </span>
      </div>
    </div>
  );
};
