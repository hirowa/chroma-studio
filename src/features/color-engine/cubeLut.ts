import type { CubeLutData } from '@/types/grade';

/**
 * Parses an industry-standard .cube 3D LUT file into a Float32Array RGB lattice.
 */
export function parseCubeLut(text: string, fallbackTitle = 'Imported LUT'): CubeLutData {
  const lines = text.split(/\r?\n/);
  let title = fallbackTitle;
  let size = 0;
  const values: number[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    if (line.startsWith('TITLE')) {
      title = line.replace(/^TITLE\s+/, '').replace(/^"|"$/g, '') || fallbackTitle;
      continue;
    }

    if (line.startsWith('LUT_3D_SIZE')) {
      size = parseInt(line.split(/\s+/)[1] ?? '0', 10);
      continue;
    }

    if (
      line.startsWith('DOMAIN_MIN') ||
      line.startsWith('DOMAIN_MAX') ||
      line.startsWith('LUT_1D_SIZE')
    ) {
      continue;
    }

    const parts = line.split(/\s+/);
    if (parts.length >= 3) {
      const r = Number(parts[0]);
      const g = Number(parts[1]);
      const b = Number(parts[2]);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        values.push(r, g, b);
      }
    }
  }

  if (size <= 1 || values.length < size * size * size * 3) {
    throw new Error(`Invalid .cube 3D LUT (size=${size}, entries=${values.length / 3}).`);
  }

  return {
    title,
    size,
    data: new Float32Array(values.slice(0, size * size * size * 3)),
  };
}

/**
 * Serializes an evaluated RGB lattice into a standard Adobe/Resolve .cube file.
 */
export function serializeCubeLut(
  title: string,
  size: number,
  rgbLattice: Float32Array,
): string {
  const header = [
    `TITLE "${title.replace(/"/g, "'")}"`,
    `LUT_3D_SIZE ${size}`,
    'DOMAIN_MIN 0.0 0.0 0.0',
    'DOMAIN_MAX 1.0 1.0 1.0',
    '',
  ];

  const rows: string[] = [];
  const total = size * size * size;
  for (let i = 0; i < total; i++) {
    const idx = i * 3;
    const r = Math.min(1, Math.max(0, rgbLattice[idx] ?? 0)).toFixed(6);
    const g = Math.min(1, Math.max(0, rgbLattice[idx + 1] ?? 0)).toFixed(6);
    const b = Math.min(1, Math.max(0, rgbLattice[idx + 2] ?? 0)).toFixed(6);
    rows.push(`${r} ${g} ${b}`);
  }

  return header.join('\n') + rows.join('\n') + '\n';
}
