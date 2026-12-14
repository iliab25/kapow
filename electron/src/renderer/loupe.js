// Magnifying Glass Loupe for CBView (inspired by YACReader loupe)
class LoupeController {
  constructor(loupeEl, canvasEl, badgeEl) {
    this.loupe = loupeEl;
    this.canvas = canvasEl;
    this.badge = badgeEl;
    this.ctx = this.canvas.getContext('2d');
    
    this.enabled = false;
    this.isRightClickDown = false;
    this.zoomLevel = 2.5; // default 2.5x
    this.size = 280;      // 280px diameter
    this.mouseX = 0;
    this.mouseY = 0;
    
    this.initCanvas();
  }

  initCanvas() {
    this.canvas.width = this.size;
    this.canvas.height = this.size;
    this.loupe.style.width = `${this.size}px`;
    this.loupe.style.height = `${this.size}px`;
    this.badge.textContent = `${this.zoomLevel.toFixed(1)}x`;
  }

  toggle() {
    this.enabled = !this.enabled;
    this.updateVisibility();
    return this.enabled;
  }

  setEnabled(val) {
    this.enabled = val;
    this.updateVisibility();
  }

  setRightClickState(isDown) {
    this.isRightClickDown = isDown;
    this.updateVisibility();
  }

  isActive() {
    return this.enabled || this.isRightClickDown;
  }

  updateVisibility() {
    if (this.isActive()) {
      this.loupe.classList.remove('hidden');
      this.draw();
    } else {
      this.loupe.classList.add('hidden');
    }
  }

  adjustZoom(delta) {
    this.zoomLevel = Math.max(1.5, Math.min(5.0, this.zoomLevel + delta));
    this.badge.textContent = `${this.zoomLevel.toFixed(1)}x`;
    if (this.isActive()) this.draw();
  }

  adjustSize(delta) {
    this.size = Math.max(160, Math.min(500, this.size + delta));
    this.initCanvas();
    if (this.isActive()) this.draw();
  }

  updatePosition(x, y) {
    this.mouseX = x;
    this.mouseY = y;
    this.loupe.style.left = `${x}px`;
    this.loupe.style.top = `${y}px`;
    if (this.isActive()) {
      this.draw();
    }
  }

  draw() {
    if (!this.isActive()) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.save();

    // Clip to circle
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#0b0c0e';
    ctx.fillRect(0, 0, w, h);

    // Find rendered images inside reading-content
    const images = document.querySelectorAll('.comic-page-img');
    if (!images || images.length === 0) {
      ctx.restore();
      return;
    }

    // High quality smoothing
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    for (const img of images) {
      if (!img.complete || img.naturalWidth === 0) continue;

      const rect = img.getBoundingClientRect();
      
      // Calculate where the cursor is relative to this image
      const relX = this.mouseX - rect.left;
      const relY = this.mouseY - rect.top;

      // Check if mouse is near or on this image
      const margin = (w / 2) / this.zoomLevel;
      if (
        relX >= -margin &&
        relX <= rect.width + margin &&
        relY >= -margin &&
        relY <= rect.height + margin
      ) {
        // Source crop in image pixel coordinates
        const scaleX = img.naturalWidth / rect.width;
        const scaleY = img.naturalHeight / rect.height;

        const srcCenterX = relX * scaleX;
        const srcCenterY = relY * scaleY;

        const srcW = (w / this.zoomLevel) * scaleX;
        const srcH = (h / this.zoomLevel) * scaleY;

        const srcX = srcCenterX - srcW / 2;
        const srcY = srcCenterY - srcH / 2;

        try {
          ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, w, h);
        } catch (e) {
          // ignore CORS or unready frames
        }
      }
    }

    ctx.restore();
  }
}

window.LoupeController = LoupeController;

