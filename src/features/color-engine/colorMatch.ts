import type { CubeLutData } from '@/types/grade';

interface LabStats {
  meanL: number;
  stdL: number;
  meanA: number;
  stdA: number;
  meanB: number;
  stdB: number;
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c: number): number {
  const clamped = Math.max(0, Math.min(1, c));
  return clamped <= 0.0031308
    ? clamped * 12.92
    : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
}

function rgbToLab(rSrgb: number, gSrgb: number, bSrgb: number): [number, number, number] {
  const r = srgbToLinear(rSrgb);
  const g = srgbToLinear(gSrgb);
  const b = srgbToLinear(bSrgb);

  // Linear sRGB to XYZ (D65)
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
  const z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  const L = 116 * fy - 16;
  const a = 500 * (fx - fy);
  const bb = 200 * (fy - fz);
  return [L, a, bb];
}

function labToRgb(L: number, a: number, b: number): [number, number, number] {
  const fy = (L + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;

  const inv = (t: number) => (t > 0.206893 ? t * t * t : (t - 16 / 116) / 7.787);
  const x = inv(fx) * 0.95047;
  const y = inv(fy);
  const z = inv(fz) * 1.08883;

  const rLin = 3.2404542 * x - 1.5371385 * y - 0.4985314 * z;
  const gLin = -0.9692660 * x + 1.8760108 * y + 0.0415560 * z;
  const bLin = 0.0556434 * x - 0.2040259 * y + 1.0572252 * z;

  return [linearToSrgb(rLin), linearToSrgb(gLin), linearToSrgb(bLin)];
}

function computeLabStats(img: HTMLImageElement): LabStats {
  const canvas = document.createElement('canvas');
  const size = 96;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { meanL: 50, stdL: 20, meanA: 0, stdA: 10, meanB: 0, stdB: 10 };
  }

  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  const n = size * size;
  const ls = new Float32Array(n);
  const as = new Float32Array(n);
  const bs = new Float32Array(n);

  let sumL = 0;
  let sumA = 0;
  let sumB = 0;

  for (let i = 0; i < n; i++) {
    const idx = i * 4;
    const [L, a, b] = rgbToLab(
      (data[idx] ?? 0) / 255,
      (data[idx + 1] ?? 0) / 255,
      (data[idx + 2] ?? 0) / 255,
    );
    ls[i] = L;
    as[i] = a;
    bs[i] = b;
    sumL += L;
    sumA += a;
    sumB += b;
  }

  const meanL = sumL / n;
  const meanA = sumA / n;
  const meanB = sumB / n;

  let varL = 0;
  let varA = 0;
  let varB = 0;
  for (let i = 0; i < n; i++) {
    const dL = ls[i]! - meanL;
    const dA = as[i]! - meanA;
    const dB = bs[i]! - meanB;
    varL += dL * dL;
    varA += dA * dA;
    varB += dB * dB;
  }

  return {
    meanL,
    stdL: Math.max(4, Math.sqrt(varL / n)),
    meanA,
    stdA: Math.max(2, Math.sqrt(varA / n)),
    meanB,
    stdB: Math.max(2, Math.sqrt(varB / n)),
  };
}

/**
 * Generates a 33x33x33 CIELAB Reinhard Color Transfer 3D LUT that accurately maps
 * the source photo's tonal & chromatic distribution onto the reference image's palette
 * without clipping skin tones or inverting darks.
 */
export function computeColorMatchLut(
  refImage: HTMLImageElement,
  sourceImage: HTMLImageElement | null,
  title = 'Color Match',
  size = 33,
): CubeLutData {
  const ref = computeLabStats(refImage);
  const src: LabStats = sourceImage
    ? computeLabStats(sourceImage)
    : { meanL: 50, stdL: 22, meanA: 0, stdA: 12, meanB: 0, stdB: 12 };

  const scaleL = Math.min(1.45, Math.max(0.55, ref.stdL / src.stdL));
  const scaleA = Math.min(1.35, Math.max(0.45, ref.stdA / src.stdA));
  const scaleB = Math.min(1.35, Math.max(0.45, ref.stdB / src.stdB));

  const data = new Float32Array(size * size * size * 3);

  for (let z = 0; z < size; z++) {
    const bIn = z / (size - 1);
    for (let y = 0; y < size; y++) {
      const gIn = y / (size - 1);
      for (let x = 0; x < size; x++) {
        const rIn = x / (size - 1);
        const [L, a, b] = rgbToLab(rIn, gIn, bIn);

        const outL = Math.min(100, Math.max(0, ref.meanL + (L - src.meanL) * scaleL));
        const outA = ref.meanA + (a - src.meanA) * scaleA;
        const outB = ref.meanB + (b - src.meanB) * scaleB;

        const [rOut, gOut, bOut] = labToRgb(outL, outA, outB);
        const idx = (z * size * size + y * size + x) * 3;
        data[idx] = rOut;
        data[idx + 1] = gOut;
        data[idx + 2] = bOut;
      }
    }
  }

  return { title, size, data };
}
