import { invoke } from '@tauri-apps/api/core';
import type { LlmProviderConfig, LlmProviderType, PresetItem } from '@/types/grade';

export interface ProviderPresetMeta {
  id: LlmProviderType;
  label: string;
  defaultBaseUrl: string;
  defaultModel: string;
  requiresKey: boolean;
  isLocal: boolean;
}

export const LLM_PROVIDERS: ProviderPresetMeta[] = [
  {
    id: 'ollama',
    label: 'Ollama (Local)',
    defaultBaseUrl: 'http://localhost:11434',
    defaultModel: 'llama3.2',
    requiresKey: false,
    isLocal: true,
  },
  {
    id: 'lmstudio',
    label: 'LM Studio (Local)',
    defaultBaseUrl: 'http://localhost:1234/v1',
    defaultModel: 'local-model',
    requiresKey: false,
    isLocal: true,
  },
  {
    id: 'openai',
    label: 'OpenAI',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    requiresKey: true,
    isLocal: false,
  },
  {
    id: 'anthropic',
    label: 'Anthropic (Claude)',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-3-5-sonnet-latest',
    requiresKey: true,
    isLocal: false,
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    requiresKey: true,
    isLocal: false,
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini',
    requiresKey: true,
    isLocal: false,
  },
  {
    id: 'groq',
    label: 'Groq',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    requiresKey: true,
    isLocal: false,
  },
  {
    id: 'custom',
    label: 'Custom OpenAI-Compatible',
    defaultBaseUrl: 'http://localhost:8080/v1',
    defaultModel: 'default',
    requiresKey: false,
    isLocal: true,
  },
];

const SYSTEM_PROMPT = `You are a master film colorist and digital imaging technician.
Translate the user's look description into a complete JSON color-grading preset. You have full creative control over EVERY parameter below—adjust whichever combination best achieves the requested look.
Respond ONLY with a single JSON object (no markdown fences, no commentary):
{
  "name": "Short Preset Title",
  "category": "AI Look",
  "description": "One-sentence summary of the grade",
  "grade": {
    "exposure": 0.0,       // -3.0..3.0 EV brightness
    "contrast": 0.0,       // -1.0..1.0 tonal contrast
    "highlights": 0.0,     // -1.0..1.0 highlight recovery/boost
    "shadows": 0.0,        // -1.0..1.0 shadow lift/crush
    "whites": 0.0,         // -1.0..1.0 white point
    "blacks": 0.0,         // -1.0..1.0 black point (positive = matte fade, negative = deep crush)
    "temperature": 0.0,    // -1.0 (cool blue) .. 1.0 (warm amber)
    "tint": 0.0,           // -1.0 (green) .. 1.0 (magenta)
    "saturation": 0.0,     // -1.0 (pure monochrome/B&W) .. 1.0 (vivid)
    "vibrance": 0.0,       // -1.0..1.0 selective saturation
    "lumaCurve": [{"x": 0, "y": 0}, {"x": 0.25, "y": 0.25}, {"x": 0.75, "y": 0.75}, {"x": 1, "y": 1}],
    "radianceCurve": [{"x": 0, "y": 0}, {"x": 0.5, "y": 0.5}, {"x": 1, "y": 1}],
    "redCurve": [{"x": 0, "y": 0}, {"x": 1, "y": 1}],
    "greenCurve": [{"x": 0, "y": 0}, {"x": 1, "y": 1}],
    "blueCurve": [{"x": 0, "y": 0}, {"x": 1, "y": 1}],
    "hueVectors": [
      {"hueCenter": 0, "saturation": 0, "density": 0, "hueShift": 0},
      {"hueCenter": 60, "saturation": 0, "density": 0, "hueShift": 0},
      {"hueCenter": 120, "saturation": 0, "density": 0, "hueShift": 0},
      {"hueCenter": 180, "saturation": 0, "density": 0, "hueShift": 0},
      {"hueCenter": 240, "saturation": 0, "density": 0, "hueShift": 0},
      {"hueCenter": 300, "saturation": 0, "density": 0, "hueShift": 0}
    ],
    "splitTone": {
      "shadowHue": 210,      // 0..360 deg
      "shadowAmount": 0.0,   // 0..1 (set 0 for pure neutral B&W)
      "highlightHue": 40,    // 0..360 deg
      "highlightAmount": 0.0,// 0..1 (set 0 for pure neutral B&W)
      "balance": 0.0         // -1..1
    },
    "filmFx": {
      "printStrength": 0.0,      // 0..1 analog film S-curve
      "printWarmth": 0.0,        // -1..1
      "halationAmount": 0.0,     // 0..1 red-orange highlight glow
      "halationThreshold": 0.75, // 0.3..1
      "grainAmount": 0.0,        // 0..1 film grain
      "grainSize": 1.2,          // 0.5..3
      "diffusionAmount": 0.0,    // 0..1 optical bloom
      "relightAmount": 0.0,      // -1..1 spotlight/vignette
      "sharpness": 0.0           // 0..1 acutance
    }
  }
}
Note: For pure black-and-white / monochrome / noir looks, set saturation=-1.0, vibrance=-1.0, and splitTone shadowAmount=0, highlightAmount=0 unless a tinted monochrome (e.g. sepia/cyanotype) is desired.`;

