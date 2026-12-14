// CBView - Core Comic Reader Engine
(function() {
  'use strict';

  // State
  const state = {
    currentComic: null,     // { title, filePath, pageCount, adjacent }
    currentPage: 0,         // 0-indexed
    viewMode: 'single',     // 'single' | 'double' | 'continuous'
    fitMode: 'best',        // 'best' | 'width' | 'height' | 'orig'
    coverOffset: true,      // in double mode, page 0 is alone
    mangaMode: false,       // right-to-left reading
    rotation: 0,            // 0, 90, 180, 270 degrees
    zoomFactor: 1.0,        // manual zoom factor
    isFullscreen: false,
    autoHideTimeout: null,
    isBarsVisible: true,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    scrollStartX: 0,
    scrollStartY: 0,
    thumbnailsLoaded: false,
    settings: {
      fullscreenByDefault: true,
      askContinueReading: true,
      escClosesApp: true,
      theme: 'dark'
    }
  };

  // DOM Elements
  const el = {
    topBar: document.getElementById('top-bar'),
    bottomBar: document.getElementById('bottom-bar'),
    comicTitle: document.getElementById('comic-title'),
    welcomeScreen: document.getElementById('welcome-screen'),
    comicViewport: document.getElementById('comic-viewport'),
    readingContent: document.getElementById('reading-content'),
    recentSection: document.getElementById('recent-section'),
    recentList: document.getElementById('recent-list'),
    dropOverlay: document.getElementById('drop-overlay'),
    loadingOverlay: document.getElementById('loading-overlay'),
    toast: document.getElementById('toast'),

    // Buttons
    btnOpenFile: document.getElementById('btn-open-file'),
    btnOpenFolder: document.getElementById('btn-open-folder'),
    adjacentDivider: document.getElementById('adjacent-divider'),
    adjacentNav: document.getElementById('adjacent-nav'),
    btnPrevComic: document.getElementById('btn-prev-comic'),
    btnNextComic: document.getElementById('btn-next-comic'),
    btnWelcomeOpen: document.getElementById('btn-welcome-open'),
    btnWelcomeFolder: document.getElementById('btn-welcome-folder'),

    // View & Fit buttons
    btnModeSingle: document.getElementById('btn-mode-single'),
    btnModeDouble: document.getElementById('btn-mode-double'),
    btnModeContinuous: document.getElementById('btn-mode-continuous'),
    btnFitBest: document.getElementById('btn-fit-best'),
    btnFitWidth: document.getElementById('btn-fit-width'),
    btnFitHeight: document.getElementById('btn-fit-height'),
    btnFitOrig: document.getElementById('btn-fit-orig'),
    btnToggleCover: document.getElementById('btn-toggle-cover'),
    btnToggleManga: document.getElementById('btn-toggle-manga'),
    btnRotateLeft: document.getElementById('btn-rotate-left'),
    btnRotateRight: document.getElementById('btn-rotate-right'),
    btnToggleLoupe: document.getElementById('btn-toggle-loupe'),
    btnToggleThumbs: document.getElementById('btn-toggle-thumbs'),
    btnFullscreen: document.getElementById('btn-fullscreen'),
    btnSettings: document.getElementById('btn-settings'),
    btnShortcuts: document.getElementById('btn-shortcuts'),

    // Window controls
    btnWinMin: document.getElementById('btn-win-min'),
    btnWinMax: document.getElementById('btn-win-max'),
    btnWinClose: document.getElementById('btn-win-close'),

    // Scrubber
    btnPagePrev: document.getElementById('btn-page-prev'),
    btnPageNext: document.getElementById('btn-page-next'),
    pageIndicator: document.getElementById('page-indicator-btn'),
    pageNum: document.getElementById('page-num'),
    pageTotal: document.getElementById('page-total'),
    pageSlider: document.getElementById('page-slider'),
    sliderTooltip: document.getElementById('slider-tooltip'),
    btnZoomIn: document.getElementById('btn-zoom-in'),
    btnZoomOut: document.getElementById('btn-zoom-out'),
    zoomLabel: document.getElementById('zoom-label'),

    // Thumbnail Tray
    thumbnailTray: document.getElementById('thumbnail-tray'),
    thumbnailStrip: document.getElementById('thumbnail-strip'),
    btnCloseTray: document.getElementById('btn-close-tray'),

    // Modals
    gotoModal: document.getElementById('goto-modal'),
    gotoInput: document.getElementById('goto-input'),
    gotoMaxLabel: document.getElementById('goto-max-label'),
    btnGotoOk: document.getElementById('btn-goto-ok'),
    btnGotoCancel: document.getElementById('btn-goto-cancel'),
    resumeModal: document.getElementById('resume-modal'),
    resumeMessage: document.getElementById('resume-message'),
    btnResumeStartOver: document.getElementById('btn-resume-start-over'),
    btnResumeContinue: document.getElementById('btn-resume-continue'),
    settingsModal: document.getElementById('settings-modal'),
    btnCloseSettings: document.getElementById('btn-close-settings'),
    btnSettingsDone: document.getElementById('btn-settings-done'),
    settingFullscreen: document.getElementById('setting-fullscreen'),
    settingContinue: document.getElementById('setting-continue'),
    settingEscClose: document.getElementById('setting-esc-close'),
    btnThemeDark: document.getElementById('btn-theme-dark'),
    btnThemeLight: document.getElementById('btn-theme-light'),
    shortcutsModal: document.getElementById('shortcuts-modal'),
    btnCloseShortcuts: document.getElementById('btn-close-shortcuts'),

    // Click zones
    zonePrev: document.getElementById('zone-prev'),
    zoneCenter: document.getElementById('zone-center'),
    zoneNext: document.getElementById('zone-next'),

    // Loupe
    magnifierLoupe: document.getElementById('magnifier-loupe'),
    loupeCanvas: document.getElementById('loupe-canvas'),
    loupeZoomText: document.getElementById('loupe-zoom-text')
  };

  let loupeController = null;

  // Initialize
  function init() {
    loupeController = new LoupeController(el.magnifierLoupe, el.loupeCanvas, el.loupeZoomText);

    bindEvents();
    loadRecentComics();
    applyViewModeClasses();

    window.cbViewAPI.getSettings().then((saved) => {
      if (saved) {
        state.settings = { ...state.settings, ...saved };
        if (saved.viewMode) state.viewMode = saved.viewMode;
        if (saved.fitMode) state.fitMode = saved.fitMode;
        if (typeof saved.coverOffset === 'boolean') state.coverOffset = saved.coverOffset;
        if (typeof saved.mangaMode === 'boolean') state.mangaMode = saved.mangaMode;
        applyTheme(state.settings.theme);
        applyViewModeClasses();
      }
    });

    // Listen for file opened via command line argument / double-click
    window.cbViewAPI.onLoadFileFromArgs((filePath) => {
      if (filePath) openComicFile(filePath);
    });

    // Check if initial file was passed on launch
    window.cbViewAPI.getInitialFile().then((initialFile) => {
      if (initialFile) {
        openComicFile(initialFile);
      }
    });

    window.cbViewAPI.onFullscreenChange((isFull) => {
      state.isFullscreen = isFull;
      updateFullscreenButton();
    });

    window.cbViewAPI.isFullscreen().then((isFull) => {
      state.isFullscreen = isFull;
      updateFullscreenButton();
      resetAutoHideTimer();
    });
  }

  // Toast Notification
  let toastTimer = null;
  function showToast(msg, duration = 2500) {
    if (toastTimer) clearTimeout(toastTimer);
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, duration);
  }

  function applyTheme(theme) {
    const isLight = theme === 'light';
    document.body.classList.toggle('theme-light', isLight);
    document.body.classList.toggle('theme-dark', !isLight);
    el.btnThemeDark.classList.toggle('active', !isLight);
    el.btnThemeLight.classList.toggle('active', isLight);
  }

  function openSettingsModal() {
    el.settingFullscreen.checked = !!state.settings.fullscreenByDefault;
    el.settingContinue.checked = !!state.settings.askContinueReading;
    el.settingEscClose.checked = !!state.settings.escClosesApp;
    applyTheme(state.settings.theme);
    el.settingsModal.classList.remove('hidden');
  }

  async function updateSetting(partial) {
    state.settings = await window.cbViewAPI.saveSettings(partial);
    applyTheme(state.settings.theme);
  }

  function askResumeReading(title, savedPage, pageCount) {
    return new Promise((resolve) => {
      el.resumeMessage.textContent = `You previously reached page ${savedPage + 1} of ${pageCount} in "${title}".`;
      el.resumeModal.classList.remove('hidden');
      el.btnResumeContinue.focus();

      const cleanup = (shouldContinue) => {
        el.resumeModal.classList.add('hidden');
        el.btnResumeContinue.removeEventListener('click', onContinue);
        el.btnResumeStartOver.removeEventListener('click', onStartOver);
        window.removeEventListener('keydown', onKeyDown, true);
        resolve(shouldContinue);
      };

      const onContinue = () => cleanup(true);
      const onStartOver = () => cleanup(false);
      const onKeyDown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          cleanup(true);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          cleanup(false);
        }
      };

      el.btnResumeContinue.addEventListener('click', onContinue);
      el.btnResumeStartOver.addEventListener('click', onStartOver);
      window.addEventListener('keydown', onKeyDown, true);
    });
  }

  // Open Comic
  async function openComicFile(filePath) {
    if (!filePath) return;
    el.welcomeScreen.classList.add('hidden');
    el.loadingOverlay.classList.remove('hidden');

    const result = await window.cbViewAPI.loadComic(filePath);
    el.loadingOverlay.classList.add('hidden');
    if (!result.success) {
      if (!state.currentComic) {
        el.welcomeScreen.classList.remove('hidden');
      }
      showToast(`Error: ${result.error}`, 4000);
      return;
    }

    state.currentComic = result;
    state.rotation = 0;
    state.zoomFactor = 1.0;
    state.thumbnailsLoaded = false;

    // Show comic viewport, hide welcome
    el.welcomeScreen.classList.add('hidden');
    el.comicViewport.classList.remove('hidden');
    el.bottomBar.classList.remove('hidden');

    // Title
    el.comicTitle.textContent = result.title;
    el.comicTitle.title = result.filePath;
    document.title = `${result.title} - Kapow`;

    // Page count
    el.pageTotal.textContent = result.pageCount;
    el.pageSlider.max = result.pageCount;
    el.gotoMaxLabel.textContent = `of ${result.pageCount}`;

    // Adjacent comic navigation buttons
    updateAdjacentButtons();

    // Restore last read position or start at 0
    let startPage = 0;
    if (result.lastProgress && result.lastProgress > 0 && result.lastProgress < result.pageCount) {
      if (state.settings.askContinueReading) {
        const shouldContinue = await askResumeReading(result.title, result.lastProgress, result.pageCount);
        if (shouldContinue) {
          startPage = result.lastProgress;
          showToast(`Resumed at page ${startPage + 1} of ${result.pageCount}`);
        } else {
          startPage = 0;
          showToast(`Starting over: ${result.title}`);
        }
      } else {
        startPage = result.lastProgress;
        showToast(`Resumed at page ${startPage + 1} of ${result.pageCount}`);
      }
    } else {
      showToast(`Loaded: ${result.title} (${result.pageCount} pages)`);
    }

    goToPage(startPage, true);
    if (!el.thumbnailTray.classList.contains('hidden')) {
      buildThumbnailStrip();
    } else {
      el.thumbnailStrip.innerHTML = '';
    }
  }

  function updateAdjacentButtons() {
    if (!state.currentComic || !state.currentComic.isFolder || !state.currentComic.adjacent) {
      el.adjacentNav.classList.add('hidden');
      el.adjacentDivider.classList.add('hidden');
      el.btnPrevComic.disabled = true;
      el.btnNextComic.disabled = true;
      return;
    }
    el.adjacentNav.classList.remove('hidden');
    el.adjacentDivider.classList.remove('hidden');
    const adj = state.currentComic.adjacent;
    el.btnPrevComic.disabled = !adj.prev;
    el.btnNextComic.disabled = !adj.next;
    el.btnPrevComic.title = adj.prev ? `Previous Comic: ${adj.prev}` : 'No previous comic';
    el.btnNextComic.title = adj.next ? `Next Comic: ${adj.next}` : 'No next comic';
  }

  // Load Recent Comics list on Welcome screen
  async function loadRecentComics() {
    const recents = await window.cbViewAPI.getRecentList();
    if (!recents || recents.length === 0) {
      el.recentSection.classList.add('hidden');
      return;
    }

    el.recentList.innerHTML = '';
    recents.forEach(item => {
      const li = document.createElement('li');
      li.className = 'recent-item';
      li.innerHTML = `
        <span class="recent-item-title" title="${item.filePath}">${item.title}</span>
        <span class="recent-item-progress">${item.pageCount} pages</span>
      `;
      li.addEventListener('click', () => openComicFile(item.filePath));
      el.recentList.appendChild(li);
    });

    el.recentSection.classList.remove('hidden');
  }

  // Page Navigation
  function goToPage(pageIndex, force = false) {
    if (!state.currentComic || state.currentComic.pageCount === 0) return;
    
    // Bounds check
    const maxPage = state.currentComic.pageCount - 1;
    pageIndex = Math.max(0, Math.min(pageIndex, maxPage));

    // Handle double-page alignment
    if (state.viewMode === 'double' && !force) {
      if (state.coverOffset && pageIndex > 0 && pageIndex % 2 === 0) {
        pageIndex -= 1; // Align to odd page (e.g. 1-2, 3-4, 5-6)
      } else if (!state.coverOffset && pageIndex % 2 !== 0) {
        pageIndex -= 1; // Align to even page (e.g. 0-1, 2-3, 4-5)
      }
    }

    state.currentPage = pageIndex;
    updateUI();
    renderPages();

    // Save progress
    window.cbViewAPI.saveProgress(state.currentComic.filePath, state.currentPage);
  }

  function nextPage() {
    if (!state.currentComic) return;
    const maxPage = state.currentComic.pageCount - 1;

    let step = 1;
    if (state.viewMode === 'double') {
      const renderedCount = el.readingContent.querySelectorAll('.comic-page-img').length;
      if ((state.coverOffset && state.currentPage === 0) || renderedCount <= 1) {
        step = 1; // Next from cover or solo spread
      } else {
        step = 2; // Jump by two pages in double mode
      }
    }

    if (state.currentPage + step > maxPage) {
      // Reached the end of the comic
      if (state.currentComic.isFolder && state.currentComic.adjacent && state.currentComic.adjacent.next) {
        showToast('Last page! Press Shift+Right or Next Comic to open next issue');
      } else {
        showToast('Reached last page');
      }
      return;
    }

    goToPage(state.currentPage + step, true);
  }

  function prevPage() {
    if (!state.currentComic) return;

    let step = 1;
    if (state.viewMode === 'double') {
      if (state.coverOffset && state.currentPage === 1) {
        step = 1; // Prev from page 1 is cover (page 0)
      } else {
        step = 2;
      }
    }

    if (state.currentPage - step < 0) {
      if (state.currentPage > 0) {
        goToPage(0);
      } else {
        showToast('First page');
      }
      return;
    }

    goToPage(state.currentPage - step, true);
  }

  // Render Pages
  function renderPages() {
    if (!state.currentComic) return;
    const count = state.currentComic.pageCount;

    if (state.viewMode === 'continuous') {
      renderContinuousView();
      return;
    }

    const pagesToRender = [];

    if (state.viewMode === 'single') {
      pagesToRender.push(state.currentPage);
    } else if (state.viewMode === 'double') {
      // If coverOffset is true and we're at page 0, show only cover
      if (state.coverOffset && state.currentPage === 0) {
        pagesToRender.push(0);
      } else {
        const p1 = state.currentPage;
        const p2 = state.currentPage + 1 < count ? state.currentPage + 1 : null;

        // If manga mode, reverse page order (Right-to-Left)
        if (state.mangaMode) {
          if (p2 !== null) pagesToRender.push(p2);
          pagesToRender.push(p1);
        } else {
          pagesToRender.push(p1);
          if (p2 !== null) pagesToRender.push(p2);
        }
      }
    }

    const renderToken = (state._renderToken = (state._renderToken || 0) + 1);
    const newImages = [];
    let readyCount = 0;

    const commitSwap = () => {
      if (state._renderToken !== renderToken) return;
      el.readingContent.replaceChildren(...newImages);
      el.comicViewport.scrollTop = 0;
      el.comicViewport.scrollLeft = 0;
      highlightActiveThumbnail();
      if (loupeController && loupeController.isActive()) {
        loupeController.draw();
      }
    };

    pagesToRender.forEach((pageIdx) => {
      const img = document.createElement('img');
      img.className = 'comic-page-img';
      const cacheBust = encodeURIComponent(state.currentComic.title);
      img.src = window.cbViewAPI.getPageUrl ? window.cbViewAPI.getPageUrl(pageIdx, cacheBust) : `comic-page://page/${pageIdx}?c=${cacheBust}`;
      img.dataset.page = pageIdx;
      img.alt = `Page ${pageIdx + 1}`;
      
      applyTransform(img);

      const onReady = async () => {
        if (state._renderToken !== renderToken) return;
        try {
          if (typeof img.decode === 'function') {
            await img.decode();
          }
        } catch (e) {
          // ignore decode error on broken/aborted image
        }
        if (state._renderToken !== renderToken) return;
        if (state.viewMode === 'double' && img.naturalWidth > img.naturalHeight * 1.15) {
          if (pageIdx === state.currentPage) {
            img.classList.add('double-spread-solo');
            for (let i = newImages.length - 1; i >= 0; i--) {
              if (newImages[i] !== img) newImages.splice(i, 1);
            }
            el.pageNum.textContent = `${pageIdx + 1}`;
          } else {
            const idx = newImages.indexOf(img);
            if (idx !== -1) newImages.splice(idx, 1);
            el.pageNum.textContent = `${state.currentPage + 1}`;
          }
        }
        readyCount++;
        if (readyCount >= pagesToRender.length) {
          commitSwap();
        }
        preloadAdjacentPages(pageIdx);
      };

      img.onload = onReady;
      img.onerror = () => {
        console.error('Failed to load page image:', pageIdx);
        showToast(`Failed to display page ${pageIdx + 1}`);
        onReady();
      };

      newImages.push(img);
    });
  }

  // Continuous Scroll / Webtoon Mode
  function renderContinuousView() {
    el.readingContent.innerHTML = '';
    const count = state.currentComic.pageCount;

    for (let i = 0; i < count; i++) {
      const img = document.createElement('img');
      img.className = 'comic-page-img continuous-page';
      const cacheBust = encodeURIComponent(state.currentComic.title);
      img.src = window.cbViewAPI.getPageUrl ? window.cbViewAPI.getPageUrl(i, cacheBust) : `comic-page://page/${i}?c=${cacheBust}`;
      img.dataset.page = i;
      img.loading = 'lazy';
      img.alt = `Page ${i + 1}`;
      applyTransform(img);
      el.readingContent.appendChild(img);
    }

    // Scroll to current page
    setTimeout(() => {
      const targetImg = el.readingContent.querySelector(`[data-page="${state.currentPage}"]`);
      if (targetImg) {
        targetImg.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
    }, 50);

    // Track scroll to update current page indicator
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio > 0.4) {
          const p = parseInt(entry.target.dataset.page, 10);
          state.currentPage = p;
          updateUI(false);
          highlightActiveThumbnail();
          break;
        }
      }
    }, {
      root: el.comicViewport,
      threshold: [0.4, 0.6]
    });

    el.readingContent.querySelectorAll('.continuous-page').forEach(img => observer.observe(img));
  }

  function applyTransform(img) {
    let transform = '';
    if (state.rotation !== 0) {
      transform += `rotate(${state.rotation}deg) `;
    }
    if (state.zoomFactor !== 1.0) {
      transform += `scale(${state.zoomFactor}) `;
    }
    img.style.transform = transform.trim();
  }

  function updateTransforms() {
    el.readingContent.querySelectorAll('.comic-page-img').forEach(applyTransform);
    el.zoomLabel.textContent = `${Math.round(state.zoomFactor * 100)}%`;
  }

  // View Mode and Fit Mode CSS Classes
  function applyViewModeClasses() {
    el.comicViewport.classList.remove('mode-single', 'mode-double', 'mode-continuous', 'fit-best', 'fit-width', 'fit-height', 'fit-orig');
    el.comicViewport.classList.add(`mode-${state.viewMode}`, `fit-${state.fitMode}`);

    // Update buttons
    el.btnModeSingle.classList.toggle('active', state.viewMode === 'single');
    el.btnModeDouble.classList.toggle('active', state.viewMode === 'double');
    el.btnModeContinuous.classList.toggle('active', state.viewMode === 'continuous');

    el.btnFitBest.classList.toggle('active', state.fitMode === 'best');
    el.btnFitWidth.classList.toggle('active', state.fitMode === 'width');
    el.btnFitHeight.classList.toggle('active', state.fitMode === 'height');
    el.btnFitOrig.classList.toggle('active', state.fitMode === 'orig');

    el.btnToggleCover.classList.toggle('active', state.coverOffset);
    el.btnToggleManga.classList.toggle('active', state.mangaMode);
  }

  function setViewMode(mode) {
    state.viewMode = mode;
    applyViewModeClasses();
    renderPages();
    window.cbViewAPI.saveSettings({ viewMode: mode });
  }

  function setFitMode(mode) {
    state.fitMode = mode;
    state.zoomFactor = 1.0;
    applyViewModeClasses();
    updateTransforms();
    window.cbViewAPI.saveSettings({ fitMode: mode });
  }

  function rotate(degDelta) {
    state.rotation = (state.rotation + degDelta + 360) % 360;
    updateTransforms();
    showToast(`Rotation: ${state.rotation}°`);
  }

  function zoom(delta) {
    state.zoomFactor = Math.max(0.2, Math.min(4.0, state.zoomFactor + delta));
    updateTransforms();
  }

  function resetZoom() {
    state.zoomFactor = 1.0;
    updateTransforms();
  }

  // UI Updates (indicators, scrubber)
  function updateUI(updateSlider = true) {
    if (!state.currentComic) return;
    const current = state.currentPage + 1;
    const total = state.currentComic.pageCount;

    if (state.viewMode === 'double' && state.currentPage + 1 < total && !(state.coverOffset && state.currentPage === 0)) {
      el.pageNum.textContent = `${current}-${current + 1}`;
    } else {
      el.pageNum.textContent = current;
    }

    if (updateSlider) {
      el.pageSlider.value = current;
    }
  }

  // Thumbnail Strip
  function buildThumbnailStrip() {
    if (!state.currentComic) return;
    el.thumbnailStrip.innerHTML = '';
    const count = state.currentComic.pageCount;

    for (let i = 0; i < count; i++) {
      const card = document.createElement('div');
      card.className = 'thumb-card';
      card.dataset.page = i;

      const img = document.createElement('img');
      img.className = 'thumb-img';
      const cacheBust = encodeURIComponent(state.currentComic.title);
      img.src = window.cbViewAPI.getPageUrl ? window.cbViewAPI.getPageUrl(i, cacheBust) : `comic-page://page/${i}?c=${cacheBust}&t=thumb`;
      img.loading = 'lazy';

      const num = document.createElement('div');
      num.className = 'thumb-num';
      num.textContent = `${i + 1}`;

      card.appendChild(img);
      card.appendChild(num);

      card.addEventListener('click', () => {
        goToPage(i);
      });

      el.thumbnailStrip.appendChild(card);
    }

    state.thumbnailsLoaded = true;
    highlightActiveThumbnail();
  }

  function highlightActiveThumbnail() {
    if (!state.thumbnailsLoaded) return;
    el.thumbnailStrip.querySelectorAll('.thumb-card').forEach(c => {
      const page = parseInt(c.dataset.page, 10);
      const isActive = (state.viewMode === 'double')
        ? (page === state.currentPage || (page === state.currentPage + 1 && !(state.coverOffset && state.currentPage === 0)))
        : (page === state.currentPage);
      c.classList.toggle('active', isActive);
      if (isActive) {
        c.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    });
  }

  function preloadAdjacentPages(currentIdx) {
    if (!state.currentComic) return;
    const cacheBust = encodeURIComponent(state.currentComic.title);
    const max = state.currentComic.pageCount - 1;
    for (let offset = 1; offset <= 2; offset++) {
      const nextIdx = currentIdx + offset;
      if (nextIdx <= max) {
        const pre = new Image();
        pre.src = window.cbViewAPI.getPageUrl ? window.cbViewAPI.getPageUrl(nextIdx, cacheBust) : `comic-page://page/${nextIdx}?c=${cacheBust}`;
      }
    }
  }

  function toggleThumbnails() {
    const isHidden = el.thumbnailTray.classList.toggle('hidden');
    el.btnToggleThumbs.classList.toggle('active', !isHidden);
    if (!isHidden) {
      if (!state.thumbnailsLoaded) {
        buildThumbnailStrip();
      }
      highlightActiveThumbnail();
    }
  }

  // Auto-hide Toolbars in Fullscreen / Reading
  function resetAutoHideTimer() {
    if (state.autoHideTimeout) clearTimeout(state.autoHideTimeout);
    showBars(true);

    if (state.isFullscreen && state.currentComic) {
      state.autoHideTimeout = setTimeout(() => {
        showBars(false);
      }, 2500);
    }
  }

  function showBars(show) {
    state.isBarsVisible = show;
    el.topBar.classList.toggle('autohide', !show);
    el.bottomBar.classList.toggle('autohide', !show);
  }

  function toggleFullscreen() {
    window.cbViewAPI.toggleFullscreen().then(isFull => {
      state.isFullscreen = isFull;
      updateFullscreenButton();
      resetAutoHideTimer();
    });
  }

  function updateFullscreenButton() {
    el.btnFullscreen.classList.toggle('active', state.isFullscreen);
    const svg = el.btnFullscreen.querySelector('svg');
    if (state.isFullscreen) {
      // Exit fullscreen icon
      svg.innerHTML = '<path fill="currentColor" d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/>';
    } else {
      // Enter fullscreen icon
      svg.innerHTML = '<path fill="currentColor" d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/>';
    }
  }

  // Adjacent Comics Navigation
  async function loadAdjacentComic(direction) {
    if (!state.currentComic || !state.currentComic.isFolder) return;
    showToast(`Loading ${direction} comic issue...`);
    const result = await window.cbViewAPI.loadAdjacentComic(direction);
    if (!result) {
      showToast(`No ${direction} comic file in this folder`);
      return;
    }
    if (!result.success) {
      showToast(`Error: ${result.error}`);
      return;
    }
    state.currentComic = result;
    state.rotation = 0;
    state.zoomFactor = 1.0;
    state.thumbnailsLoaded = false;

    el.comicTitle.textContent = result.title;
    el.comicTitle.title = result.filePath;
    document.title = `${result.title} - Kapow`;

    el.pageTotal.textContent = result.pageCount;
    el.pageSlider.max = result.pageCount;
    el.gotoMaxLabel.textContent = `of ${result.pageCount}`;
    updateAdjacentButtons();

    goToPage(0, true);
    if (!el.thumbnailTray.classList.contains('hidden')) {
      buildThumbnailStrip();
    } else {
      el.thumbnailStrip.innerHTML = '';
    }
    showToast(`Opened: ${result.title}`);
  }

  // Event Listeners
  function bindEvents() {
    // Top bar actions
    el.btnOpenFile.addEventListener('click', async () => {
      const file = await window.cbViewAPI.openFileDialog();
      if (file) openComicFile(file);
    });

    el.btnOpenFolder.addEventListener('click', async () => {
      const folder = await window.cbViewAPI.openFolderDialog();
      if (folder) openComicFile(folder);
    });

    el.btnWelcomeOpen.addEventListener('click', async () => {
      const file = await window.cbViewAPI.openFileDialog();
      if (file) openComicFile(file);
    });

    el.btnWelcomeFolder.addEventListener('click', async () => {
      const folder = await window.cbViewAPI.openFolderDialog();
      if (folder) openComicFile(folder);
    });

    el.btnPrevComic.addEventListener('click', () => loadAdjacentComic('prev'));
    el.btnNextComic.addEventListener('click', () => loadAdjacentComic('next'));

    // View modes
    el.btnModeSingle.addEventListener('click', () => setViewMode('single'));
    el.btnModeDouble.addEventListener('click', () => setViewMode('double'));
    el.btnModeContinuous.addEventListener('click', () => setViewMode('continuous'));

    // Fit modes
    el.btnFitBest.addEventListener('click', () => setFitMode('best'));
    el.btnFitWidth.addEventListener('click', () => setFitMode('width'));
    el.btnFitHeight.addEventListener('click', () => setFitMode('height'));
    el.btnFitOrig.addEventListener('click', () => setFitMode('orig'));

    // Toggles
    el.btnToggleCover.addEventListener('click', () => {
      state.coverOffset = !state.coverOffset;
      applyViewModeClasses();
      goToPage(state.currentPage, true);
      showToast(`Cover offset: ${state.coverOffset ? 'ON' : 'OFF'}`);
    });

    el.btnToggleManga.addEventListener('click', () => {
      state.mangaMode = !state.mangaMode;
      applyViewModeClasses();
      renderPages();
      showToast(`Manga mode (Right-to-Left): ${state.mangaMode ? 'ON' : 'OFF'}`);
    });

    // Rotation
    el.btnRotateLeft.addEventListener('click', () => rotate(-90));
    el.btnRotateRight.addEventListener('click', () => rotate(90));

    // Loupe & Thumbs
    el.btnToggleLoupe.addEventListener('click', () => {
      const active = loupeController.toggle();
      el.btnToggleLoupe.classList.toggle('active', active);
    });

    el.btnToggleThumbs.addEventListener('click', toggleThumbnails);
    el.btnCloseTray.addEventListener('click', toggleThumbnails);

    // Fullscreen, Settings & Shortcuts
    el.btnFullscreen.addEventListener('click', toggleFullscreen);
    el.btnSettings.addEventListener('click', openSettingsModal);
    el.btnCloseSettings.addEventListener('click', () => el.settingsModal.classList.add('hidden'));
    el.btnSettingsDone.addEventListener('click', () => el.settingsModal.classList.add('hidden'));
    el.settingFullscreen.addEventListener('change', (e) => {
      updateSetting({ fullscreenByDefault: e.target.checked });
    });
    el.settingContinue.addEventListener('change', (e) => {
      updateSetting({ askContinueReading: e.target.checked });
    });
    el.settingEscClose.addEventListener('change', (e) => {
      updateSetting({ escClosesApp: e.target.checked });
    });
    el.btnThemeDark.addEventListener('click', () => updateSetting({ theme: 'dark' }));
    el.btnThemeLight.addEventListener('click', () => updateSetting({ theme: 'light' }));
    el.btnShortcuts.addEventListener('click', () => el.shortcutsModal.classList.remove('hidden'));
    el.btnCloseShortcuts.addEventListener('click', () => el.shortcutsModal.classList.add('hidden'));

    // Window controls
    el.btnWinMin.addEventListener('click', () => window.cbViewAPI.minimize());
    el.btnWinMax.addEventListener('click', () => window.cbViewAPI.maximize());
    el.btnWinClose.addEventListener('click', () => window.cbViewAPI.close());

    // Scrubber controls
    el.btnPagePrev.addEventListener('click', prevPage);
    el.btnPageNext.addEventListener('click', nextPage);

    el.pageSlider.addEventListener('input', (e) => {
      const p = parseInt(e.target.value, 10);
      el.sliderTooltip.textContent = p;
      el.sliderTooltip.classList.remove('hidden');
      const ratio = (p - 1) / (parseInt(el.pageSlider.max, 10) - 1 || 1);
      el.sliderTooltip.style.left = `${ratio * 100}%`;
    });

    el.pageSlider.addEventListener('change', (e) => {
      el.sliderTooltip.classList.add('hidden');
      goToPage(parseInt(e.target.value, 10) - 1);
    });

    el.pageIndicator.addEventListener('click', () => {
      if (!state.currentComic) return;
      el.gotoInput.value = state.currentPage + 1;
      el.gotoInput.max = state.currentComic.pageCount;
      el.gotoModal.classList.remove('hidden');
      el.gotoInput.focus();
      el.gotoInput.select();
    });

    el.btnGotoOk.addEventListener('click', () => {
      const p = parseInt(el.gotoInput.value, 10);
      if (!isNaN(p) && p >= 1) {
        goToPage(p - 1);
      }
      el.gotoModal.classList.add('hidden');
    });

    el.btnGotoCancel.addEventListener('click', () => el.gotoModal.classList.add('hidden'));
    el.gotoInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') el.btnGotoOk.click();
      if (e.key === 'Escape') el.btnGotoCancel.click();
    });

    el.btnZoomIn.addEventListener('click', () => zoom(0.15));
    el.btnZoomOut.addEventListener('click', () => zoom(-0.15));

    // Click Zones
    el.zonePrev.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.mangaMode) nextPage(); else prevPage();
    });

    el.zoneNext.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.mangaMode) prevPage(); else nextPage();
    });

    el.zoneCenter.addEventListener('click', () => {
      showBars(!state.isBarsVisible);
    });

    // Double-click comic viewport to toggle fullscreen
    el.comicViewport.addEventListener('dblclick', (e) => {
      if (e.target.closest('.btn') || e.target.closest('.modal-card')) return;
      toggleFullscreen();
    });

    // Mouse movement: Auto-hide handling & Loupe update
    window.addEventListener('mousemove', (e) => {
      resetAutoHideTimer();
      if (loupeController) {
        loupeController.updatePosition(e.clientX, e.clientY);
      }
    });

    // Right-click hold for instant magnifying loupe
    window.addEventListener('mousedown', (e) => {
      if (e.button === 2) { // Right Click
        e.preventDefault();
        loupeController.setRightClickState(true);
      } else if (e.button === 0 && (state.fitMode === 'orig' || state.zoomFactor > 1.0)) {
        // Panning drag
        state.isDragging = true;
        state.dragStartX = e.clientX;
        state.dragStartY = e.clientY;
        state.scrollStartX = el.comicViewport.scrollLeft;
        state.scrollStartY = el.comicViewport.scrollTop;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) {
        loupeController.setRightClickState(false);
      }
      state.isDragging = false;
    });

    window.addEventListener('contextmenu', (e) => {
      // Prevent default browser context menu on comic view
      if (e.target.closest('#comic-viewport')) {
        e.preventDefault();
      }
    });

    // Panning mouse move
    window.addEventListener('mousemove', (e) => {
      if (state.isDragging) {
        const dx = e.clientX - state.dragStartX;
        const dy = e.clientY - state.dragStartY;
        el.comicViewport.scrollLeft = state.scrollStartX - dx;
        el.comicViewport.scrollTop = state.scrollStartY - dy;
      }
    });

    // Mouse Wheel
    window.addEventListener('wheel', (e) => {
      // If loupe is active, wheel adjusts loupe zoom
      if (loupeController.isActive()) {
        e.preventDefault();
        loupeController.adjustZoom(e.deltaY < 0 ? 0.2 : -0.2);
        return;
      }

      // If Ctrl is held, zoom image
      if (e.ctrlKey) {
        e.preventDefault();
        zoom(e.deltaY < 0 ? 0.15 : -0.15);
        return;
      }

      // In Fit-Height or Best-Fit, wheel turns pages!
      if (state.viewMode !== 'continuous' && (state.fitMode === 'best' || state.fitMode === 'height')) {
        e.preventDefault();
        if (e.deltaY > 20) {
          if (state.mangaMode) prevPage(); else nextPage();
        } else if (e.deltaY < -20) {
          if (state.mangaMode) nextPage(); else prevPage();
        }
      }
    }, { passive: false });

    // Drag and Drop files onto window
    window.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.dropOverlay.classList.remove('hidden');
    });

    window.addEventListener('dragleave', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight) {
        el.dropOverlay.classList.add('hidden');
      }
    });

    window.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.dropOverlay.classList.add('hidden');
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        const file = e.dataTransfer.files[0];
        const droppedPath = window.cbViewAPI.getFilePath ? window.cbViewAPI.getFilePath(file) : (file.path || '');
        if (droppedPath) {
          openComicFile(droppedPath);
        } else {
          showToast('Could not resolve dropped file path', 3000);
        }
      }
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      // If modal is open, let modal handle it
      if (!el.gotoModal.classList.contains('hidden') || !el.shortcutsModal.classList.contains('hidden') || !el.resumeModal.classList.contains('hidden') || !el.settingsModal.classList.contains('hidden')) {
        if (e.key === 'Escape') {
          el.gotoModal.classList.add('hidden');
          el.shortcutsModal.classList.add('hidden');
          el.settingsModal.classList.add('hidden');
        }
        return;
      }

      // Shift + Left / Right: Adjacent comic issue
      if (e.shiftKey && (e.key === 'ArrowRight' || e.key === 'PageDown')) {
        e.preventDefault();
        loadAdjacentComic('next');
        return;
      }
      if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'PageUp')) {
        e.preventDefault();
        loadAdjacentComic('prev');
        return;
      }

      // Standard Navigation
      switch (e.key) {
        case 'ArrowRight':
        case 'PageDown':
        case ' ': // Spacebar
        case 'd':
        case 'D':
          e.preventDefault();
          if (state.mangaMode) prevPage(); else nextPage();
          break;

        case 'ArrowLeft':
        case 'PageUp':
        case 'Backspace':
        case 'a':
        case 'A':
          e.preventDefault();
          if (state.mangaMode) nextPage(); else prevPage();
          break;

        case 'Home':
          e.preventDefault();
          goToPage(0);
          break;

        case 'End':
          e.preventDefault();
          if (state.currentComic) goToPage(state.currentComic.pageCount - 1);
          break;

        // View Modes
        case '1':
          setViewMode('single');
          break;
        case '2':
          setViewMode('double');
          break;
        case 'v':
        case 'V':
          setViewMode(state.viewMode === 'continuous' ? 'single' : 'continuous');
          break;

        // Fit Modes
        case 'b':
        case 'B':
          setFitMode('best');
          break;
        case 'w':
        case 'W':
          setFitMode('width');
          break;
        case 'h':
        case 'H':
          setFitMode('height');
          break;
        case 'o':
        case 'O':
          setFitMode('orig');
          break;

        // Toggles
        case 'c':
        case 'C':
          el.btnToggleCover.click();
          break;
        case 'm':
        case 'M':
          el.btnToggleManga.click();
          break;

        // Rotation
        case 'r':
        case 'R':
          rotate(90);
          break;
        case 'l':
        case 'L':
          rotate(-90);
          break;

        // Loupe & Thumbs
        case 'z':
        case 'Z':
          el.btnToggleLoupe.click();
          break;
        case '[':
          loupeController.adjustSize(-30);
          break;
        case ']':
          loupeController.adjustSize(30);
          break;
        case 't':
        case 'T':
          toggleThumbnails();
          break;

        // Zoom
        case '+':
        case '=':
          zoom(0.15);
          break;
        case '-':
        case '_':
          zoom(-0.15);
          break;
        case '0':
          resetZoom();
          break;

        // Fullscreen
        case 'f':
        case 'F':
        case 'F11':
          e.preventDefault();
          toggleFullscreen();
          break;

        // Go to dialog
        case 'g':
        case 'G':
          e.preventDefault();
          el.pageIndicator.click();
          break;

        // Shortcuts Dialog
        case '?':
        case 'F1':
          e.preventDefault();
          el.shortcutsModal.classList.toggle('hidden');
          break;

        case 'x':
        case 'X':
          if (state.settings.escClosesApp) {
            window.cbViewAPI.close();
          }
          break;

        case 'Escape':
          if (state.settings.escClosesApp) {
            window.cbViewAPI.close();
          } else {
            if (state.isFullscreen) toggleFullscreen();
            if (!el.thumbnailTray.classList.contains('hidden')) toggleThumbnails();
          }
          break;

        // Ctrl + O: Open file
        case 'o':
        case 'O':
          if (e.ctrlKey) {
            e.preventDefault();
            el.btnOpenFile.click();
          }
          break;
      }
    });
  }

  // Start application
  document.addEventListener('DOMContentLoaded', init);
})();

