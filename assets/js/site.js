// OpenDesk Official Website — Navigation, Theme, Accessibility & Copy Utilities
(function () {
  const root = document.documentElement;
  const savedTheme = localStorage.getItem('opendesk_web_theme');
  if (savedTheme === 'dark' || savedTheme === 'light') {
    root.setAttribute('data-theme', savedTheme);
  } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    root.setAttribute('data-theme', 'dark');
  }

  function updateThemeButton() {
    const isDark = root.getAttribute('data-theme') === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
      btn.setAttribute('title', isDark ? 'Switch to light theme' : 'Switch to dark theme');
      btn.innerHTML = isDark
        ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>'
        : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    updateThemeButton();

    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        try { localStorage.setItem('opendesk_web_theme', next); } catch {}
        updateThemeButton();
      });
    });

    // Accessible mobile navigation drawer
    const menuBtn = document.getElementById('mobile-menu-btn');
    const drawer = document.getElementById('mobile-drawer');
    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', () => {
        const open = drawer.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && drawer.classList.contains('open')) {
          drawer.classList.remove('open');
          menuBtn.setAttribute('aria-expanded', 'false');
          menuBtn.focus();
        }
      });
    }

    // Hero light/dark real desktop screenshot switcher
    const heroImg = document.getElementById('hero-app-screenshot');
    const switchBtns = document.querySelectorAll('[data-shot-mode]');
    if (heroImg && switchBtns.length) {
      switchBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.shotMode;
          heroImg.src = mode === 'dark' ? 'assets/img/screenshot-home-dark.png' : 'assets/img/screenshot-home-light.png';
          heroImg.alt = mode === 'dark'
            ? 'OpenDesk Suite desktop application running in dark theme on Windows'
            : 'OpenDesk Suite desktop application home workspace running on Windows';
          switchBtns.forEach((b) => b.classList.toggle('active', b === btn));
        });
      });
    }

    // Copy buttons (delegated so dynamically rendered checksums work too)
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-copy-text], [data-copy-target]');
      if (!btn) return;
      let text = btn.dataset.copyText || '';
      if (!text && btn.dataset.copyTarget) {
        const target = document.getElementById(btn.dataset.copyTarget);
        text = target ? target.textContent.trim() : '';
      }
      if (!text) return;
      const orig = btn.textContent;
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = 'Copied';
      } catch {
        btn.textContent = 'Copy manually';
      }
      setTimeout(() => { btn.textContent = orig; }, 1800);
    });
  });
})();
