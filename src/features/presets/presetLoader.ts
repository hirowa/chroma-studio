import type { PresetItem } from '@/types/grade';

interface LegacyPresetEntry {
  name?: string;
  data?: {
    c?: {
      colorMix?: number;
      lumaMix?: number;
    };
    s?: {
      colorVolume?: [number, number];
      colorBalance?: [number, number];
      shadows?: [number, number];
      highlights?: [number, number];
      shadowMapVectors?: [number, number][];
    };
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function convertLegacyEntry(entry: LegacyPresetEntry, category: string, index: number): PresetItem | null {
  if (!entry.name || !entry.data?.s) return null;
  const s = entry.data.s;
  const c = entry.data.c;

  const vol = s.colorVolume ?? [0.5, 0.5];
  const bal = s.colorBalance ?? [0.5, 0.5];
  const sh = s.shadows ?? [0.5, 0];
  const hi = s.highlights ?? [0.5, 0];

  // Map normalized [0..1] legacy coordinates into our clean-room shader parameter ranges
  const saturation = clamp((vol[0] - 0.5) * 1.4, -1, 1);
  const exposure = clamp((vol[1] - 0.5) * 2.2, -3, 3);
  const temperature = clamp((bal[0] - 0.5) * 1.4, -1, 1);
  const tint = clamp((bal[1] - 0.5) * 1.4, -1, 1);

  const shadowHue = clamp(sh[0] * 360, 0, 360);
  const shadowAmount = clamp(sh[1] * 0.7, 0, 1);
  const highlightHue = clamp(hi[0] * 360, 0, 360);
  const highlightAmount = clamp(hi[1] * 0.7, 0, 1);

  const hueVectors = (s.shadowMapVectors ?? []).slice(0, 6).map(([deg, mag], i) => ({
    hueCenter: i * 60,
    saturation: clamp((mag - 1) * 0.5, -1, 1),
    density: clamp((mag - 1) * 0.35, -1, 1),
    hueShift: clamp(((deg - i * 60 + 180) % 360) - 180, -30, 30),
  }));

  return {
    id: `pack-${category}-${index}-${entry.name.replace(/[^a-z0-9]+/gi, '-')}`,
    name: entry.name,
    category,
    source: 'custom',
    grade: {
      colorMix: c?.colorMix ?? 1,
      lumaMix: c?.lumaMix ?? 1,
      exposure: Number(exposure.toFixed(3)),
      saturation: Number(saturation.toFixed(3)),
      temperature: Number(temperature.toFixed(3)),
      tint: Number(tint.toFixed(3)),
      splitTone: {
        shadowHue: Math.round(shadowHue),
        shadowAmount: Number(shadowAmount.toFixed(3)),
        highlightHue: Math.round(highlightHue),
        highlightAmount: Number(highlightAmount.toFixed(3)),
        balance: 0,
      },
      ...(hueVectors.length === 6 ? { hueVectors } : {}),
    },
  };
}

export function parsePresetFileContent(fileName: string, content: string): PresetItem[] {
  const category = fileName.replace(/\.json$/i, '').trim() || 'Custom';
  const parsed = JSON.parse(content) as unknown;
  const items = Array.isArray(parsed) ? parsed : [parsed];
  const results: PresetItem[] = [];

  for (let i = 0; i < items.length; i++) {
    const raw = items[i] as Record<string, unknown>;
    if (!raw || typeof raw !== 'object') continue;

    // Clean-room PresetItem format
    if (typeof raw.name === 'string' && raw.grade && typeof raw.grade === 'object') {
      results.push({
        id: typeof raw.id === 'string' ? raw.id : `json-${category}-${i}`,
        name: raw.name,
        category: typeof raw.category === 'string' ? raw.category : category,
        description: typeof raw.description === 'string' ? raw.description : undefined,
        source: 'custom',
        grade: raw.grade as PresetItem['grade'],
      });
      continue;
    }

    // Legacy JSON preset format
    const converted = convertLegacyEntry(raw as LegacyPresetEntry, category, i);
    if (converted) {
      results.push(converted);
    }
  }

  return results;
}
