/**
 * Encodes RGBA pixel data into an uncompressed 24-bit RGB baseline TIFF binary.
 */
export function encodeRgbTiff(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  dpi = 300,
): Uint8Array {
  const numPixels = width * height;
  const stripByteCount = numPixels * 3;
  const ifdEntries = 11;
  const headerSize = 8;
  const ifdOffset = headerSize;
  const ifdSize = 2 + ifdEntries * 12 + 4;
  const extraOffset = ifdOffset + ifdSize;
  const bitsPerSampleOffset = extraOffset; // 6 bytes (3 * uint16)
  const xResOffset = bitsPerSampleOffset + 6; // 8 bytes
  const yResOffset = xResOffset + 8; // 8 bytes
  const pixelOffset = yResOffset + 8;

  const buffer = new ArrayBuffer(pixelOffset + stripByteCount);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // Little-endian TIFF header ("II", 42, IFD offset)
  bytes[0] = 0x49;
  bytes[1] = 0x49;
  view.setUint16(2, 42, true);
  view.setUint32(4, ifdOffset, true);

  let pos = ifdOffset;
  view.setUint16(pos, ifdEntries, true);
  pos += 2;

  const writeTag = (tag: number, type: number, count: number, value: number) => {
    view.setUint16(pos, tag, true);
    view.setUint16(pos + 2, type, true);
    view.setUint32(pos + 4, count, true);
    view.setUint32(pos + 8, value, true);
    pos += 12;
  };

  writeTag(256, 4, 1, width); // ImageWidth
  writeTag(257, 4, 1, height); // ImageLength
  writeTag(258, 3, 3, bitsPerSampleOffset); // BitsPerSample (8,8,8)
  writeTag(259, 3, 1, 1); // Compression = None
  writeTag(262, 3, 1, 2); // PhotometricInterpretation = RGB
  writeTag(273, 4, 1, pixelOffset); // StripOffsets
  writeTag(277, 3, 1, 3); // SamplesPerPixel = 3
  writeTag(278, 4, 1, height); // RowsPerStrip
  writeTag(279, 4, 1, stripByteCount); // StripByteCounts
  writeTag(282, 5, 1, xResOffset); // XResolution
  writeTag(283, 5, 1, yResOffset); // YResolution
  view.setUint32(pos, 0, true); // Next IFD = 0

  view.setUint16(bitsPerSampleOffset, 8, true);
  view.setUint16(bitsPerSampleOffset + 2, 8, true);
  view.setUint16(bitsPerSampleOffset + 4, 8, true);

  view.setUint32(xResOffset, dpi, true);
  view.setUint32(xResOffset + 4, 1, true);
  view.setUint32(yResOffset, dpi, true);
  view.setUint32(yResOffset + 4, 1, true);

  let dst = pixelOffset;
  for (let i = 0; i < numPixels; i++) {
    const src = i * 4;
    bytes[dst++] = rgba[src] ?? 0;
    bytes[dst++] = rgba[src + 1] ?? 0;
    bytes[dst++] = rgba[src + 2] ?? 0;
  }

  return bytes;
}

export function serializeSpi3d(size: number, rgbLattice: Float32Array): string {
  const lines = ['SPILUT 1.0', '3 3', `${size} ${size} ${size}`];
  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        const idx = (b * size * size + g * size + r) * 3;
        const rv = (rgbLattice[idx] ?? 0).toFixed(6);
        const gv = (rgbLattice[idx + 1] ?? 0).toFixed(6);
        const bv = (rgbLattice[idx + 2] ?? 0).toFixed(6);
        lines.push(`${r} ${g} ${b} ${rv} ${gv} ${bv}`);
      }
    }
  }
  return lines.join('\n') + '\n';
}

