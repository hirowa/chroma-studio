export const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 a_position;
in vec2 a_texCoord;

out vec2 v_texCoord;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_texCoord = a_texCoord;
}
`;

export const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;
precision highp sampler3D;

in vec2 v_texCoord;
out vec4 outColor;

uniform sampler2D u_image;
uniform sampler2D u_curves; // 256x5 RGBA: row0=luma, row1=radiance, row2=R, row3=G, row4=B (packed as 5 rows)
uniform sampler3D u_lut3d;
uniform int u_hasLut3d;
uniform float u_lutStrength;
uniform sampler3D u_matchLut3d;
uniform int u_hasMatchLut;
uniform vec2 u_texelSize;

// Color Space Transform (IDT & ODT)
uniform mat3 u_cstMatrix;
uniform int u_isLogSource;
uniform mat3 u_odtMatrix;
uniform int u_isLogTarget;

// Primary Tone & Balance
uniform float u_exposure;
uniform float u_contrast;
uniform float u_highlights;
uniform float u_shadows;
uniform vec3 u_shadowsRgb;
uniform vec3 u_highlightsRgb;
uniform float u_whites;
uniform float u_blacks;
uniform float u_temperature;
uniform float u_tint;
uniform float u_saturation;
uniform float u_vibrance;
uniform float u_colorMix;
uniform float u_lumaMix;

// 6 Hue Vectors: vec4(hueCenterDeg, sat, density, hueShiftDeg)
uniform vec4 u_hueVectors[6];

// Split Toning
uniform float u_shadowHue;
uniform float u_shadowAmount;
uniform float u_highlightHue;
uniform float u_highlightAmount;
uniform float u_splitBalance;

// Film & FX
uniform float u_printStrength;
uniform float u_printWarmth;
uniform float u_halationAmount;
uniform float u_halationThreshold;
uniform float u_grainAmount;
uniform float u_grainSize;
uniform float u_diffusionAmount;
uniform float u_relightAmount;
uniform float u_sharpness;

// Transform & Framing
uniform float u_rotationRad;
uniform vec2 u_flip;
uniform vec4 u_cropRect; // x, y, w, h
uniform float u_borderWidth;
uniform vec3 u_borderColor;

// Radial Mask
uniform int u_maskEnabled;
uniform vec2 u_maskCenter;
uniform vec2 u_maskRadius;
uniform float u_maskFeather;
uniform int u_maskInvert;
uniform float u_maskExposure;
uniform float u_maskSaturation;
uniform float u_maskContrast;

// View Controls
uniform int u_bypass;
uniform float u_splitPosition; // < 0 means disabled, 0..1 means wipe X
uniform int u_lutBakeMode; // 1 = bypass spatial FX/transforms and grade v_texCoord as identity
uniform int u_analysisMode; // 0=none, 1=neutral_grey, 2=skin_tone, 3=exposure_zones, 4=clipping_zones, 5=temperature_map, 6=false_colors

float getLuma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

vec3 srgbToLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}

vec3 linearToSrgb(vec3 c) {
  c = max(c, vec3(0.0));
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

vec3 logToLinearApprox(vec3 c) {
  // Smooth cine-log to linear expansion for log color spaces
  return max(vec3(0.0), (pow(vec3(10.0), (c - 0.38) * 2.1) - 0.01) * 0.18);
}

vec3 rgb2hsl(vec3 c) {
  float maxC = max(c.r, max(c.g, c.b));
  float minC = min(c.r, min(c.g, c.b));
  float l = (maxC + minC) * 0.5;
  float d = maxC - minC;
  float s = 0.0;
  float h = 0.0;
  if (d > 1e-5) {
    s = l > 0.5 ? d / (2.0 - maxC - minC) : d / (maxC + minC);
    if (maxC == c.r) h = (c.g - c.b) / d + (c.g < c.b ? 6.0 : 0.0);
    else if (maxC == c.g) h = (c.b - c.r) / d + 2.0;
    else h = (c.r - c.g) / d + 4.0;
    h /= 6.0;
  }
  return vec3(h, s, l);
}

float hue2rgb(float p, float q, float t) {
  if (t < 0.0) t += 1.0;
  if (t > 1.0) t -= 1.0;
  if (t < 1.0 / 6.0) return p + (q - p) * 6.0 * t;
  if (t < 0.5) return q;
  if (t < 2.0 / 3.0) return p + (q - p) * (2.0 / 3.0 - t) * 6.0;
  return p;
}

vec3 hsl2rgb(vec3 hsl) {
  float h = hsl.x;
  float s = hsl.y;
  float l = hsl.z;
  if (s <= 1e-5) return vec3(l);
  float q = l < 0.5 ? l * (1.0 + s) : l + s - l * s;
  float p = 2.0 * l - q;
  return vec3(
    hue2rgb(p, q, h + 1.0 / 3.0),
    hue2rgb(p, q, h),
    hue2rgb(p, q, h - 1.0 / 3.0)
  );
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float sampleCurve(float x, float rowY) {
  return texture(u_curves, vec2(clamp(x, 0.0, 1.0), rowY)).r;
}

vec3 applyGrade(vec3 src, vec2 uv) {
  vec3 c = src;

  // 1. Color Space Transform
  if (u_isLogSource == 1) {
    c = logToLinearApprox(c);
    c = clamp(u_cstMatrix * c, 0.0, 4.0);
    c = linearToSrgb(c / (1.0 + c)); // Filmic roll-off
  } else {
    vec3 lin = srgbToLinear(c);
    lin = max(vec3(0.0), u_cstMatrix * lin);
    c = linearToSrgb(lin);
  }

  // 1b. AI Color Match 3D LUT (blended independently by Color & Tone sliders)
  if (u_hasMatchLut == 1) {
    vec3 mLut = texture(u_matchLut3d, clamp(c, 0.0, 1.0)).rgb;
    float baseL = getLuma(c);
    float mL = getLuma(mLut);
    vec3 baseC = c - baseL;
    vec3 mC = mLut - mL;
    c = clamp(mix(baseL, mL, u_lumaMix) + mix(baseC, mC, u_colorMix), 0.0, 1.0);
  }

  // 2. Exposure (EV in linear-like domain)
  if (abs(u_exposure) > 1e-4) {
    vec3 lin = srgbToLinear(c) * pow(2.0, u_exposure);
    c = linearToSrgb(lin);
  }

  // 3. White Balance (Temperature & Tint)
  c.r *= 1.0 + u_temperature * 0.18 + u_tint * 0.06;
  c.g *= 1.0 - u_tint * 0.14;
  c.b *= 1.0 - u_temperature * 0.18 + u_tint * 0.06;
  c = clamp(c, 0.0, 1.0);

  // 4. Highlights / Shadows / Whites / Blacks
  float luma = getLuma(c);
  float shadowMask = pow(1.0 - luma, 2.2);
  float highlightMask = pow(luma, 2.2);
  c += c * ((u_shadows + u_shadowsRgb) * 0.45 * shadowMask);
  c += (1.0 - c) * ((u_highlights + u_highlightsRgb) * 0.45 * highlightMask);
  c += u_whites * 0.18 * smoothstep(0.55, 1.0, luma);
  c += u_blacks * 0.18 * (1.0 - smoothstep(0.0, 0.45, luma));
  c = clamp(c, 0.0, 1.0);

  // 5. Contrast (pivoted around 0.5)
  if (abs(u_contrast) > 1e-4) {
    float k = 1.0 + u_contrast * 0.85;
    c = clamp((c - 0.5) * k + 0.5, 0.0, 1.0);
  }

  // 6. Curves: Luma (0.1), Radiance (0.3), R (0.5), G (0.7), B (0.9)
  float curLuma = getLuma(c);
  float mappedLuma = sampleCurve(curLuma, 0.1);
  float lumaScale = curLuma > 1e-4 ? mappedLuma / curLuma : 1.0;
  c = clamp(c * mix(1.0, lumaScale, 0.9), 0.0, 1.0);

  float radLuma = getLuma(c);
  float radVal = sampleCurve(radLuma, 0.3);
  c = clamp(c + (radVal - radLuma) * 0.75, 0.0, 1.0);

  c.r = sampleCurve(c.r, 0.5);
  c.g = sampleCurve(c.g, 0.7);
  c.b = sampleCurve(c.b, 0.9);

  // 7. 6-Sector Hue Vectors (Density vs Hue, Saturation, Hue Shift)
  vec3 hsl = rgb2hsl(c);
  float hueDeg = hsl.x * 360.0;
  for (int i = 0; i < 6; i++) {
    vec4 hv = u_hueVectors[i];
    float dist = abs(mod(hueDeg - hv.x + 180.0, 360.0) - 180.0);
    float w = smoothstep(42.0, 0.0, dist);
    if (w > 0.001) {
      hsl.x = fract(hsl.x + (hv.w / 360.0) * w);
      hsl.y = clamp(hsl.y * (1.0 + hv.y * w), 0.0, 1.0);
      hsl.z = clamp(hsl.z * (1.0 - hv.z * 0.35 * w), 0.0, 1.0);
    }
  }
  c = hsl2rgb(hsl);

  // 8. Vibrance & Global Saturation
  float l2 = getLuma(c);
  float maxCh = max(c.r, max(c.g, c.b));
  float minCh = min(c.r, min(c.g, c.b));
  float satLevel = maxCh - minCh;
  float vibFactor = 1.0 + u_vibrance * (1.0 - satLevel);
  c = mix(vec3(l2), c, vibFactor);
  c = mix(vec3(l2), c, 1.0 + u_saturation);
  c = clamp(c, 0.0, 1.0);

  // 9. Split Toning
  if (u_shadowAmount > 1e-4 || u_highlightAmount > 1e-4) {
    float lum = getLuma(c);
    float pivot = clamp(0.5 + u_splitBalance * 0.25, 0.15, 0.85);
    float sW = smoothstep(pivot, 0.0, lum) * u_shadowAmount;
    float hW = smoothstep(pivot, 1.0, lum) * u_highlightAmount;
    vec3 sTint = hsl2rgb(vec3(u_shadowHue / 360.0, 0.75, 0.5));
    vec3 hTint = hsl2rgb(vec3(u_highlightHue / 360.0, 0.75, 0.5));
    c = mix(c, c * (0.65 + sTint * 0.7), sW * 0.65);
    c = mix(c, c + (hTint - 0.5) * 0.35, hW * 0.65);
    c = clamp(c, 0.0, 1.0);
  }

  // 10. Analog Print Film Emulation
  if (u_printStrength > 1e-4) {
    vec3 film = c * c * (3.0 - 2.0 * c); // Gentle S-toe/shoulder
    film.r *= 1.0 + u_printWarmth * 0.08;
    film.b *= 1.0 - u_printWarmth * 0.08;
    c = mix(c, clamp(film, 0.0, 1.0), u_printStrength);
  }

  // 11. External 3D LUT
  if (u_hasLut3d == 1 && u_lutStrength > 1e-4) {
    vec3 lutColor = texture(u_lut3d, clamp(c, 0.0, 1.0)).rgb;
    c = mix(c, lutColor, u_lutStrength);
  }

  // 12. Radial Local Mask
  if (u_lutBakeMode == 0 && u_maskEnabled == 1) {
    vec2 d = (uv - u_maskCenter) / max(u_maskRadius, vec2(0.02));
    float dist = length(d);
    float maskW = 1.0 - smoothstep(1.0 - u_maskFeather, 1.0, dist);
    if (u_maskInvert == 1) maskW = 1.0 - maskW;
    if (maskW > 0.001) {
      vec3 m = c;
      if (abs(u_maskExposure) > 1e-4) {
        m = linearToSrgb(srgbToLinear(m) * pow(2.0, u_maskExposure));
      }
      if (abs(u_maskContrast) > 1e-4) {
        m = clamp((m - 0.5) * (1.0 + u_maskContrast * 0.8) + 0.5, 0.0, 1.0);
      }
      float ml = getLuma(m);
      m = mix(vec3(ml), m, 1.0 + u_maskSaturation);
      c = mix(c, clamp(m, 0.0, 1.0), maskW);
    }
  }

  // 13. Color / Luma Mix against source
  float srcLuma = getLuma(src);
  float outLuma = getLuma(c);
  vec3 outChroma = c - outLuma;
  vec3 srcChroma = src - srcLuma;
  float finalLuma = mix(srcLuma, outLuma, u_lumaMix);
  vec3 finalChroma = mix(srcChroma, outChroma, u_colorMix);
  c = clamp(finalLuma + finalChroma, 0.0, 1.0);

  // 14. Output Color Space Transform (ODT)
  vec3 odtLin = u_odtMatrix * srgbToLinear(c);
  if (u_isLogTarget == 1) {
    c = clamp(0.38 + log(max(odtLin / 0.18, vec3(0.0)) + 0.01) / (log(10.0) * 2.1), 0.0, 1.0);
  } else {
    c = clamp(linearToSrgb(max(odtLin, vec3(0.0))), 0.0, 1.0);
  }

  return c;
}

vec2 transformUv(vec2 uv) {
  vec2 p = uv;
  if (u_flip.x < 0.0) p.x = 1.0 - p.x;
  if (u_flip.y < 0.0) p.y = 1.0 - p.y;

  // Apply crop
  p = u_cropRect.xy + p * u_cropRect.zw;

  // Apply rotation around center
  if (abs(u_rotationRad) > 1e-4) {
    vec2 centered = p - 0.5;
    float cs = cos(u_rotationRad);
    float sn = sin(u_rotationRad);
    p = vec2(centered.x * cs - centered.y * sn, centered.x * sn + centered.y * cs) + 0.5;
  }
  return p;
}

void main() {
  if (u_lutBakeMode == 1) {
    vec3 identity = vec3(v_texCoord.x, v_texCoord.y, 0.0);
    // Note: in bake mode, u_lutStrength still works and z is passed via u_splitPosition
    identity.z = u_splitPosition;
    outColor = vec4(applyGrade(identity, v_texCoord), 1.0);
    return;
  }

  // Border check
  if (u_borderWidth > 0.001) {
    if (
      v_texCoord.x < u_borderWidth ||
      v_texCoord.x > 1.0 - u_borderWidth ||
      v_texCoord.y < u_borderWidth ||
      v_texCoord.y > 1.0 - u_borderWidth
    ) {
      outColor = vec4(u_borderColor, 1.0);
      return;
    }
  }

  vec2 uv = transformUv(v_texCoord);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    outColor = vec4(0.08, 0.08, 0.09, 1.0);
    return;
  }

  vec3 src = texture(u_image, uv).rgb;

  if (u_bypass == 1 || (u_splitPosition >= 0.0 && v_texCoord.x < u_splitPosition)) {
    outColor = vec4(src, 1.0);
    return;
  }

  vec3 graded = applyGrade(src, uv);

  // Spatial FX: Sharpness, Halation, Diffusion, Relight, Grain
  if (u_sharpness > 1e-4) {
    vec3 blur = (
      texture(u_image, uv + vec2(u_texelSize.x, 0.0)).rgb +
      texture(u_image, uv - vec2(u_texelSize.x, 0.0)).rgb +
      texture(u_image, uv + vec2(0.0, u_texelSize.y)).rgb +
      texture(u_image, uv - vec2(0.0, u_texelSize.y)).rgb
    ) * 0.25;
    graded = clamp(graded + (src - blur) * u_sharpness * 1.4, 0.0, 1.0);
  }

  if (u_halationAmount > 1e-4 || u_diffusionAmount > 1e-4) {
    vec3 haloAccum = vec3(0.0);
    float radius = 4.0;
    for (int x = -1; x <= 1; x++) {
      for (int y = -1; y <= 1; y++) {
        vec3 s = texture(u_image, uv + vec2(float(x), float(y)) * u_texelSize * radius).rgb;
        haloAccum += s;
      }
    }
    haloAccum /= 9.0;
    float haloLum = getLuma(haloAccum);
    if (u_halationAmount > 1e-4) {
      float trigger = smoothstep(u_halationThreshold, 1.0, haloLum);
      graded += vec3(1.0, 0.28, 0.08) * trigger * u_halationAmount * 0.65;
    }
    if (u_diffusionAmount > 1e-4) {
      graded = mix(graded, max(graded, haloAccum * 1.05), u_diffusionAmount * 0.45);
    }
  }

  if (abs(u_relightAmount) > 1e-4) {
    float distCenter = length(v_texCoord - 0.5) * 1.414;
    float falloff = 1.0 - smoothstep(0.15, 1.1, distCenter);
    graded *= 1.0 + u_relightAmount * (falloff - 0.45) * 0.55;
  }

  if (u_grainAmount > 1e-4) {
    vec2 grainCoord = floor((uv / max(u_texelSize, vec2(1e-5))) / max(u_grainSize, 0.5));
    float n = hash12(grainCoord) - 0.5;
    float midWeight = 1.0 - abs(getLuma(graded) - 0.5) * 1.4;
    graded += n * u_grainAmount * 0.16 * max(0.25, midWeight);
  }

  vec3 finalCol = clamp(graded, 0.0, 1.0);

  if (u_analysisMode > 0) {
    float l = getLuma(finalCol);
    vec3 hslA = rgb2hsl(finalCol);
    if (u_analysisMode == 1) {
      // Neutral Grey Mask: highlight low-saturation neutral pixels
      float isGrey = 1.0 - smoothstep(0.03, 0.14, hslA.y);
      finalCol = mix(vec3(l * 0.35), vec3(0.15, 0.85, 0.95), isGrey);
    } else if (u_analysisMode == 2) {
      // Skin Tone Mask: highlight skin-tone hue range (~5..45 deg)
      float deg = hslA.x * 360.0;
      float dSkin = abs(mod(deg - 24.0 + 180.0, 360.0) - 180.0);
      float isSkin = (1.0 - smoothstep(14.0, 26.0, dSkin)) * smoothstep(0.08, 0.22, hslA.y) * smoothstep(0.08, 0.2, hslA.z);
      finalCol = mix(vec3(l * 0.35), vec3(0.98, 0.65, 0.25), isSkin);
    } else if (u_analysisMode == 3) {
      // Exposure Zones (11 IRE bands)
      float zone = floor(l * 10.0) / 10.0;
      finalCol = hsl2rgb(vec3(0.68 - zone * 0.65, 0.85, 0.5));
    } else if (u_analysisMode == 4) {
      // Clipping Zones: blue for crushed blacks, red for blown whites
      if (finalCol.r <= 0.01 && finalCol.g <= 0.01 && finalCol.b <= 0.01) {
        finalCol = vec3(0.1, 0.45, 1.0);
      } else if (finalCol.r >= 0.99 && finalCol.g >= 0.99 && finalCol.b >= 0.99) {
        finalCol = vec3(1.0, 0.12, 0.12);
      } else {
        finalCol = vec3(l * 0.55);
      }
    } else if (u_analysisMode == 5) {
      // Temperature Map: cool (blue) vs warm (amber)
      float warm = clamp((finalCol.r - finalCol.b) * 1.8 + 0.5, 0.0, 1.0);
      finalCol = mix(vec3(0.15, 0.5, 0.95), vec3(0.98, 0.55, 0.12), warm);
    } else if (u_analysisMode == 6) {
      // False Colors (IRE exposure meter)
      if (l < 0.04) finalCol = vec3(0.45, 0.1, 0.8);
      else if (l < 0.18) finalCol = vec3(0.1, 0.35, 0.95);
      else if (l < 0.42) finalCol = vec3(0.15, 0.72, 0.45);
      else if (l < 0.58) finalCol = vec3(0.55, 0.55, 0.55);
      else if (l < 0.78) finalCol = vec3(0.95, 0.75, 0.2);
      else if (l < 0.94) finalCol = vec3(0.98, 0.42, 0.15);
      else finalCol = vec3(1.0, 0.1, 0.15);
    }
  }

  outColor = vec4(finalCol, 1.0);
}
`;
