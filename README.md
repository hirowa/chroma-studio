# Chroma Studio

Hardware-accelerated, color grading, 3D LUT lab, and batch photo editor built with **WebGL2**, **React + TypeScript**, and **Rust (Tauri v2)**.

![Chroma Studio Preview](docs/preview.jpg)

## Features
- **GPU Color Engine:** Real-time WebGL2 pipeline with Input/Output Color Space Transforms (sRGB, Rec.709, Display P3, Rec.2020, ACEScct, ACEScg, DaVinci Wide Gamut, Sony S-Log2/3, ARRI LogC3/4, RED Log3G10, Canon Log 2/3, Fujifilm F-Log/2, Panasonic V-Log, Blackmagic Film Gen5, Nikon N-Log, DJI D-Log, Apple Log, OM-LOG400).
- **Tactile Grading Controls:** 2-axis Balance XY pads, Shadow/Highlight RGB sliders, Scattering dual color wheels, Refraction 6-node hexagon wheels, 5 horizontal spline curves, and Spotlight / Halation / Diffusion / Texture FX.
- **CIELAB Color Match:** Perceptual Reinhard `L*a*b*` color transfer baked into a `33³` GPU 3D LUT with independent Color & Tone mix sliders.
- **Scopes & Live Analysis:** RGB Histogram, Hue/Saturation/Luminance distributions, VectorScope, RGB Waveform, RGB Parade, plus live viewport overlays (Neutral Grey, Skin Tone, Exposure Zones, Clipping Zones, Temperature Map, False Colors).
- **AI & Spectra:** 63-variant Spectra remix matrix + provider-agnostic LLM LUT & Preset Generator (Ollama, LM Studio, OpenAI, Anthropic, Gemini, OpenRouter, Groq, or any custom OpenAI-compatible endpoint) with model fetching and a Saved AI Looks manager.
- **Bulk Editing & Multi-Format Export:** Sync grades across a batch queue, multi-threaded Rust batch export, single-image export (JPG, PNG, TIFF, WebP, AVIF), and 3D LUT export (`.cube`, `.xmp`, `.dctl`, `.spi3d`, `.txt`, and 2D/Hald CLUT PNGs at `16³`–`65³`).

## Prerequisites
- **Node.js** 20+
- **Rust** (`rustc` / `cargo`)
- **Windows:** WebView2 Runtime (pre-installed on Windows 10/11) and Visual Studio C++ Build Tools

## Build & Run
```bash
npm install
npm run dev          # Frontend dev server
npm run tauri dev    # Desktop app in dev mode
npm run tauri build --no-bundle  # Portable Windows executable
```

## License
Source code is licensed under the [MIT License](LICENSE). See [NOTICE.md](NOTICE.md) for clean-room provenance and bundled asset details.