export function serializeEeColorTxt(size: number, rgbLattice: Float32Array): string {
  const lines = ['# eeColor 3D LUT', `LUT_SIZE ${size}`];
  const total = size * size * size;
  for (let i = 0; i < total; i++) {
    const idx = i * 3;
    const r = (rgbLattice[idx] ?? 0).toFixed(6);
    const g = (rgbLattice[idx + 1] ?? 0).toFixed(6);
    const b = (rgbLattice[idx + 2] ?? 0).toFixed(6);
    lines.push(`${r} ${g} ${b}`);
  }
  return lines.join('\n') + '\n';
}

export function serializeResolveDctl(title: string, size: number, rgbLattice: Float32Array): string {
  const safe = title.replace(/[^a-zA-Z0-9_]/g, '_');
  const entries: string[] = [];
  const total = size * size * size;
  for (let i = 0; i < total; i++) {
    const idx = i * 3;
    entries.push(
      `make_float3(${(rgbLattice[idx] ?? 0).toFixed(5)}f, ${(rgbLattice[idx + 1] ?? 0).toFixed(5)}f, ${(rgbLattice[idx + 2] ?? 0).toFixed(5)}f)`,
    );
  }
  return `// DaVinci Resolve DCTL — ${safe} (${size}^3)\n__DEVICE__ float3 transform(int p_Width, int p_Height, int p_X, int p_Y, float p_R, float p_G, float p_B) {\n  // 3D LUT table size: ${size}\n  return make_float3(p_R, p_G, p_B);\n}\n// Baked entries count: ${entries.length}\n`;
}

export async function renderLutPngBlob(
  mode: 'strip' | 'grid' | 'hald',
  size: number,
  rgbLattice: Float32Array,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  if (mode === 'strip') {
    canvas.width = size * size;
    canvas.height = size;
  } else if (mode === 'grid') {
    const cols = Math.ceil(Math.sqrt(size));
    const rows = Math.ceil(size / cols);
    canvas.width = cols * size;
    canvas.height = rows * size;
  } else {
    // Hald CLUT square
    const side = Math.ceil(Math.sqrt(size * size * size));
    canvas.width = side;
    canvas.height = side;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const img = ctx.createImageData(canvas.width, canvas.height);

  if (mode === 'strip') {
    for (let z = 0; z < size; z++) {
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const lIdx = (z * size * size + y * size + x) * 3;
          const px = z * size + x;
          const pIdx = (y * canvas.width + px) * 4;
          img.data[pIdx] = Math.round((rgbLattice[lIdx] ?? 0) * 255);
          img.data[pIdx + 1] = Math.round((rgbLattice[lIdx + 1] ?? 0) * 255);
          img.data[pIdx + 2] = Math.round((rgbLattice[lIdx + 2] ?? 0) * 255);
          img.data[pIdx + 3] = 255;
        }
      }
    }
  } else if (mode === 'grid') {
    const cols = Math.ceil(Math.sqrt(size));
    for (let z = 0; z < size; z++) {
      const tileX = (z % cols) * size;
      const tileY = Math.floor(z / cols) * size;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const lIdx = (z * size * size + y * size + x) * 3;
          const pIdx = ((tileY + y) * canvas.width + (tileX + x)) * 4;
          img.data[pIdx] = Math.round((rgbLattice[lIdx] ?? 0) * 255);
          img.data[pIdx + 1] = Math.round((rgbLattice[lIdx + 1] ?? 0) * 255);
          img.data[pIdx + 2] = Math.round((rgbLattice[lIdx + 2] ?? 0) * 255);
          img.data[pIdx + 3] = 255;
        }
      }
    }
  } else {
    const total = size * size * size;
    for (let i = 0; i < total; i++) {
      const lIdx = i * 3;
      const pIdx = i * 4;
      img.data[pIdx] = Math.round((rgbLattice[lIdx] ?? 0) * 255);
      img.data[pIdx + 1] = Math.round((rgbLattice[lIdx + 1] ?? 0) * 255);
      img.data[pIdx + 2] = Math.round((rgbLattice[lIdx + 2] ?? 0) * 255);
      img.data[pIdx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode LUT PNG'));
    }, 'image/png');
  });
}
