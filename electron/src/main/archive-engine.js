const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFile } = require('child_process');

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.avif', '.jfif']);
const COMIC_EXTENSIONS = new Set(['.cbr', '.cbz', '.cb7', '.cbt', '.rar', '.zip', '.7z']);

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function findUnrarPath() {
  const candidates = [
    'C:\\Program Files\\WinRAR\\UnRAR.exe',
    'C:\\Program Files (x86)\\WinRAR\\UnRAR.exe',
    'C:\\Program Files\\WinRAR\\Rar.exe'
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function findTarPath() {
  const systemTar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
  if (fs.existsSync(systemTar)) return systemTar;
  return 'tar.exe';
}

function runCommand(exe, args) {
  return new Promise((resolve, reject) => {
    execFile(exe, args, { windowsHide: true, maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(err);
      resolve({ stdout, stderr });
    });
  });
}

function scanDirectoryForImages(dir) {
  const results = [];
  function walk(current) {
    if (!fs.existsSync(current)) return;
    try {
      const entries = fs.readdirSync(current, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(current, entry.name);
        if (entry.isDirectory()) {
          walk(fullPath);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (IMAGE_EXTENSIONS.has(ext) && !entry.name.startsWith('._') && !entry.name.startsWith('.')) {
            results.push(fullPath);
          }
        }
      }
    } catch (e) {
      console.warn('walk error:', e.message);
    }
  }
  walk(dir);
  results.sort((a, b) => collator.compare(path.basename(a), path.basename(b)));
  return results;
}

class ArchiveEngine {
  constructor(appCacheDir) {
    this.cacheDir = appCacheDir || path.join(os.tmpdir(), 'kapow_cache');
    if (!fs.existsSync(this.cacheDir)) {
      fs.mkdirSync(this.cacheDir, { recursive: true });
    }
    this.unrarPath = findUnrarPath();
    this.tarPath = findTarPath();
  }

  getHash(filePath, mtimeMs) {
    return crypto.createHash('md5').update(`${filePath}_${mtimeMs}`).digest('hex');
  }

  async tryUnrar(filePath, targetDir) {
    if (!this.unrarPath) return false;
    try {
      // Ensure targetDir has trailing slash for UnRAR
      const outDir = targetDir.endsWith(path.sep) ? targetDir : targetDir + path.sep;
      await runCommand(this.unrarPath, ['e', '-y', '-inul', filePath, outDir]);
      return scanDirectoryForImages(targetDir).length > 0;
    } catch (e) {
      return false;
    }
  }

  async tryTar(filePath, targetDir) {
    try {
      await runCommand(this.tarPath, ['-xf', filePath, '-C', targetDir]);
      return scanDirectoryForImages(targetDir).length > 0;
    } catch (e) {
      return false;
    }
  }

  tryAdmZip(filePath, targetDir) {
    try {
      const AdmZip = require('adm-zip');
      const zip = new AdmZip(filePath);
      zip.extractAllTo(targetDir, true);
      return scanDirectoryForImages(targetDir).length > 0;
    } catch (e) {
      return false;
    }
  }

  async tryNodeUnrar(filePath, targetDir) {
    try {
      const { createExtractorFromData } = require('node-unrar-js');
      const buf = fs.readFileSync(filePath);
      const extractor = await createExtractorFromData({ data: buf.buffer });
      const extractResult = extractor.extract();
      for (const item of extractResult.files) {
        if (item.extraction) {
          const baseName = path.basename(item.fileHeader.name);
          const fileExt = path.extname(baseName).toLowerCase();
          if (IMAGE_EXTENSIONS.has(fileExt)) {
            fs.writeFileSync(path.join(targetDir, baseName), Buffer.from(item.extraction));
          }
        }
      }
      return scanDirectoryForImages(targetDir).length > 0;
    } catch (e) {
      return false;
    }
  }

  async loadComic(filePath) {
    if (!filePath || !fs.existsSync(filePath)) {
      throw new Error(`File or directory does not exist: ${filePath}`);
    }

    const stat = fs.statSync(filePath);

    // If it's a directory of images
    if (stat.isDirectory()) {
      const pages = scanDirectoryForImages(filePath);
      if (pages.length === 0) {
        throw new Error(`No comic images (.jpg, .png, .webp, .avif) found in directory: ${path.basename(filePath)}`);
      }
      return {
        title: path.basename(filePath),
        filePath,
        isArchive: false,
        pages,
        pageCount: pages.length,
        adjacent: this.getAdjacentComics(filePath)
      };
    }

    const ext = path.extname(filePath).toLowerCase();
    const hash = this.getHash(filePath, stat.mtimeMs);
    const targetDir = path.join(this.cacheDir, hash);

    // Reuse existing extracted cache if valid
    if (fs.existsSync(targetDir)) {
      const cachedPages = scanDirectoryForImages(targetDir);
      if (cachedPages.length > 0) {
        return {
          title: path.basename(filePath, ext),
          filePath,
          isArchive: true,
          pages: cachedPages,
          pageCount: cachedPages.length,
          tempDir: targetDir,
          adjacent: this.getAdjacentComics(filePath)
        };
      }
    }

    fs.mkdirSync(targetDir, { recursive: true });

    let success = false;

    // Primary strategy based on extension
    if (ext === '.cbr' || ext === '.rar') {
      success = await this.tryUnrar(filePath, targetDir);
      if (!success) success = await this.tryNodeUnrar(filePath, targetDir);
      if (!success) success = await this.tryTar(filePath, targetDir);
      if (!success) success = this.tryAdmZip(filePath, targetDir);
    } else if (ext === '.cbz' || ext === '.zip') {
      success = await this.tryTar(filePath, targetDir);
      if (!success) success = this.tryAdmZip(filePath, targetDir);
      if (!success) success = await this.tryUnrar(filePath, targetDir);
      if (!success) success = await this.tryNodeUnrar(filePath, targetDir);
    } else {
      // 7z, tar, cb7, cbt, or generic
      success = await this.tryTar(filePath, targetDir);
      if (!success) success = await this.tryUnrar(filePath, targetDir);
      if (!success) success = this.tryAdmZip(filePath, targetDir);
      if (!success) success = await this.tryNodeUnrar(filePath, targetDir);
    }

    const pages = scanDirectoryForImages(targetDir);
    if (pages.length === 0) {
      throw new Error(`Could not extract any images from: ${path.basename(filePath)}. The archive may be corrupted or encrypted with a password.`);
    }

    return {
      title: path.basename(filePath, ext),
      filePath,
      isArchive: true,
      pages,
      pageCount: pages.length,
      tempDir: targetDir,
      adjacent: this.getAdjacentComics(filePath)
    };
  }

  getAdjacentComics(filePath) {
    try {
      const dir = path.dirname(filePath);
      const currentBase = path.basename(filePath);
      const files = fs.readdirSync(dir)
        .filter(f => {
          const full = path.join(dir, f);
          try {
            const st = fs.statSync(full);
            if (st.isDirectory()) return false;
          } catch {
            return false;
          }
          return COMIC_EXTENSIONS.has(path.extname(f).toLowerCase());
        })
        .sort(collator.compare);

      const idx = files.indexOf(currentBase);
      return {
        prev: idx > 0 ? path.join(dir, files[idx - 1]) : null,
        next: idx >= 0 && idx < files.length - 1 ? path.join(dir, files[idx + 1]) : null,
        index: idx >= 0 ? idx + 1 : 1,
        total: files.length
      };
    } catch (err) {
      console.warn('Error discovering adjacent comics:', err.message);
      return { prev: null, next: null, index: 1, total: 1 };
    }
  }

  cleanCache(keepHashes = []) {
    try {
      if (!fs.existsSync(this.cacheDir)) return;
      const keepSet = new Set(keepHashes);
      const dirs = fs.readdirSync(this.cacheDir);
      for (const d of dirs) {
        if (!keepSet.has(d)) {
          const full = path.join(this.cacheDir, d);
          try {
            fs.rmSync(full, { recursive: true, force: true });
          } catch (e) {
            // ignore
          }
        }
      }
    } catch (err) {
      console.warn('Cache clean error:', err.message);
    }
  }
}

module.exports = {
  ArchiveEngine,
  collator
};
