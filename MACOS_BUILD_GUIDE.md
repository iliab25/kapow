# Building Kapow for macOS

Kapow's **Rust/Tauri** version (`rust/`) can be built natively on macOS to produce a `.app` bundle and `.dmg` installer.

---

## 1. Prerequisites on macOS

1. **Xcode Command Line Tools** (provides `clang`, linker, and macOS SDKs):
   ```bash
   xcode-select --install
   ```
2. **Rust** (`rustup` / `cargo`):
   ```bash
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
   ```
3. **Node.js** (v18+):
   ```bash
   brew install node
   ```
4. **Optional (for `.cbr` / RAR5 archives)**:
   macOS does not include `UnRAR` by default. You can install `unar` or `unrar` via Homebrew:
   ```bash
   brew install unar
   # or
   brew install rar
   ```

---

## 2. Small Code Adjustments Needed for macOS

In `rust/src-tauri/src/main.rs`, two Windows-specific items should be adapted for macOS:

1. **`unrar` path lookup (`find_unrar`)**:
   Currently `find_unrar()` checks `C:\Program Files\WinRAR\UnRAR.exe`. On macOS, update it to also check `/opt/homebrew/bin/unrar` (Apple Silicon) and `/usr/local/bin/unrar` (Intel).
2. **`tar` command**:
   macOS includes `tar` in `/usr/bin/tar` (BSD tar), which already supports `-xf <file> -C <dir>` for `.cbz` / `.cbt` archives.
3. **Windowed / Fullscreen**:
   macOS fullscreen spaces work out of the box with Tauri's `set_fullscreen()`, and `tauri.conf.json` already uses `icons/icon.png` which Tauri converts to `.icns` automatically.

---

## 3. Build the `.app` and `.dmg`

```bash
cd rust
npm install
npm run build
```

Tauri will output the macOS bundle at:
- `rust/src-tauri/target/release/bundle/macos/Kapow.app`
- `rust/src-tauri/target/release/bundle/dmg/Kapow_1.0.0_aarch64.dmg` (or `x64.dmg` on Intel Macs)

---

## 4. Building the Electron Version on macOS (Optional)

If you prefer the Electron version:
```bash
cd electron
npm install
npx electron-builder --mac
```
This outputs a `.dmg` in `electron/dist/`.
