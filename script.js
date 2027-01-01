/**
 * Complex Vision — small, dependency-free interactions
 * - Theme toggle (persisted)
 * - Mobile nav
 * - Header scroll state
 * - Lightbox for product screenshots
 * - Subtle reveal on scroll
 */
(() => {
  'use strict';

  const root = document.documentElement;
  const header = document.getElementById('site-header');
  const toggle = document.getElementById('theme-toggle');
  const menuBtn = document.getElementById('menu-toggle');
  const navLinks = document.getElementById('nav-links');
  const THEME_KEY = 'cv-theme';

  /* ---------- Theme ---------- */
  function safeGet(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }
  function safeSet(key, value) {
    try { localStorage.setItem(key, value); } catch (_) { /* ignore */ }
  }

  function getPreferredTheme() {
    const saved = safeGet(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }

  function applyTheme(theme, persist) {
    const next = theme === 'light' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    if (toggle) {
      const isLight = next === 'light';
      toggle.setAttribute('aria-pressed', String(isLight));
      toggle.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
      const label = toggle.querySelector('.theme-toggle-label');
      if (label) label.textContent = isLight ? 'Light' : 'Dark';
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'light' ? '#f6f4f0' : '#111110');
    if (persist) safeSet(THEME_KEY, next);
  }

  // Sync UI with the theme that was applied early (or fallback)
  applyTheme(root.getAttribute('data-theme') || getPreferredTheme(), false);

  if (toggle) {
    toggle.addEventListener('click', () => {
      const current = root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      applyTheme(current === 'light' ? 'dark' : 'light', true);
    });
  }

  /* ---------- Header scroll ---------- */
  function syncHeader() {
    if (!header) return;
    header.classList.toggle('scrolled', window.scrollY > 10);
  }
  syncHeader();
  window.addEventListener('scroll', syncHeader, { passive: true });

  /* ---------- Active nav state (scroll spy) ---------- */
  const spyLinks = Array.from(document.querySelectorAll('#nav-links a.nav-link[href^="#"]'));
  const spyItems = spyLinks
    .map((link) => {
      const id = link.getAttribute('href').slice(1);
      const section = id ? document.getElementById(id) : null;
      return section ? { link, section } : null;
    })
    .filter(Boolean);

  function setActiveNavLink(activeLink) {
    spyLinks.forEach((link) => {
      const active = link === activeLink;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function syncActiveNav() {
    if (!spyItems.length) return;
    const headerH = header ? header.getBoundingClientRect().height : 0;
    const probe = window.scrollY + headerH + Math.min(160, window.innerHeight * 0.25);
    let current = spyItems[0];
    for (const item of spyItems) {
      const top = item.section.getBoundingClientRect().top + window.scrollY;
      if (top <= probe) current = item;
    }
    const doc = document.documentElement;
    if (window.innerHeight + window.scrollY >= doc.scrollHeight - 8) {
      current = spyItems[spyItems.length - 1];
    }
    if (!current.link.classList.contains('is-active')) setActiveNavLink(current.link);
  }

  if (spyItems.length) {
    syncActiveNav();
    window.addEventListener('scroll', syncActiveNav, { passive: true });
    window.addEventListener('resize', syncActiveNav);
    spyLinks.forEach((link) => {
      link.addEventListener('click', () => setActiveNavLink(link));
    });
  }

  /* ---------- Mobile nav ---------- */
  function setMenu(open) {
    if (!menuBtn || !navLinks) return;
    menuBtn.classList.toggle('active', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    navLinks.classList.toggle('open', open);
    document.body.classList.toggle('nav-open', open);
  }

  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => {
      const isOpen = menuBtn.getAttribute('aria-expanded') === 'true';
      setMenu(!isOpen);
    });

    navLinks.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', () => setMenu(false));
    });
    // Close menu when theme is toggled on mobile (keeps layout tidy)
    if (toggle) toggle.addEventListener('click', () => { if (window.innerWidth <= 860) setMenu(false); });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menuBtn.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 860) setMenu(false);
    });

    document.addEventListener('click', (e) => {
      if (window.innerWidth > 860) return;
      const isOpen = menuBtn.getAttribute('aria-expanded') === 'true';
      if (isOpen && header && !header.contains(e.target)) setMenu(false);
    });
  }

  /* ---------- Lightbox ---------- */
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const lightboxClose = document.getElementById('lightbox-close');
  const lightboxBackdrop = document.getElementById('lightbox-backdrop');
  let lastFocus = null;

  function openLightbox(src, caption, alt) {
    if (!lightbox || !lightboxImg) return;
    lastFocus = document.activeElement;
    lightboxImg.src = src;
    lightboxImg.alt = alt || caption || 'Product screenshot';
    if (lightboxCaption) lightboxCaption.textContent = caption || '';
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (lightboxClose) lightboxClose.focus();
  }

  // Keep the dialog's intrinsic size in sync with the loaded screenshot so the
  // frame never reserves the wrong aspect ratio (and never triggers a jump).
  if (lightboxImg) {
    lightboxImg.addEventListener('load', () => {
      if (lightboxImg.naturalWidth && lightboxImg.naturalHeight) {
        lightboxImg.width = lightboxImg.naturalWidth;
        lightboxImg.height = lightboxImg.naturalHeight;
      }
    });
  }

  // Minimal focus trap: the dialog is aria-modal, so Tab must not escape it.
  function trapLightboxFocus(e) {
    if (e.key !== 'Tab' || !lightbox || !lightbox.classList.contains('open')) return;
    const focusables = lightbox.querySelectorAll(
      'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
  document.addEventListener('keydown', trapLightboxFocus);

  function closeLightbox() {
    if (!lightbox || !lightboxImg) return;
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    lightboxImg.alt = '';
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  document.querySelectorAll('[data-lightbox]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const src = btn.getAttribute('data-lightbox');
      const caption = btn.getAttribute('data-caption') || '';
      const img = btn.querySelector('img');
      const alt = img ? img.getAttribute('alt') : caption;
      if (src) openLightbox(src, caption, alt);
    });
  });

  if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
  if (lightboxBackdrop) lightboxBackdrop.addEventListener('click', closeLightbox);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lightbox && lightbox.classList.contains('open')) closeLightbox();
  });

  /* ---------- Reveal on scroll ---------- */
  const revealItems = Array.from(document.querySelectorAll('.reveal'));
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealItems.forEach((el) => el.classList.add('is-visible'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealItems.forEach((el) => io.observe(el));
  }

  /* ---------- Footer year ---------- */
  const year = document.getElementById('footer-year');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Smooth in-page anchor fallback offset (for browsers without CSS support) ---------- */
  // Native anchor + scroll-margin could be added; we keep native behavior simple.
})();


