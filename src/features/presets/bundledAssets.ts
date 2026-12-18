import { parsePresetFileContent } from '@/features/presets/presetLoader';
import type { MatchReferenceItem } from '@/features/color-engine/ColorMatchPanel';
import type { PresetItem } from '@/types/grade';

const bundledPresetRaw = import.meta.glob<string>('/src/assets/presets/*.json', {
  eager: true,
  query: '?raw',
  import: 'default',
});

const bundledMatchRefUrls = import.meta.glob<string>(
  '/src/assets/match-refs/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}',
  {
    eager: true,
    import: 'default',
  },
);

export function loadBundledPresets(): PresetItem[] {
  const results: PresetItem[] = [];
  for (const [path, raw] of Object.entries(bundledPresetRaw)) {
    const fileName = path.split('/').pop() ?? 'presets.json';
    try {
      results.push(...parsePresetFileContent(fileName, raw));
    } catch {
      // Ignore malformed bundled JSON
    }
  }
  return results;
}

export function loadBundledMatchRefs(): MatchReferenceItem[] {
  return Object.entries(bundledMatchRefUrls)
    .map(([path, url]) => {
      const file = path.split('/').pop() ?? 'ref';
      const name = file.replace(/\.[^.]+$/, '');
      return {
        id: `bundled-ref-${name}`,
        name,
        dataUrl: url,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
