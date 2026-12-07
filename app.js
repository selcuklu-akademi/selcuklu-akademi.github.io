(function () {
  'use strict';

  const THEME_KEY = 'sa-portal-theme';
  const html = document.documentElement;
  const themeToggle = document.getElementById('theme-toggle');
  const themeLabel = document.getElementById('theme-label');
  const metaThemeColor = document.getElementById('meta-theme-color');
  const launchVeil = document.getElementById('launch-veil');
  const launchVeilTitle = document.getElementById('launch-veil-title');
  const toastEl = document.getElementById('portal-toast');
  const soonTile = document.getElementById('tile-soon');
  const activeTiles = Array.from(document.querySelectorAll('.workshop-tile[href]'));
  const allTiles = Array.from(document.querySelectorAll('.workshop-tile'));

  let isNavigating = false;
  let toastTimer = null;

  /* -----------------------------------------------------------------------
     1. AÇIK / KOYU TEMA YÖNETİMİ
     ----------------------------------------------------------------------- */
  function syncThemeUI(theme) {
    html.setAttribute('data-theme', theme);
    if (themeLabel) {
      themeLabel.textContent = theme === 'dark' ? 'Açık' : 'Koyu';
    }
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', theme === 'dark' ? '#08101e' : '#0f4c81');
    }
  }

  syncThemeUI(html.getAttribute('data-theme') || 'light');

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      themeToggle.classList.add('spinning');
      syncThemeUI(next);
      try { localStorage.setItem(THEME_KEY, next); } catch (_) {}
      setTimeout(() => themeToggle.classList.remove('spinning'), 460);
    });
  }

  /* -----------------------------------------------------------------------
     2. 3D MİNYATÜR EĞİLME (MASAÜSTÜ FARE HOVER)
     ----------------------------------------------------------------------- */
  const supportsFinePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (supportsFinePointer && !prefersReducedMotion) {
    activeTiles.forEach((tile) => {
      tile.addEventListener('pointermove', (e) => {
        if (isNavigating) return;
        const rect = tile.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rx = (0.5 - py) * 10;
        const ry = (px - 0.5) * 12;
        tile.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
        tile.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      });

      tile.addEventListener('pointerleave', () => {
        tile.style.setProperty('--rx', '0deg');
        tile.style.setProperty('--ry', '0deg');
      });
    });
  }

  /* -----------------------------------------------------------------------
     3. İMZA GEÇİŞ EFEKTİ (DÖN • YUVARLAN • KAYBOL → SAYFAYA GEÇ)
     ----------------------------------------------------------------------- */
  function spawnRipple(tile, clientX, clientY) {
    const rect = tile.getBoundingClientRect();
    const x = typeof clientX === 'number' ? clientX - rect.left : rect.width / 2;
    const y = typeof clientY === 'number' ? clientY - rect.top : rect.height / 2;
    const size = Math.max(rect.width, rect.height);
    const ripple = document.createElement('span');
    ripple.className = 'tile-ripple';
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    tile.appendChild(ripple);
    setTimeout(() => ripple.remove(), 650);
  }

  function launchWorkshop(tile, originEvent) {
    if (isNavigating) return;
    const targetUrl = tile.getAttribute('href');
    if (!targetUrl) return;

    const moduleId = tile.dataset.module || '';
    const title = tile.dataset.title || '';
    if (typeof window.trackEvent === 'function') {
      window.trackEvent('portal_module_open', { module: moduleId });
    }

    if (prefersReducedMotion) {
      window.location.href = targetUrl;
      return;
    }

    isNavigating = true;

    const rect = tile.getBoundingClientRect();
    const cx = originEvent && originEvent.clientX ? originEvent.clientX : rect.left + rect.width / 2;
    const cy = originEvent && originEvent.clientY ? originEvent.clientY : rect.top + rect.height / 2;

    spawnRipple(tile, cx, cy);

    // Tıklanan tuş 3D dönüp yuvarlanarak kaybolur, diğerleri yumuşakça çekilir
    tile.classList.add('is-launching');
    allTiles.forEach((other) => {
      if (other !== tile) other.classList.add('is-dismissed');
    });

    // Kısa an sonra renkli geçiş perdesi tıklanan noktadan açılır
    if (launchVeil) {
      launchVeil.style.setProperty('--vx', `${Math.round(cx)}px`);
      launchVeil.style.setProperty('--vy', `${Math.round(cy)}px`);
      launchVeil.style.setProperty('--veil-c1', tile.dataset.accent || '#0284c7');
      launchVeil.style.setProperty('--veil-c2', tile.dataset.accent2 || '#06b6d4');
      if (launchVeilTitle) launchVeilTitle.textContent = title;
      setTimeout(() => launchVeil.classList.add('is-open'), 190);
    }

    setTimeout(() => {
      window.location.href = targetUrl;
    }, 560);
  }

  activeTiles.forEach((tile) => {
    tile.addEventListener('click', (e) => {
      // Orta tuş / Ctrl / Cmd / Shift ile yeni sekmede açma davranışını koru
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      launchWorkshop(tile, e);
    });
  });

  // Tarayıcı "Geri" tuşuyla dönüldüğünde sahneyi tertemiz sıfırla
  function resetScene() {
    isNavigating = false;
    allTiles.forEach((t) => {
      t.classList.remove('is-launching', 'is-dismissed', 'is-wiggling');
      t.style.setProperty('--rx', '0deg');
      t.style.setProperty('--ry', '0deg');
    });
    if (launchVeil) launchVeil.classList.remove('is-open');
  }

  window.addEventListener('pageshow', resetScene);

  /* -----------------------------------------------------------------------
     4. YAKINDA KARTI MİKRO ETKİLEŞİMİ
     ----------------------------------------------------------------------- */
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 2600);
  }

  if (soonTile) {
    soonTile.addEventListener('click', (e) => {
      if (isNavigating) return;
      soonTile.classList.remove('is-wiggling');
      void soonTile.offsetWidth;
      soonTile.classList.add('is-wiggling');
      spawnRipple(soonTile, e.clientX, e.clientY);
      showToast('Yeni dijital eğitim atölyemiz çok yakında burada!');
    });
  }

  /* -----------------------------------------------------------------------
     5. KLAVYE KISAYOLLARI (1 → AÖL, 2 → AÖF)
     ----------------------------------------------------------------------- */
  window.addEventListener('keydown', (e) => {
    if (isNavigating || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const matched = activeTiles.find((t) => t.dataset.shortcut === e.key);
    if (matched) {
      e.preventDefault();
      launchWorkshop(matched, null);
    }
  });

  /* -----------------------------------------------------------------------
     6. PWA KURULUM BUTONU & SERVICE WORKER KAYDI
     ----------------------------------------------------------------------- */
  const installBtn = document.getElementById('pwa-install-btn');
  let deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn) installBtn.classList.remove('hidden');
  });

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch (_) {}
      deferredPrompt = null;
      installBtn.classList.add('hidden');
    });
  }

  window.addEventListener('appinstalled', () => {
    if (installBtn) installBtn.classList.add('hidden');
    showToast('Selçuklu Akademi cihazınıza eklendi!');
  });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
