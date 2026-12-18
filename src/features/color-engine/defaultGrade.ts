import type { GradeParams, HueVectorAdjustment } from '@/types/grade';

const DEFAULT_HUE_VECTORS: HueVectorAdjustment[] = [
  { hueCenter: 0, saturation: 0, density: 0, hueShift: 0 },
  { hueCenter: 60, saturation: 0, density: 0, hueShift: 0 },
  { hueCenter: 120, saturation: 0, density: 0, hueShift: 0 },
  { hueCenter: 180, saturation: 0, density: 0, hueShift: 0 },
  { hueCenter: 240, saturation: 0, density: 0, hueShift: 0 },
  { hueCenter: 300, saturation: 0, density: 0, hueShift: 0 },
];

export function createDefaultGrade(): GradeParams {
  return {
    sourceColorSpace: 'sRGB',
    targetColorSpace: 'sRGB',
    exposure: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    shadowsRgb: [0, 0, 0],
    highlightsRgb: [0, 0, 0],
    whites: 0,
    blacks: 0,
    temperature: 0,
    tint: 0,
    saturation: 0,
    vibrance: 0,
    colorMix: 1,
    lumaMix: 1,
    lutStrength: 1,
    lumaCurve: [
      { x: 0, y: 0 },
      { x: 0.25, y: 0.25 },
      { x: 0.75, y: 0.75 },
      { x: 1, y: 1 },
    ],
    radianceCurve: [
      { x: 0, y: 0 },
      { x: 0.5, y: 0.5 },
      { x: 1, y: 1 },
    ],
    redCurve: [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ],
    greenCurve: [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ],
    blueCurve: [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ],
    hueVectors: DEFAULT_HUE_VECTORS.map((v) => ({ ...v })),
    splitTone: {
      shadowHue: 210,
      shadowAmount: 0,
      highlightHue: 40,
      highlightAmount: 0,
      balance: 0,
    },
    filmFx: {
      printStrength: 0,
      printWarmth: 0,
      halationAmount: 0,
      halationThreshold: 0.75,
      grainAmount: 0,
      grainSize: 1.2,
      diffusionAmount: 0,
      relightAmount: 0,
      sharpness: 0,
    },
    transform: {
      rotationDeg: 0,
      flipX: false,
      flipY: false,
      cropX: 0,
      cropY: 0,
      cropW: 1,
      cropH: 1,
      aspectRatio: 'free',
      borderWidth: 0,
      borderColor: '#141417',
    },
    mask: {
      enabled: false,
      centerX: 0.5,
      centerY: 0.5,
      radiusX: 0.35,
      radiusY: 0.35,
      feather: 0.35,
      invert: false,
      exposureOffset: 0.4,
      saturationOffset: 0,
      contrastOffset: 0,
    },
  };
}

export function cloneGrade(grade: GradeParams): GradeParams {
  return structuredClone(grade);
}

export function mergePartialGrade(
  base: GradeParams,
  partial: Partial<GradeParams>,
): GradeParams {
  return {
    ...cloneGrade(base),
    ...partial,
    splitTone: {
      ...base.splitTone,
      ...(partial.splitTone ?? {}),
    },
    filmFx: {
      ...base.filmFx,
      ...(partial.filmFx ?? {}),
    },
    transform: {
      ...base.transform,
      ...(partial.transform ?? {}),
    },
    mask: {
      ...base.mask,
      ...(partial.mask ?? {}),
    },
    hueVectors: partial.hueVectors
      ? partial.hueVectors.map((v) => ({ ...v }))
      : base.hueVectors.map((v) => ({ ...v })),
    lumaCurve: partial.lumaCurve
      ? partial.lumaCurve.map((p) => ({ ...p }))
      : base.lumaCurve.map((p) => ({ ...p })),
    radianceCurve: partial.radianceCurve
      ? partial.radianceCurve.map((p) => ({ ...p }))
      : base.radianceCurve.map((p) => ({ ...p })),
    redCurve: partial.redCurve
      ? partial.redCurve.map((p) => ({ ...p }))
      : base.redCurve.map((p) => ({ ...p })),
    greenCurve: partial.greenCurve
      ? partial.greenCurve.map((p) => ({ ...p }))
      : base.greenCurve.map((p) => ({ ...p })),
    blueCurve: partial.blueCurve
      ? partial.blueCurve.map((p) => ({ ...p }))
      : base.blueCurve.map((p) => ({ ...p })),
  };
}
