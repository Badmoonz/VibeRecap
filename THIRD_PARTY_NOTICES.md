# Third-Party Notices

VibeRecap incorporates or bundles the following third-party open-source components and media assets.

## 1. ccusage (Rust adapters and core)

- **Repository:** https://github.com/ccusage/ccusage
- **License:** MIT License
- **Copyright:** Copyright (c) 2025 ryoppippi
- **Used in:** `viberecap-scanner` native binaries (`@badmoonz/viberecap-scanner-*`)

```text
MIT License

Copyright (c) 2025 ryoppippi

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 2. mp4-muxer (v5.2.2)

- **Repository:** https://github.com/Vanilagy/mp4-muxer
- **License:** MIT License
- **Copyright:** Copyright (c) 2023 Vanilagy
- **Used in:** `prebuilt/player.js` and generated standalone `recap.html` exports

```text
MIT License

Copyright (c) 2023 Vanilagy

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 3. Rust crate dependencies in `viberecap-scanner`

`viberecap-scanner` statically links open-source Rust crates locked in `scanner/Cargo.lock`, including:

- `clap` — MIT OR Apache-2.0
- `jiff` — Unlicense OR MIT
- `memchr` — Unlicense OR MIT
- `regex` — MIT OR Apache-2.0
- `ring` — ISC / OpenSSL / BoringSSL-derived (see `ring` LICENSE in Cargo registry)
- `serde`, `serde_json` — MIT OR Apache-2.0
- `shlex` — MIT OR Apache-2.0
- Transitive crates of `ccusage-core` and `ccusage-adapter-*` (MIT / Apache-2.0 / BSD / ISC / Zlib / Unlicense)

## 4. Bundled audio tracks (`assets/default-track*.m4a`)

`assets/default-track.m4a` (VibeBeat 1), `assets/default-track-2.m4a` (VibeBeat 2), and `assets/default-track-3.m4a` (VibeBeat 3) are original tracks created by the project author (Badmoonz) and included for playback and video export inside VibeRecap. Users may also select the built-in procedural synthesizer or load any local audio file in the player.
