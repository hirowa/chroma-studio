import { COLOR_SPACES } from '@/features/color-engine/colorSpaces';
import { FRAGMENT_SHADER_SRC, VERTEX_SHADER_SRC } from '@/features/color-engine/shaders';
import { buildSplineLut256 } from '@/features/color-engine/spline';
import type { CubeLutData, GradeParams } from '@/types/grade';

function hexToRgbNorm(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0.08, 0.08, 0.09];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [
    Number.isFinite(r) ? r : 0.08,
    Number.isFinite(g) ? g : 0.08,
    Number.isFinite(b) ? b : 0.09,
  ];
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Failed to create WebGL2 shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? 'Unknown shader compile error';
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

export class WebGLColorRenderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly vao: WebGLVertexArrayObject;
  private readonly imageTexture: WebGLTexture;
  private readonly curvesTexture: WebGLTexture;
  private readonly lut3dTexture: WebGLTexture;
  private readonly matchLut3dTexture: WebGLTexture;
  private hasLut3d = false;
  private hasMatchLut = false;
  private imageWidth = 1;
  private imageHeight = 1;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      preserveDrawingBuffer: true,
      antialias: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 hardware acceleration is unavailable in this environment.');
    }
    this.gl = gl;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    const program = gl.createProgram();
    if (!program) throw new Error('Failed to create WebGL2 program');
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program) ?? 'Program link error';
      throw new Error(log);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    this.program = program;

    // Full-screen quad
    const vao = gl.createVertexArray();
    if (!vao) throw new Error('Failed to create VAO');
    this.vao = vao;
    gl.bindVertexArray(vao);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const quad = new Float32Array([
      -1, -1, 0, 1,
       1, -1, 1, 1,
      -1,  1, 0, 0,
       1,  1, 1, 0,
    ]);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(program, 'a_position');
    const texLoc = gl.getAttribLocation(program, 'a_texCoord');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(texLoc);
    gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 16, 8);

    this.imageTexture = this.createTexture2D(gl.LINEAR, gl.CLAMP_TO_EDGE);
    this.curvesTexture = this.createTexture2D(gl.LINEAR, gl.CLAMP_TO_EDGE);

    const lutTex = gl.createTexture();
    if (!lutTex) throw new Error('Failed to create 3D LUT texture');
    this.lut3dTexture = lutTex;
    gl.bindTexture(gl.TEXTURE_3D, lutTex);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);

    const matchTex = gl.createTexture();
    if (!matchTex) throw new Error('Failed to create Match 3D LUT texture');
    this.matchLut3dTexture = matchTex;
    gl.bindTexture(gl.TEXTURE_3D, matchTex);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
  }

  private createTexture2D(filter: number, wrap: number): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture();
    if (!tex) throw new Error('Failed to create 2D texture');
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return tex;
  }

  public setImage(source: TexImageSource, width: number, height: number): void {
    const gl = this.gl;
    this.imageWidth = Math.max(1, width);
    this.imageHeight = Math.max(1, height);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  public setLut3d(lut: CubeLutData | null): void {
    if (!lut) {
      this.hasLut3d = false;
      return;
    }
    this.uploadLut3d(this.lut3dTexture, lut);
    this.hasLut3d = true;
  }

  public setMatchLut3d(lut: CubeLutData | null): void {
    if (!lut) {
      this.hasMatchLut = false;
      return;
    }
    this.uploadLut3d(this.matchLut3dTexture, lut);
    this.hasMatchLut = true;
  }

  private uploadLut3d(tex: WebGLTexture, lut: CubeLutData): void {
    const gl = this.gl;
    const { size, data } = lut;
    const rgba = new Uint8Array(size * size * size * 4);
    for (let i = 0; i < size * size * size; i++) {
      rgba[i * 4] = Math.round(Math.min(1, Math.max(0, data[i * 3] ?? 0)) * 255);
      rgba[i * 4 + 1] = Math.round(Math.min(1, Math.max(0, data[i * 3 + 1] ?? 0)) * 255);
      rgba[i * 4 + 2] = Math.round(Math.min(1, Math.max(0, data[i * 3 + 2] ?? 0)) * 255);
      rgba[i * 4 + 3] = 255;
    }
    gl.bindTexture(gl.TEXTURE_3D, tex);
    gl.texImage3D(
      gl.TEXTURE_3D,
      0,
      gl.RGBA,
      size,
      size,
      size,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      rgba,
    );
  }

  private uploadCurves(grade: GradeParams): void {
    const gl = this.gl;
    const luma = buildSplineLut256(grade.lumaCurve);
    const rad = buildSplineLut256(grade.radianceCurve);
    const r = buildSplineLut256(grade.redCurve);
    const g = buildSplineLut256(grade.greenCurve);
    const b = buildSplineLut256(grade.blueCurve);

    const rows = [luma, rad, r, g, b];
    const texData = new Uint8Array(256 * 5 * 4);
    for (let row = 0; row < 5; row++) {
      const src = rows[row]!;
      for (let x = 0; x < 256; x++) {
        const idx = (row * 256 + x) * 4;
        const val = src[x] ?? x;
        texData[idx] = val;
        texData[idx + 1] = val;
        texData[idx + 2] = val;
        texData[idx + 3] = 255;
      }
    }

    gl.bindTexture(gl.TEXTURE_2D, this.curvesTexture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      256,
      5,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      texData,
    );
  }

  private bindUniforms(
    grade: GradeParams,
    bypass: boolean,
    splitPosition: number,
    lutBakeMode: boolean,
    analysisMode = 0,
  ): void {
    const gl = this.gl;
    const p = this.program;
    gl.useProgram(p);

    this.uploadCurves(grade);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTexture);
    gl.uniform1i(gl.getUniformLocation(p, 'u_image'), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.curvesTexture);
    gl.uniform1i(gl.getUniformLocation(p, 'u_curves'), 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_3D, this.lut3dTexture);
    gl.uniform1i(gl.getUniformLocation(p, 'u_lut3d'), 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_3D, this.matchLut3dTexture);
    gl.uniform1i(gl.getUniformLocation(p, 'u_matchLut3d'), 3);

    gl.uniform1i(gl.getUniformLocation(p, 'u_hasLut3d'), this.hasLut3d ? 1 : 0);
    gl.uniform1i(gl.getUniformLocation(p, 'u_hasMatchLut'), this.hasMatchLut ? 1 : 0);
    gl.uniform1f(gl.getUniformLocation(p, 'u_lutStrength'), grade.lutStrength);
    gl.uniform2f(
      gl.getUniformLocation(p, 'u_texelSize'),
      1 / this.imageWidth,
      1 / this.imageHeight,
    );

    const cst = COLOR_SPACES[grade.sourceColorSpace];
    gl.uniformMatrix3fv(
      gl.getUniformLocation(p, 'u_cstMatrix'),
      true,
      new Float32Array(cst.toLinearSrgb),
    );
    gl.uniform1i(gl.getUniformLocation(p, 'u_isLogSource'), cst.isLog ? 1 : 0);

    const odt = COLOR_SPACES[grade.targetColorSpace];
    gl.uniformMatrix3fv(
      gl.getUniformLocation(p, 'u_odtMatrix'),
      true,
      new Float32Array(odt.fromLinearSrgb),
    );
    gl.uniform1i(gl.getUniformLocation(p, 'u_isLogTarget'), odt.isLog ? 1 : 0);

    gl.uniform1f(gl.getUniformLocation(p, 'u_exposure'), grade.exposure);
    gl.uniform1f(gl.getUniformLocation(p, 'u_contrast'), grade.contrast);
    gl.uniform1f(gl.getUniformLocation(p, 'u_highlights'), grade.highlights);
    gl.uniform1f(gl.getUniformLocation(p, 'u_shadows'), grade.shadows);
    const sRgb = grade.shadowsRgb ?? [0, 0, 0];
    const hRgb = grade.highlightsRgb ?? [0, 0, 0];
    gl.uniform3f(gl.getUniformLocation(p, 'u_shadowsRgb'), sRgb[0], sRgb[1], sRgb[2]);
    gl.uniform3f(gl.getUniformLocation(p, 'u_highlightsRgb'), hRgb[0], hRgb[1], hRgb[2]);
    gl.uniform1f(gl.getUniformLocation(p, 'u_whites'), grade.whites);
    gl.uniform1f(gl.getUniformLocation(p, 'u_blacks'), grade.blacks);
    gl.uniform1f(gl.getUniformLocation(p, 'u_temperature'), grade.temperature);
    gl.uniform1f(gl.getUniformLocation(p, 'u_tint'), grade.tint);
    gl.uniform1f(gl.getUniformLocation(p, 'u_saturation'), grade.saturation);
    gl.uniform1f(gl.getUniformLocation(p, 'u_vibrance'), grade.vibrance);
    gl.uniform1f(gl.getUniformLocation(p, 'u_colorMix'), grade.colorMix);
    gl.uniform1f(gl.getUniformLocation(p, 'u_lumaMix'), grade.lumaMix);

    const hvFlat = new Float32Array(24);
    for (let i = 0; i < 6; i++) {
      const hv = grade.hueVectors[i];
      if (hv) {
        hvFlat[i * 4] = hv.hueCenter;
        hvFlat[i * 4 + 1] = hv.saturation;
        hvFlat[i * 4 + 2] = hv.density;
        hvFlat[i * 4 + 3] = hv.hueShift;
      }
    }
    gl.uniform4fv(gl.getUniformLocation(p, 'u_hueVectors'), hvFlat);

    gl.uniform1f(gl.getUniformLocation(p, 'u_shadowHue'), grade.splitTone.shadowHue);
    gl.uniform1f(gl.getUniformLocation(p, 'u_shadowAmount'), grade.splitTone.shadowAmount);
    gl.uniform1f(gl.getUniformLocation(p, 'u_highlightHue'), grade.splitTone.highlightHue);
    gl.uniform1f(gl.getUniformLocation(p, 'u_highlightAmount'), grade.splitTone.highlightAmount);
    gl.uniform1f(gl.getUniformLocation(p, 'u_splitBalance'), grade.splitTone.balance);

    gl.uniform1f(gl.getUniformLocation(p, 'u_printStrength'), grade.filmFx.printStrength);
    gl.uniform1f(gl.getUniformLocation(p, 'u_printWarmth'), grade.filmFx.printWarmth);
    gl.uniform1f(gl.getUniformLocation(p, 'u_halationAmount'), grade.filmFx.halationAmount);
    gl.uniform1f(gl.getUniformLocation(p, 'u_halationThreshold'), grade.filmFx.halationThreshold);
    gl.uniform1f(gl.getUniformLocation(p, 'u_grainAmount'), grade.filmFx.grainAmount);
    gl.uniform1f(gl.getUniformLocation(p, 'u_grainSize'), grade.filmFx.grainSize);
    gl.uniform1f(gl.getUniformLocation(p, 'u_diffusionAmount'), grade.filmFx.diffusionAmount);
    gl.uniform1f(gl.getUniformLocation(p, 'u_relightAmount'), grade.filmFx.relightAmount);
    gl.uniform1f(gl.getUniformLocation(p, 'u_sharpness'), grade.filmFx.sharpness);

    gl.uniform1f(
      gl.getUniformLocation(p, 'u_rotationRad'),
      (grade.transform.rotationDeg * Math.PI) / 180,
    );
    gl.uniform2f(
      gl.getUniformLocation(p, 'u_flip'),
      grade.transform.flipX ? -1 : 1,
      grade.transform.flipY ? -1 : 1,
    );
    gl.uniform4f(
      gl.getUniformLocation(p, 'u_cropRect'),
      grade.transform.cropX,
      grade.transform.cropY,
      grade.transform.cropW,
      grade.transform.cropH,
    );
    gl.uniform1f(gl.getUniformLocation(p, 'u_borderWidth'), grade.transform.borderWidth);
    const [br, bg, bb] = hexToRgbNorm(grade.transform.borderColor);
    gl.uniform3f(gl.getUniformLocation(p, 'u_borderColor'), br, bg, bb);

    gl.uniform1i(gl.getUniformLocation(p, 'u_maskEnabled'), grade.mask.enabled ? 1 : 0);
    gl.uniform2f(gl.getUniformLocation(p, 'u_maskCenter'), grade.mask.centerX, grade.mask.centerY);
    gl.uniform2f(gl.getUniformLocation(p, 'u_maskRadius'), grade.mask.radiusX, grade.mask.radiusY);
    gl.uniform1f(gl.getUniformLocation(p, 'u_maskFeather'), grade.mask.feather);
    gl.uniform1i(gl.getUniformLocation(p, 'u_maskInvert'), grade.mask.invert ? 1 : 0);
    gl.uniform1f(gl.getUniformLocation(p, 'u_maskExposure'), grade.mask.exposureOffset);
    gl.uniform1f(gl.getUniformLocation(p, 'u_maskSaturation'), grade.mask.saturationOffset);
    gl.uniform1f(gl.getUniformLocation(p, 'u_maskContrast'), grade.mask.contrastOffset);

    gl.uniform1i(gl.getUniformLocation(p, 'u_bypass'), bypass ? 1 : 0);
    gl.uniform1f(gl.getUniformLocation(p, 'u_splitPosition'), splitPosition);
    gl.uniform1i(gl.getUniformLocation(p, 'u_lutBakeMode'), lutBakeMode ? 1 : 0);
    gl.uniform1i(gl.getUniformLocation(p, 'u_analysisMode'), analysisMode);
  }

  public render(
    grade: GradeParams,
    options: { bypass?: boolean; splitPosition?: number; analysisMode?: number } = {},
  ): void {
    const gl = this.gl;
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    this.bindUniforms(
      grade,
      options.bypass ?? false,
      options.splitPosition ?? -1,
      false,
      options.analysisMode ?? 0,
    );
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /**
   * Evaluates the current GPU color pipeline across a 3D lattice (size^3)
   * so the resulting .cube 3D LUT matches the live viewport grade.
   */
  public bake3dLut(grade: GradeParams, size: 16 | 17 | 32 | 33 | 64 | 65): Float32Array {
    const gl = this.gl;
    const prevW = gl.canvas.width;
    const prevH = gl.canvas.height;

    const fb = gl.createFramebuffer();
    const tex = this.createTexture2D(gl.NEAREST, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, size, size);

    const out = new Float32Array(size * size * size * 3);
    const slicePixels = new Uint8Array(size * size * 4);

    for (let z = 0; z < size; z++) {
      const bNorm = z / (size - 1);
      this.bindUniforms(grade, false, bNorm, true);
      gl.bindVertexArray(this.vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, slicePixels);

      for (let y = 0; y < size; y++) {
        // Flip Y because WebGL readPixels origin is bottom-left
        const srcRow = size - 1 - y;
        for (let x = 0; x < size; x++) {
          const pIdx = (srcRow * size + x) * 4;
          const lutIdx = (z * size * size + y * size + x) * 3;
          out[lutIdx] = (slicePixels[pIdx] ?? 0) / 255;
          out[lutIdx + 1] = (slicePixels[pIdx + 1] ?? 0) / 255;
          out[lutIdx + 2] = (slicePixels[pIdx + 2] ?? 0) / 255;
        }
      }
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(tex);
    gl.viewport(0, 0, prevW, prevH);
    return out;
  }

  public readCanvasPixels(): Uint8ClampedArray {
    const gl = this.gl;
    const w = gl.canvas.width;
    const h = gl.canvas.height;
    const raw = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    // Flip vertically for 2D canvas / scopes
    const flipped = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      const srcOff = (h - 1 - y) * w * 4;
      const dstOff = y * w * 4;
      flipped.set(raw.subarray(srcOff, srcOff + w * 4), dstOff);
    }
    return flipped;
  }

  public dispose(): void {
    const gl = this.gl;
    gl.deleteTexture(this.imageTexture);
    gl.deleteTexture(this.curvesTexture);
    gl.deleteTexture(this.lut3dTexture);
    gl.deleteTexture(this.matchLut3dTexture);
    gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.program);
  }
}
