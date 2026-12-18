# Provenance & Asset Notice

## Clean-Room Source Code
All source code in this repository (`src/` and `src-tauri/`), including the WebGL2 GLSL color-grading pipeline, CIELAB Reinhard Color Match engine, spline curve evaluator, 3D LUT/DCTL/XMP/TIFF exporters, Spectra remix matrix, Rust batch exporter, and provider-agnostic LLM client, is an original **clean-room implementation** written from scratch and licensed under the [MIT License](LICENSE).

While the workflow and feature set were inspired by the discontinued Color.io legacy web application, zero proprietary code, binaries, or minified bundles from that application are used in this project.

## Bundled Presets & Reference Assets
- Original clean-room preset packs (`Starter Pack.json`, `Monochrome Darkroom.json`, `Editorial & Commercial.json`, `Infrared & Experimental.json`, `Night & Neon Cinema.json`, `Pastel & Sun-Bleached.json`, `Travel & Landscape.json`) and user-generated reference images are included under the repository license.
- Any legacy preset definitions or reference images originating from the discontinued application are included strictly for historical/continuity reference and remain the property of their respective copyright holders; the MIT License in this repository applies exclusively to the clean-room source code and original assets.