function clamp(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function parseAiPresetResponse(rawText: string): PresetItem {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('LLM did not return a JSON object.');
  }

  const parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
  const g = (parsed.grade ?? {}) as Record<string, unknown>;
  const st = (g.splitTone ?? {}) as Record<string, unknown>;
  const fx = (g.filmFx ?? {}) as Record<string, unknown>;

  const parseCurve = (raw: unknown) => {
    if (!Array.isArray(raw) || raw.length < 2) return undefined;
    return raw
      .map((pt) => {
        const p = pt as Record<string, unknown>;
        return { x: clamp(p.x, 0, 1, 0.5), y: clamp(p.y, 0, 1, 0.5) };
      })
      .sort((a, b) => a.x - b.x);
  };

  const lumaCurve = parseCurve(g.lumaCurve);
  const radianceCurve = parseCurve(g.radianceCurve);
  const redCurve = parseCurve(g.redCurve);
  const greenCurve = parseCurve(g.greenCurve);
  const blueCurve = parseCurve(g.blueCurve);

  const hueVectors =
    Array.isArray(g.hueVectors) && g.hueVectors.length === 6
      ? g.hueVectors.map((rawHv, idx) => {
          const hv = rawHv as Record<string, unknown>;
          return {
            hueCenter: idx * 60,
            saturation: clamp(hv.saturation, -1, 1, 0),
            density: clamp(hv.density, -1, 1, 0),
            hueShift: clamp(hv.hueShift, -30, 30, 0),
          };
        })
      : undefined;

  return {
    id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'AI Generated Look',
    category: typeof parsed.category === 'string' && parsed.category.trim() ? parsed.category.trim() : 'AI Look',
    description: typeof parsed.description === 'string' ? parsed.description.trim() : undefined,
    source: 'ai',
    grade: {
      exposure: clamp(g.exposure, -3, 3, 0),
      contrast: clamp(g.contrast, -1, 1, 0),
      highlights: clamp(g.highlights, -1, 1, 0),
      shadows: clamp(g.shadows, -1, 1, 0),
      whites: clamp(g.whites, -1, 1, 0),
      blacks: clamp(g.blacks, -1, 1, 0),
      temperature: clamp(g.temperature, -1, 1, 0),
      tint: clamp(g.tint, -1, 1, 0),
      saturation: clamp(g.saturation, -1, 1, 0),
      vibrance: clamp(g.vibrance, -1, 1, 0),
      ...(lumaCurve ? { lumaCurve } : {}),
      ...(radianceCurve ? { radianceCurve } : {}),
      ...(redCurve ? { redCurve } : {}),
      ...(greenCurve ? { greenCurve } : {}),
      ...(blueCurve ? { blueCurve } : {}),
      ...(hueVectors ? { hueVectors } : {}),
      splitTone: {
        shadowHue: clamp(st.shadowHue, 0, 360, 210),
        shadowAmount: clamp(st.shadowAmount, 0, 1, 0),
        highlightHue: clamp(st.highlightHue, 0, 360, 40),
        highlightAmount: clamp(st.highlightAmount, 0, 1, 0),
        balance: clamp(st.balance, -1, 1, 0),
      },
      filmFx: {
        printStrength: clamp(fx.printStrength, 0, 1, 0),
        printWarmth: clamp(fx.printWarmth, -1, 1, 0),
        halationAmount: clamp(fx.halationAmount, 0, 1, 0),
        halationThreshold: clamp(fx.halationThreshold, 0.3, 1, 0.75),
        grainAmount: clamp(fx.grainAmount, 0, 1, 0),
        grainSize: clamp(fx.grainSize, 0.5, 3, 1.2),
        diffusionAmount: clamp(fx.diffusionAmount, 0, 1, 0),
        relightAmount: clamp(fx.relightAmount, -1, 1, 0),
        sharpness: clamp(fx.sharpness, 0, 1, 0),
      },
    },
  };
}

