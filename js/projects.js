/* ==========================================================
   projects.js
   1. Project data (edit this array to change the portfolio)
   2. Rendering helpers (cards + fallback illustrations)
   3. Filtering
   4. Case-study modal (open, close, Escape, outside click, focus)
   ========================================================== */
(async () => {
  'use strict';

  const GITHUB_URL = 'https://github.com/clarencelanaria';

  const CATEGORY_LABELS = {
    iot: 'IoT & Hardware',
    web: 'Full-Stack Web',
    mobile: 'Mobile Apps'
  };

  /* ---------- 1. Fallback project data (live data comes from Supabase) ----------
     To use a real screenshot, set `image` to a path such as
     'assets/images/laundrymatic.png'. While `image` is null, a CSS/SVG
     illustration built from `visualNodes` is shown instead.
     Leave repositoryUrl / demoUrl as null until you have a real link. */
  // Built-in copy: shown only if the database cannot be reached.
  const FALLBACK_PROJECTS = [
    {
      id: 'laundrymatic',
      number: '01',
      title: 'LaundryMatic',
      status: 'Featured Capstone Project',
      shortDescription: 'An IoT-integrated laundry management system combining automated weight measurement, cloud-based order management, and a customer-facing mobile application.',
      categories: ['iot', 'web', 'mobile'],
      technologies: ['Arduino UNO', 'HX711', 'C++', 'Node.js', 'JavaScript', 'Firebase Realtime Database', 'Firebase Cloud Functions', 'Firebase Hosting', 'React Native', 'Expo'],
      overview: 'LaundryMatic is an IoT-integrated laundry management system. It combines a physical weighing setup, a cloud database, a web admin dashboard, and a customer-facing mobile application.',
      problem: 'Traditional laundry operations can experience inaccurate weight measurements, disorganized manual records, and delayed customer updates.',
      solution: 'LaundryMatic connects a physical weighing system to a centralized cloud-based management platform. It provides administrators with tools for processing laundry orders and customers with a mobile interface for accessing relevant order information.',
      architecture: [
        { name: 'Load Cell + HX711', detail: 'Measures the laundry weight.' },
        { name: 'Arduino UNO', detail: 'Reads the sensor measurements and processes the weight data.' },
        { name: 'Node.js Serial Bridge', detail: 'Receives serial data through USB and forwards the readings to Firebase.' },
        { name: 'Firebase Realtime Database', detail: 'Stores and synchronizes live weight information.' },
        { name: 'Web Admin Dashboard', detail: 'Displays live weight and supports laundry management, QR scanning, and thermal receipt printing.' },
        { name: 'React Native Customer App', detail: 'Provides customer-facing order information and mobile functionality.' }
      ],
      dataFlow: 'Load Cell → HX711 → Arduino UNO → USB Serial → Node.js Bridge → Firebase Realtime Database → Web Dashboard / Mobile App',
      architectureNote: 'The Arduino UNO is not connected to Firebase over Wi-Fi or Bluetooth. A Node.js serial bridge running on a Windows computer reads the USB serial data and sends it to Firebase using the Firebase Admin SDK.',
      interactiveArchitecture: true,
      highlights: [
        'Hardware-to-cloud data communication',
        'Automated weight-based order processing',
        'QR-based customer and order workflows',
        'Digital order management',
        '58mm thermal receipt printing',
        'Real-time data synchronization',
        'Mobile customer application',
        'Push notification integration'
      ],
      demoUrl: 'https://laundrymatic-51608.web.app/',
      repositoryUrl: null,
      image: null,
      visualNodes: ['HX711', 'Arduino', 'Node.js', 'Firebase', 'Apps']
    },
    {
      id: 'campusmart',
      number: '02',
      title: 'CampusMart',
      status: '',
      shortDescription: 'A full-stack mobile marketplace application built with Flutter and Firebase, designed to support campus-based buying and selling.',
      categories: ['mobile'],
      technologies: ['Flutter', 'Dart', 'Firebase'],
      overview: 'CampusMart is a mobile marketplace application built with Flutter and Firebase to support campus-based buying and selling.',
      problem: 'Campus communities can benefit from a more accessible digital platform for discovering and exchanging products.',
      solution: 'CampusMart is a mobile marketplace built with Flutter and Firebase, bringing marketplace functionality into a mobile application.',
      architecture: [
        { name: 'Flutter / Dart mobile app', detail: 'The mobile interface for the marketplace.' },
        { name: 'Firebase', detail: 'Cloud integration that supports the application.' }
      ],
      dataFlow: '',
      architectureNote: '',
      interactiveArchitecture: false,
      highlights: ['Flutter and Dart mobile development', 'Firebase cloud integration', 'Mobile interface development'],
      demoUrl: null,
      repositoryUrl: null,
      image: null,
      visualNodes: ['Flutter', 'Dart', 'Firebase']
    },
    {
      id: 'campus-connect',
      number: '03',
      title: 'Campus Connect',
      status: '',
      shortDescription: 'A mobile authentication and campus connectivity application built with Flutter and Firebase.',
      categories: ['mobile'],
      technologies: ['Flutter', 'Dart', 'Firebase Authentication'],
      overview: 'Campus Connect is a mobile application built with Flutter and Firebase, with authentication and campus connectivity features.',
      problem: 'Campus-oriented applications need a convenient way for users to authenticate and access application functionality.',
      solution: 'Campus Connect uses Flutter and Firebase to provide a mobile application with authentication and campus connectivity features.',
      architecture: [
        { name: 'Flutter / Dart mobile app', detail: 'The mobile interface and user flows.' },
        { name: 'Firebase Authentication', detail: 'Handles user authentication for the application.' }
      ],
      dataFlow: '',
      architectureNote: '',
      interactiveArchitecture: false,
      highlights: ['Authentication workflows with Firebase Authentication', 'Cloud integration', 'Mobile UI development in Flutter'],
      demoUrl: null,
      repositoryUrl: null,
      image: null,
      visualNodes: ['Flutter', 'Auth', 'Firebase']
    },
    {
      id: 'rfid-gate',
      number: '04',
      title: 'RFID Vehicle Gate Access System',
      status: '',
      shortDescription: 'An automated vehicle access control architecture integrating RFID identification, embedded hardware, backend communication, and database management.',
      categories: ['iot', 'web'],
      technologies: ['RFID', 'Arduino', 'ESP32', 'Node.js', 'PHP', 'MySQL'],
      overview: 'This project uses RFID-based identification to support an automated gate access workflow, connecting embedded hardware with backend services and a database.',
      problem: 'Manual vehicle access verification can be improved through automated identification and centralized access records.',
      solution: 'The project uses RFID-based identification to support an automated gate access workflow, connecting embedded hardware with backend services and a database.',
      architecture: [
        { name: 'RFID Reader', detail: 'Identifies the vehicle tag.' },
        { name: 'Arduino / ESP32', detail: 'Embedded hardware that connects the reader to the backend.' },
        { name: 'Node.js / PHP backend components', detail: 'Backend communication for the access workflow.' },
        { name: 'MySQL database', detail: 'Database-driven access management and records.' }
      ],
      dataFlow: '',
      architectureNote: '',
      interactiveArchitecture: false,
      highlights: ['RFID identification', 'Embedded hardware integration', 'Backend communication', 'Database-driven access management'],
      demoUrl: null,
      repositoryUrl: null,
      image: null,
      visualNodes: ['RFID', 'MCU', 'Backend', 'MySQL']
    }
  ];

  /* ---------- DOM references (all optional: exit quietly if missing) ---------- */
  const grid = document.getElementById('project-grid');
  const filterBar = document.getElementById('project-filters');
  const filterStatus = document.getElementById('filter-status');
  const modal = document.getElementById('project-modal');
  const modalDialog = modal ? modal.querySelector('.modal-dialog') : null;
  const modalContent = document.getElementById('modal-content');
  if (!grid) return;

  /* ---------- 2. Rendering helpers ---------- */

  // Escape text before putting it into innerHTML templates.
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  const categoryText = (project) => project.categories.map((c) => CATEGORY_LABELS[c]).join(' · ');

  // Fallback illustration: a row of connected labelled boxes, drawn as inline SVG.
  function fallbackVisual(project) {
    // Built-in projects list their own labels; database projects use their first technologies.
    const nodes = (project.visualNodes || project.technologies.slice(0, 4))
      .map((t) => (t.length > 12 ? t.slice(0, 11) + '…' : t));
    if (!nodes.length) nodes.push(project.title.slice(0, 12));
    const n = nodes.length;
    const gap = 14;
    const boxW = Math.min(78, (300 - (n - 1) * gap) / n);
    const startX = (320 - (n * boxW + (n - 1) * gap)) / 2;
    const parts = nodes.map((label, i) => {
      const x = startX + i * (boxW + gap);
      const link = i < n - 1
        ? `<line x1="${x + boxW}" y1="95" x2="${x + boxW + gap}" y2="95" stroke="var(--accent-primary)" stroke-width="1.5"/>`
        : '';
      return `${link}<rect x="${x}" y="78" width="${boxW}" height="34" rx="6" fill="var(--bg-card)" stroke="var(--border-color)"/>`
        + `<text x="${x + boxW / 2}" y="99" text-anchor="middle" font-family="var(--font-mono)" font-size="10" fill="var(--text-primary)">${esc(label)}</text>`;
    });
    return `<svg viewBox="0 0 320 180" aria-hidden="true" focusable="false">${parts.join('')}</svg>`;
  }

  function visualMarkup(project) {
    if (project.image) {
      return `<img src="${esc(project.image)}" alt="${esc(project.title)} project screenshot" width="640" height="360" loading="lazy" decoding="async">`;
    }
    return fallbackVisual(project);
  }

  function cardMarkup(project) {
    const maxTags = 4;
    const shown = project.technologies.slice(0, maxTags);
    const extra = project.technologies.length - shown.length;
    const tags = shown.map((t) => `<li>${esc(t)}</li>`).join('') + (extra > 0 ? `<li>+${extra} more</li>` : '');

    return `
      <article class="project-card" data-id="${esc(project.id)}" data-categories="${esc(project.categories.join(' '))}" data-tech="${esc(project.technologies.join('|').toLowerCase())}">
        <div class="project-visual">${visualMarkup(project)}</div>
        <div class="project-body">
          <div class="project-meta">
            <span class="project-num">Project ${esc(project.number)}</span>
            <span>${esc(categoryText(project))}</span>
          </div>
          <h3 class="project-title">${esc(project.title)}</h3>
          ${project.draft ? '<p class="project-status is-draft">Draft · only visible to you</p>' : ''}
          ${project.status ? `<p class="project-status">${esc(project.status)}</p>` : ''}
          <p class="project-desc">${esc(project.shortDescription)}</p>
          <ul class="project-tags" aria-label="Technologies">${tags}</ul>
          <button type="button" class="project-open" data-project-id="${esc(project.id)}" aria-haspopup="dialog">
            View Case Study<span class="visually-hidden">: ${esc(project.title)}</span>
            <svg class="icon" aria-hidden="true"><use href="#i-arrow"/></svg>
          </button>
        </div>
      </article>`;
  }

  /* ---------- Hero diagram: click a layer to filter projects ----------
     A project matches a layer if it has one of the layer's categories OR uses a
     technology whose name contains one of its keywords. Edit these lists to tune the matching. */
  const LAYERS = {
    frontend: { label: 'Frontend', categories: [], keywords: ['html', 'css', 'javascript'] },
    backend:  { label: 'Backend',  categories: [], keywords: ['node.js', 'php', 'cloud functions'] },
    cloud:    { label: 'Cloud',    categories: [], keywords: ['firebase', 'supabase', 'cloud'] },
    mobile:   { label: 'Mobile',   categories: ['mobile'], keywords: ['flutter', 'react native', 'expo', 'dart'] },
    hardware: { label: 'Hardware', categories: ['iot'], keywords: ['arduino', 'esp32', 'rfid', 'hx711', 'load cell'] }
  };
  const layerMatch = (card, layer) => {
    const cats = card.dataset.categories.split(' ');
    const techs = (card.dataset.tech || '').split('|');
    return layer.categories.some((c) => cats.includes(c)) || layer.keywords.some((k) => techs.some((t) => t.includes(k)));
  };

  let applyLayer = null;    // set once the cards exist
  let pendingLayer = null;  // a click that arrived before the cards were drawn
  function chooseLayer(key) {
    if (applyLayer) applyLayer(key); else pendingLayer = key;
    const section = document.getElementById('projects');
    if (section) section.scrollIntoView(); // smooth or instant follows the CSS setting
  }
  const heroSvg = document.querySelector('.system-svg');
  if (heroSvg) {
    heroSvg.addEventListener('click', (event) => {
      const node = event.target.closest('[data-layer]');
      if (node) chooseLayer(node.dataset.layer);
    });
    heroSvg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const node = event.target.closest('[data-layer]');
      if (node) { event.preventDefault(); chooseLayer(node.dataset.layer); }
    });
  }

  // Use projects from the database when available; otherwise the built-in copy above.
  let projects = FALLBACK_PROJECTS;
  const loaded = await (window.PortfolioData ? window.PortfolioData.ready : null);
  if (loaded && loaded.projects) {
    projects = loaded.projects.map((p) => {
      // The interactive LaundryMatic diagram and its accuracy note stay in code, not in the database.
      const code = FALLBACK_PROJECTS.find((f) => f.id === p.id && f.interactiveArchitecture);
      return Object.assign({ dataFlow: '', architectureNote: '', interactiveArchitecture: false },
        p, code ? { dataFlow: code.dataFlow, architectureNote: code.architectureNote, interactiveArchitecture: true } : {});
    });
  }

  // Render all cards once. Filtering only toggles the `hidden` attribute.
  grid.innerHTML = projects.length
    ? projects.map(cardMarkup).join('')
    : '<p class="section-lead">No projects are published yet.</p>';

  /* ---------- 3. Filtering ---------- */
  const layerNote = document.getElementById('layer-note');
  const layerNoteText = document.getElementById('layer-note-text');
  const emptyMsg = document.getElementById('project-empty');

  // filter: 'all' | 'iot' | 'web' | 'mobile'.  layerKey (optional) overrides it with a hero layer.
  function applyFilter(filter, layerKey) {
    const layer = layerKey ? LAYERS[layerKey] : null;
    let visible = 0;
    grid.querySelectorAll('.project-card').forEach((card) => {
      const match = layer ? layerMatch(card, layer) : (filter === 'all' || card.dataset.categories.split(' ').includes(filter));
      card.hidden = !match;
      if (match) visible += 1;
    });

    if (filterBar) {
      filterBar.querySelectorAll('.filter-btn').forEach((btn) => {
        const active = !layer && btn.dataset.filter === filter; // no category button is active during a layer filter
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }
    if (layerNote) {
      layerNote.hidden = !layer;
      if (layer) layerNoteText.textContent = `Showing projects that use ${layer.label.toLowerCase()} technologies.`;
    }
    if (emptyMsg) {
      emptyMsg.hidden = !(layer && visible === 0);
      if (layer && visible === 0) emptyMsg.textContent = `No projects list ${layer.label.toLowerCase()} technologies yet.`;
    }
    // Announce the result to screen readers.
    if (filterStatus) {
      filterStatus.textContent = layer
        ? `Showing ${visible} ${visible === 1 ? 'project that uses' : 'projects that use'} ${layer.label.toLowerCase()} technologies.`
        : `Showing ${visible} ${visible === 1 ? 'project' : 'projects'}.`;
    }
  }

  const layerClear = document.getElementById('layer-clear');
  if (layerClear) layerClear.addEventListener('click', () => applyFilter('all'));

  if (filterBar) {
    filterBar.addEventListener('click', (event) => {
      const btn = event.target.closest('.filter-btn');
      if (btn) applyFilter(btn.dataset.filter);
    });
  }

  /* ---------- 4. Case-study modal ---------- */
  if (!modal || !modalDialog || !modalContent) return;

  let lastFocused = null;
  let closeTimer = null;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

  function modalMarkup(project) {
    const archList = project.architecture
      .map((step) => `<li><strong>${esc(step.name)}</strong> – ${esc(step.detail)}</li>`)
      .join('');
    const techList = project.technologies.map((t) => `<li>${esc(t)}</li>`).join('');
    const highlights = project.highlights.map((h) => `<li>${esc(h)}</li>`).join('');

    const links = [];
    if (project.demoUrl) {
      links.push(`<a class="btn btn-primary" href="${esc(project.demoUrl)}" target="_blank" rel="noopener noreferrer">View Live Demo<span class="visually-hidden"> (opens in a new tab)</span><svg class="icon" aria-hidden="true"><use href="#i-external"/></svg></a>`);
    }
    if (project.repositoryUrl) {
      links.push(`<a class="btn btn-secondary" href="${esc(project.repositoryUrl)}" target="_blank" rel="noopener noreferrer">View Source Code<span class="visually-hidden"> (opens in a new tab)</span></a>`);
    }
    links.push(`<a class="btn btn-ghost" href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer"><svg class="icon" aria-hidden="true"><use href="#i-github"/></svg>More on GitHub<span class="visually-hidden"> (opens in a new tab)</span></a>`);

    return `
      <h2 id="modal-title">${esc(project.title)}</h2>
      <p class="modal-sub">${esc(categoryText(project))}${project.status ? ' · ' + esc(project.status) : ''}</p>

      <section class="modal-section" aria-labelledby="m-overview"><h3 id="m-overview">Overview</h3><p>${esc(project.overview)}</p></section>
      <section class="modal-section" aria-labelledby="m-problem"><h3 id="m-problem">Problem</h3><p>${esc(project.problem)}</p></section>
      <section class="modal-section" aria-labelledby="m-solution"><h3 id="m-solution">Solution</h3><p>${esc(project.solution)}</p></section>

      <section class="modal-section" aria-labelledby="m-arch">
        <h3 id="m-arch">Technical architecture</h3>
        <ol class="arch-list">${archList}</ol>
        ${project.dataFlow ? `<p class="modal-sub flow">${esc(project.dataFlow)}</p>` : ''}
        ${project.architectureNote ? `<p>${esc(project.architectureNote)}</p>` : ''}
      </section>

      ${project.interactiveArchitecture ? `
      <section class="modal-section" aria-labelledby="m-arch-interactive">
        <h3 id="m-arch-interactive">From physical measurement to real-time mobile data.</h3>
        <div class="arch" data-architecture></div>
      </section>` : ''}

      <section class="modal-section" aria-labelledby="m-stack"><h3 id="m-stack">Technology stack</h3><ul class="badges">${techList}</ul></section>
      <section class="modal-section" aria-labelledby="m-highlights"><h3 id="m-highlights">Key engineering highlights</h3><ul class="highlight-list">${highlights}</ul></section>
      ${project.screenshots && project.screenshots.length ? `
      <section class="modal-section" aria-labelledby="m-shots"><h3 id="m-shots">Screenshots</h3>
        <div class="shots">${project.screenshots.map((s) => `<img src="${esc(s.url)}" alt="${esc(s.alt)}" loading="lazy" width="640" height="360">`).join('')}</div>
      </section>` : ''}
      <section class="modal-section" aria-labelledby="m-links"><h3 id="m-links">Links</h3><div class="modal-links">${links.join('')}</div></section>`;
  }

  function openModal(id, trigger) {
    const project = projects.find((p) => p.id === id);
    if (!project) return;

    clearTimeout(closeTimer);
    lastFocused = trigger || document.activeElement;
    modalContent.innerHTML = modalMarkup(project);

    // architecture.js (loaded earlier) exposes window.PortfolioArch. Skip safely if absent.
    const mountPoint = modalContent.querySelector('[data-architecture]');
    if (mountPoint && window.PortfolioArch && typeof window.PortfolioArch.mount === 'function') {
      window.PortfolioArch.mount(mountPoint);
    }

    modal.hidden = false;
    void modal.offsetWidth; // force a reflow so the fade/scale transition plays
    modal.classList.add('is-open');
    document.body.classList.add('modal-open');
    modalDialog.scrollTop = 0;
    modalDialog.focus();
  }

  function closeModal() {
    if (modal.hidden) return;
    modal.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    // Wait for the fade-out to finish, then hide and clear the content.
    closeTimer = setTimeout(() => {
      modal.hidden = true;
      modalContent.innerHTML = '';
    }, reduceMotion.matches ? 0 : 250);
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  }

  // Open: one listener on the grid handles every card button.
  grid.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-project-id]');
    if (btn) openModal(btn.dataset.projectId, btn);
  });

  // Close: overlay and close button both carry data-modal-close.
  // Clicks inside the dialog never match, so they cannot close the modal.
  modal.addEventListener('click', (event) => {
    if (event.target.closest('[data-modal-close]')) closeModal();
  });

  document.addEventListener('keydown', (event) => {
    if (modal.hidden) return;
    if (event.key === 'Escape') {
      closeModal();
      return;
    }
    // Keep Tab focus inside the open dialog.
    if (event.key === 'Tab') {
      const items = Array.from(modalDialog.querySelectorAll(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === modalDialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  applyLayer = (key) => applyFilter('all', key);
  if (pendingLayer) applyFilter('all', pendingLayer); else applyFilter('all');
})();