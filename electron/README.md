# CBView - Fast & Modern Comic Book Reader

A lightweight, distraction-free comic reader for Windows built to solve the problems that make classic readers like **CDisplay** fail on modern comic files, inspired by **YACReader's** viewing engine.

---

## Why CDisplay Stopped Working

CDisplay was created in the early 2000s and is closed-source. It frequently fails or crashes on modern comic files for several reasons:

1. **RAR5 Compression**: Modern `.cbr` archives created with WinRAR 5.0+ use the RAR5 format. CDisplay only supports legacy RAR 2.x/3.x formats, causing "Unable to load" or blank page errors.
2. **WebP & AVIF Images**: Many modern digital comic releases encode pages as `.webp` or `.avif` to reduce file size. CDisplay only decodes old JPEG/PNG/GIF/BMP files.
3. **ZIP64 & Deflate64**: Large `.cbz` archives often use 64-bit ZIP headers which CDisplay cannot parse.
4. **Nested Directories**: Archives containing subdirectories or metadata files frequently confuse CDisplay's flat indexer.

---

## How CBView Solves This (Inspired by YACReader)

CBView incorporates the core architecture from YACReader's viewer:
- **Comprehensive Archive Support**: Supports `.cbr` (RAR & RAR5 via UNRAR 7 / WebAssembly unrar), `.cbz` (ZIP & ZIP64), `.cb7` (7-Zip), `.cbt` (TAR), and plain folders of images.
- **Modern Image Codecs**: Native support for **WebP**, **AVIF**, **JPEG**, **PNG**, **GIF**, and **BMP**.
- **Natural Page Sorting**: Automatically orders pages as `Page 1, Page 2 ... Page 10` rather than alphabetical order `Page 1, Page 10, Page 2`.
- **Zero Library Bloat**: Purely focused on reading comics—no heavy databases, servers, or file managers.

---

## Quick Start

### 1. Launching the App
- Simply double-click **`cbview.bat`** (or **`run.bat`**) in this folder:
  ```
  e:\Chrome Downloads\cbview\cbview.bat
  ```
- Or run from command prompt:
  ```cmd
  cd "e:\Chrome Downloads\cbview"
  cbview.bat
  ```

### 2. Opening Comics
- **Drag & Drop**: Drag any `.cbr`, `.cbz`, `.cb7`, `.cbt`, or folder directly onto the window.
- **File Dialog**: Click the **Open** button in the top toolbar or press `Ctrl + O`.
- **Open With**: Right-click any comic file in Windows Explorer &rarr; *Open with* &rarr; Choose `cbview.bat`.
- **Command Line**:
  ```cmd
  cbview.bat "E:\Path\To\MyComic.cbr"
  ```

---

## Features & Controls

### Reading Modes
| Mode | Shortcut | Description |
|---|---|---|
| **Single Page** | `1` | Displays one page at a time. |
| **Double Page** | `2` | Side-by-side two-page spread view. |
| **Cover Offset** | `C` | In Double Page mode, shows page 1 alone (front cover) so pages 2-3, 4-5 align correctly. |
| **Manga Mode** | `M` | Right-to-Left page order and navigation (for Japanese manga). |
| **Continuous Scroll** | `V` | Vertical endless ribbon mode (ideal for Webtoons). |

### Sizing & Fit Modes
| Fit Mode | Shortcut | Description |
|---|---|---|
| **Best Fit** | `B` | Scales image so the full page fits on screen without scrolling. |
| **Fit to Width** | `W` | Fits page horizontally; scroll down with mouse wheel to read. |
| **Fit to Height** | `H` | Fits page vertically to viewport height. |
| **100% Original** | `O` | 1:1 native pixel display with drag-to-pan. |
| **Zoom In / Out** | `+` / `-` | Free zoom factor (or `Ctrl + Mouse Wheel`). |
| **Reset Zoom** | `0` | Resets zoom to 100%. |

### Tools
| Tool | Shortcut | Description |
|---|---|---|
| **Magnifying Glass Loupe** | `Z` or Hold Right-Click | High-power circular magnifying loupe centered on cursor (inspired by YACReader). |
| **Loupe Size** | `[` / `]` | Decrease or increase the loupe diameter. |
| **Loupe Zoom Power** | Mouse Wheel while holding Loupe | Adjust zoom level (1.5x up to 5.0x). |
| **Rotate Clockwise** | `R` | Rotates page 90° right (great for horizontal splash spreads). |
| **Rotate Counter-Clockwise** | `L` | Rotates page 90° left. |
| **Thumbnail Strip** | `T` | Slides up a carousel of all page previews at the bottom. |
| **Go to Page** | `G` | Opens quick jump dialog to jump directly to page number. |
| **Fullscreen** | `F` or `F11` or Double Click | Distraction-free fullscreen with auto-hiding toolbars. |
| **Help Cheatsheet** | `?` or `F1` | Displays full list of shortcuts. |

### Navigation Controls
- **Next Page**: `Right Arrow`, `Page Down`, `Spacebar`, `D`, or Click the **right 20%** of the screen.
- **Previous Page**: `Left Arrow`, `Page Up`, `Backspace`, `A`, or Click the **left 20%** of the screen.
- **Toggle HUD**: Click the **center 60%** of the screen.
- **First / Last Page**: `Home` / `End`.
- **Next Issue in Folder**: `Shift + Right Arrow` or the **Next Issue** button in the header.
- **Previous Issue in Folder**: `Shift + Left Arrow` or the **Prev Issue** button in the header.
- **Remember Reading Position**: Automatically saves and restores your last-read page for each comic.

