export type ColorSpaceId =
  | 'sRGB'
  | 'Rec709'
  | 'DisplayP3'
  | 'Rec2020'
  | 'LinearSRGB'
  | 'ACEScct'
  | 'ACEScg'
  | 'DaVinciWideGamut'
  | 'SLog3SGamut3Cine'
  | 'SLog3SGamut3'
  | 'SLog2'
  | 'LogC3'
  | 'LogC4'
  | 'REDLog3G10'
  | 'CanonLog2'
  | 'CanonLog3'
  | 'FLog'
  | 'FLog2'
  | 'VLog'
  | 'BMDFilm'
  | 'NLog'
  | 'DLog'
  | 'AppleLog'
  | 'OMLog400';

export interface SplinePoint {
  x: number; // 0..1
  y: number; // 0..1
}

export interface HueVectorAdjustment {
  hueCenter: number; // 0..360 degrees
  saturation: number; // -1..1
  density: number; // -1..1
  hueShift: number; // -30..30 degrees
}

export interface SplitToneParams {
  shadowHue: number; // 0..360
  shadowAmount: number; // 0..1
  highlightHue: number; // 0..360
  highlightAmount: number; // 0..1
  balance: number; // -1..1
}

export interface FilmFxParams {
  printStrength: number; // 0..1
  printWarmth: number; // -1..1
  halationAmount: number; // 0..1
  halationThreshold: number; // 0.3..1
  grainAmount: number; // 0..1
  grainSize: number; // 0.5..3
  diffusionAmount: number; // 0..1
  relightAmount: number; // -1..1
  sharpness: number; // 0..1
}

export interface TransformParams {
  rotationDeg: number; // -45..45
  flipX: boolean;
  flipY: boolean;
  cropX: number; // 0..1
  cropY: number; // 0..1
  cropW: number; // 0.1..1
  cropH: number; // 0.1..1
  aspectRatio: string; // 'free' | '16:9' | '4:5' | '1:1' | '2.39:1' | '3:2'
  borderWidth: number; // 0..0.12
  borderColor: string;
}

export interface RadialMaskParams {
  enabled: boolean;
  centerX: number; // 0..1
  centerY: number; // 0..1
  radiusX: number; // 0.05..1
  radiusY: number; // 0.05..1
  feather: number; // 0.05..1
  invert: boolean;
  exposureOffset: number; // -2..2
  saturationOffset: number; // -1..1
  contrastOffset: number; // -1..1
}

export interface CubeLutData {
  title: string;
  size: number;
  data: Float32Array; // size^3 * 3 RGB floats [0..1]
}

export interface GradeParams {
  sourceColorSpace: ColorSpaceId;
  targetColorSpace: ColorSpaceId;
  exposure: number; // -3..3 EV
  contrast: number; // -1..1
  highlights: number; // -1..1
  shadows: number; // -1..1
  shadowsRgb: [number, number, number]; // -1..1 per-channel
  highlightsRgb: [number, number, number]; // -1..1 per-channel
  whites: number; // -1..1
  blacks: number; // -1..1
  temperature: number; // -1..1
  tint: number; // -1..1
  saturation: number; // -1..1
  vibrance: number; // -1..1
  colorMix: number; // 0..1
  lumaMix: number; // 0..1
  lutStrength: number; // 0..1
  lumaCurve: SplinePoint[];
  radianceCurve: SplinePoint[];
  redCurve: SplinePoint[];
  greenCurve: SplinePoint[];
  blueCurve: SplinePoint[];
  hueVectors: HueVectorAdjustment[];
  splitTone: SplitToneParams;
  filmFx: FilmFxParams;
  transform: TransformParams;
  mask: RadialMaskParams;
}

export interface PresetItem {
  id: string;
  name: string;
  category: string;
  description?: string;
  source?: 'builtin' | 'custom' | 'ai';
  grade: Partial<GradeParams>;
}

export type LlmProviderType =
  | 'ollama'
  | 'lmstudio'
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'openrouter'
  | 'groq'
  | 'custom';

export interface LlmProviderConfig {
  provider: LlmProviderType;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
}

export interface BulkImageItem {
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
  grade: GradeParams;
  selected: boolean;
}

export type ScopeMode =
  | 'histogram'
  | 'hue_dist'
  | 'sat_dist'
  | 'luma_dist'
  | 'vectorscope'
  | 'waveform'
  | 'parade'
  | 'neutral_grey'
  | 'skin_tone'
  | 'exposure_zones'
  | 'clipping_zones'
  | 'temperature_map'
  | 'false_colors';

export interface ExportOptions {
  format: 'image/jpeg' | 'image/png' | 'image/webp';
  quality: number; // 0.1..1
  scale: number; // 0.25..1
  lutSize: 16 | 17 | 32 | 33 | 64 | 65;
}
