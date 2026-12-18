import type { SplinePoint } from '@/types/grade';

/**
 * Evaluates a monotone cubic Hermite spline (Fritsch-Carlson) over [0, 1]
 * into a 256-sample lookup table for GPU 1D curve textures.
 */
export function buildSplineLut256(rawPoints: SplinePoint[]): Uint8Array {
  const lut = new Uint8Array(256);
  const points = [...rawPoints]
    .map((p) => ({
      x: Math.min(1, Math.max(0, p.x)),
      y: Math.min(1, Math.max(0, p.y)),
    }))
    .sort((a, b) => a.x - b.x);

  if (points.length === 0) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }

  if (points.length === 1) {
    const val = Math.round(points[0]!.y * 255);
    lut.fill(val);
    return lut;
  }

  const n = points.length;
  const dx = new Float64Array(n - 1);
  const dy = new Float64Array(n - 1);
  const slopes = new Float64Array(n - 1);

  for (let i = 0; i < n - 1; i++) {
    dx[i] = Math.max(1e-5, points[i + 1]!.x - points[i]!.x);
    dy[i] = points[i + 1]!.y - points[i]!.y;
    slopes[i] = dy[i]! / dx[i]!;
  }

  const tangents = new Float64Array(n);
  tangents[0] = slopes[0]!;
  tangents[n - 1] = slopes[n - 2]!;

  for (let i = 1; i < n - 1; i++) {
    const m0 = slopes[i - 1]!;
    const m1 = slopes[i]!;
    if (m0 * m1 <= 0) {
      tangents[i] = 0;
    } else {
      const w1 = 2 * dx[i]! + dx[i - 1]!;
      const w2 = dx[i]! + 2 * dx[i - 1]!;
      tangents[i] = (w1 + w2) / (w1 / m0 + w2 / m1);
    }
  }

  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    let y: number;

    if (x <= points[0]!.x) {
      y = points[0]!.y;
    } else if (x >= points[n - 1]!.x) {
      y = points[n - 1]!.y;
    } else {
      let seg = 0;
      for (let j = 0; j < n - 1; j++) {
        if (x >= points[j]!.x && x <= points[j + 1]!.x) {
          seg = j;
          break;
        }
      }
      const h = dx[seg]!;
      const t = (x - points[seg]!.x) / h;
      const t2 = t * t;
      const t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1;
      const h10 = t3 - 2 * t2 + t;
      const h01 = -2 * t3 + 3 * t2;
      const h11 = t3 - t2;

      y =
        h00 * points[seg]!.y +
        h10 * h * tangents[seg]! +
        h01 * points[seg + 1]!.y +
        h11 * h * tangents[seg + 1]!;
    }

    lut[i] = Math.round(Math.min(1, Math.max(0, y)) * 255);
  }

  return lut;
}
