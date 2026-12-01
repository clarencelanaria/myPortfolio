/* ==========================================================
   main.js
   1. Contact configuration (edit CONFIG below)
   2. Mobile navigation
   3. Header style on scroll
   4. Active navigation link
   5. Scroll reveal
   6. Footer year
   7. Contact links + email copy

   Smooth scrolling is done in CSS (scroll-behavior and
   scroll-padding-top in style.css), so in-page links, the
   back-to-top button, and the terminal all share it.
   ========================================================== */
(() => {
  'use strict';

  /* ---------- 1. Contact configuration ----------
     Leave a value empty ('') and its contact item stays hidden.
     linkedinUrl : full URL, e.g. 'https://www.linkedin.com/in/your-name'
     email       : your email address
     resumeUrl   : path to a real PDF, e.g. 'assets/resume.pdf' (only after you add the file) */
  const CONFIG = {
    linkedinUrl: '',
    email: '',
    resumeUrl: ''
  };

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  // Tells the CSS that JavaScript is running, so scroll-reveal hiding is safe to use.
  document.documentElement.classList.add('js');

  /* ---------- 2. Mobile navigation ---------- */
  const nav = document.getElementById('primary-nav');
  const toggle = document.getElementById('nav-toggle');
  const desktopQuery = window.matchMedia('(min-width: 820px)');

  function setNav(open) {
    if (!nav || !toggle) return;
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }

  if (nav && toggle) {
    toggle.addEventListener('click', () => setNav(toggle.getAttribute('aria-expanded') !== 'true'));

    // Choosing a link closes the drawer (the browser still performs the scroll).
    nav.addEventListener('click', (event) => {
      if (event.target.closest('a')) setNav(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setNav(false);
        toggle.focus();
      }
    });

    // If the window grows to desktop width while the drawer is open, reset it.
    desktopQuery.addEventListener('change', (event) => {
      if (event.matches) setNav(false);
    });
  }

  /* ---------- 3. Header style on scroll ---------- */
  const header = document.getElementById('site-header');
  if (header) {
    let ticking = false;
    const update = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 8);
      ticking = false;
    };
    // requestAnimationFrame limits the work to once per frame while scrolling.
    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  }

  /* ---------- 4. Active navigation link ---------- */
  const navLinks = $$('[data-nav]');
  const linkById = new Map(navLinks.map((a) => [a.getAttribute('href').slice(1), a]));

  if ('IntersectionObserver' in window && linkById.size) {
    // A thin band across the middle of the viewport decides which section is "current".
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((a) => {
          const active = a === linkById.get(entry.target.id);
          a.classList.toggle('is-active', active);
          if (active) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });

    linkById.forEach((_, id) => {
      const section = document.getElementById(id);
      if (section) sectionObserver.observe(section);
    });
  }

  /* ---------- 5. Scroll reveal ---------- */
  const revealEls = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target); // reveal once, then stop watching
      });
    }, { threshold: 0.12 });
    revealEls.forEach((el) => revealObserver.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible')); // old browsers: just show everything
  }

  /* ---------- 6. Footer year ---------- */
  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- 7. Contact links + email copy ---------- */
  const isHttpsUrl = (value) => /^https:\/\/\S+$/i.test(value);
  const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const linkedinItem = document.getElementById('contact-linkedin');
  if (linkedinItem && isHttpsUrl(CONFIG.linkedinUrl)) {
    const link = $('a', linkedinItem);
    if (link) link.href = CONFIG.linkedinUrl;
    linkedinItem.hidden = false;
  }

  const resumeItem = document.getElementById('contact-resume');
  if (resumeItem && CONFIG.resumeUrl) {
    const link = $('a', resumeItem);
    if (link) link.href = CONFIG.resumeUrl;
    resumeItem.hidden = false;
  }

  const emailItem = document.getElementById('contact-email');
  const copyBtn = document.getElementById('copy-email');
  const status = document.getElementById('copy-status');

  if (emailItem && copyBtn && status && isEmail(CONFIG.email)) {
    emailItem.hidden = false;
    let statusTimer = null;

    const showStatus = (message, isError) => {
      clearTimeout(statusTimer);
      status.textContent = message;
      status.classList.toggle('is-error', Boolean(isError));
      if (!isError) statusTimer = setTimeout(() => { status.textContent = ''; }, 4000);
    };

    // If the Clipboard API is unavailable or blocked, show the address as selectable text.
    const showFallback = () => {
      showStatus(`Could not copy automatically. Email: ${CONFIG.email}`, true);
      const range = document.createRange();
      range.selectNodeContents(status);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    };

    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(CONFIG.email);
        showStatus('Email address copied to clipboard.', false);
      } catch (error) {
        showFallback();
      }
    });
  }
})();