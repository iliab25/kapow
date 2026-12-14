<p align="center">
  <img src="./rust/src/icon.png" width="160" alt="Kapow Icon">
</p>

# Kapow

A fast, minimalistic comic book reader for `.cbr`, `.cbz`, `.cb7`, `.cbt`, and image folders—built in both **Native Rust/Tauri** (2.3 MB installer) and **Electron**.

---

## Features

- **Broad Format Support**: Reads `.cbr` (including RAR5), `.cbz` (ZIP/ZIP64), `.cb7`, `.cbt`, and uncompressed image folders.
- **Modern Image Codecs**: Supports `.jpg`, `.jpeg`, `.png`, `.webp`, `.avif`, `.gif`, and `.bmp`.
- **Natural Page Sorting**: Orders pages as `1, 2, ... 10` instead of `1, 10, 2`.
- **Reading Modes**:
  - **Single Page** (`1`)
  - **Double Page** (`2`) with **Cover Offset** (`C`) and automatic **solo double-page spread** detection
  - **Manga Mode** (`M`) for Right-to-Left reading
  - **Continuous Scroll** (`V`) for webtoons
- **Sizing & Tools**: Best Fit (`B`), Fit Width (`W`), Fit Height (`H`), 1:1 (`O`), Zoom (`+`/`-`/`Ctrl+Wheel`), Rotate (`R`/`L`), Magnifying Loupe (`Z` or hold Right-Click), Thumbnail Strip (`T`), and Go to Page (`G`).
- **Customizable Settings**: Start in Fullscreen, Continue Reading prompt, Light/Dark theme, persistent view/fit modes, and `Esc`/`X` to close.

---

## Project Structure

- `rust/` — Native **Tauri v2 + Rust** app (recommended: ~2.3 MB installer, fast startup, low memory)
- `electron/` — **Electron** version
- `installer/` — Pre-built Windows installers (`Kapow-Rust-Tauri-Setup-1.0.0.exe` and `Kapow-Electron-Setup-1.0.0.exe`)

---

## Building from Source (Windows)

### Rust / Tauri Version (Recommended)
Prerequisites: [Rust](https://rustup.rs/), [Node.js](https://nodejs.org/), and Visual Studio Build Tools (C++).
```powershell
cd rust
npm install
npm run build
```

### Electron Version
```powershell
cd electron
npm install
npm run dist
```

---

## Building for macOS

See [MACOS_BUILD_GUIDE.md](./MACOS_BUILD_GUIDE.md) for step-by-step instructions on building a `.dmg` / `.app` on macOS.

---

## License

Licensed under the **GNU General Public License v3.0 (GPL-3.0-or-later)** for both the Rust/Tauri and Electron versions. See [`LICENSE`](./LICENSE).