export async function fetchProviderModels(config: LlmProviderConfig): Promise<string[]> {
  const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  if (isTauri) {
    return invoke<string[]>('llm_list_models', {
      config: {
        provider: config.provider,
        baseUrl: config.baseUrl,
        apiKey: config.apiKey,
      },
    });
  }

  const base = config.baseUrl.replace(/\/+$/, '');
  const url =
    config.provider === 'ollama'
      ? `${base}/api/tags`
      : base.endsWith('/v1')
        ? `${base}/models`
        : `${base}/v1/models`;

  const headers: Record<string, string> = {};
  if (config.apiKey.trim()) {
    headers['Authorization'] = `Bearer ${config.apiKey.trim()}`;
  }

  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`Failed to fetch models (${res.status})`);
  }
  const json = (await res.json()) as Record<string, unknown>;
  if (config.provider === 'ollama' && Array.isArray(json.models)) {
    return json.models
      .map((m) => (m as Record<string, unknown>).name)
      .filter((n): n is string => typeof n === 'string');
  }
  if (Array.isArray(json.data)) {
    return json.data
      .map((m) => (m as Record<string, unknown>).id)
      .filter((n): n is string => typeof n === 'string');
  }
  return [];
}

export async function generateAiPreset(
  config: LlmProviderConfig,
  userPrompt: string,
): Promise<PresetItem> {
  if (!userPrompt.trim()) {
    throw new Error('Describe the look or LUT you want to generate.');
  }

  const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  let rawText: string;

  if (isTauri) {
    const resp = await invoke<{ rawText: string; modelUsed: string }>('llm_generate_preset', {
      config: {
        provider: config.provider,
        baseUrl: config.baseUrl,
        apiKey: config.apiKey,
        model: config.model,
        systemPrompt: SYSTEM_PROMPT,
        userPrompt,
        temperature: config.temperature,
      },
    });
    rawText = resp.rawText;
  } else {
    // Browser fallback for Vite dev preview (OpenAI-compatible / Ollama)
    const base = config.baseUrl.replace(/\/+$/, '');
    const url =
      config.provider === 'ollama'
        ? `${base}/api/chat`
        : base.endsWith('/v1')
          ? `${base}/chat/completions`
          : `${base}/v1/chat/completions`;

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (config.apiKey.trim()) {
      headers['Authorization'] = `Bearer ${config.apiKey.trim()}`;
    }

    const body =
      config.provider === 'ollama'
        ? {
            model: config.model,
            stream: false,
            format: 'json',
            messages: [
              { role: 'system', content: SYSTEM_PROMPT },
              { role: 'user', content: userPrompt },
            ],
          }
        : {
            model: config.model,
            temperature: config.temperature,
            messages: [
              { role: 'system', content: SYSTEM_PROMPT },
              { role: 'user', content: userPrompt },
            ],
          };

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`LLM endpoint returned ${res.status}: ${await res.text()}`);
    }
    const json = (await res.json()) as Record<string, unknown>;
    if (config.provider === 'ollama') {
      rawText = ((json.message as Record<string, unknown>)?.content as string) ?? '';
    } else {
      const choices = json.choices as Array<{ message?: { content?: string } }> | undefined;
      rawText = choices?.[0]?.message?.content ?? '';
    }
  }

  return parseAiPresetResponse(rawText);
}
