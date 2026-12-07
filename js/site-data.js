/* ==========================================================
   site-data.js
   Loads portfolio content from Supabase and puts it on the page.

   - Visitors get ONLY published content (the database rules enforce this).
   - If you are signed in as admin in this browser, draft projects also
     appear (marked "Draft"), so you can preview before publishing.
   - If Supabase is unreachable or slow, nothing here changes: the static
     text already in index.html (and the fallback projects in projects.js)
     stays on screen.

   projects.js waits for window.PortfolioData.ready to get the project list.
   ========================================================== */
(() => {
  'use strict';

  // The footer "Admin" button opens the sign-in page (visitors who click it only see a Google sign-in screen).
  // Set to false to show it only while you are signed in as admin (you would then open /admin/ by typing the address).
  const SHOW_ADMIN_LINK_TO_EVERYONE = true;
  const TIMEOUT_MS = 6000;

  const cfg = window.PORTFOLIO_CONFIG;
  const $ = (id) => document.getElementById(id);
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text; // textContent: never raw HTML
    return node;
  }

  // category -> [label, icon id from the SVG sprite in index.html]
  const SKILL_GROUPS = {
    frontend: ['Frontend', 'i-code'], backend: ['Backend', 'i-server'], mobile: ['Mobile', 'i-phone'],
    database_cloud: ['Database & Cloud', 'i-cloud'], iot_embedded: ['IoT & Embedded', 'i-chip'], tools: ['Development Tools', 'i-tool']
  };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtDate = (s) => { // "2025-03-01" -> "Mar 2025" (no time zone surprises)
    if (!s) return '';
    const [y, m] = s.split('-');
    return m ? `${MONTHS[Number(m) - 1]} ${y}` : y;
  };

  if (!SHOW_ADMIN_LINK_TO_EVERYONE) {
    const link = document.getElementById('admin-link');
    if (link) link.hidden = true; // hide right away, even if the database never answers
  }

  /* ---------- Fetch everything ---------- */
  async function fetchAll(client) {
    const list = (table) => client.from(table).select('*').order('sort_order').order('created_at');
    const [profile, settings, projects, images, skills, achievements, education, certificates, social, session] = await Promise.all([
      client.from('profile').select('*').eq('id', 1).maybeSingle(),
      client.from('site_settings').select('*').eq('id', 1).maybeSingle(),
      list('projects'),
      list('project_images'),
      list('skills'), list('achievements'), list('education'), list('certificates'), list('social_links'),
      client.auth.getSession() // reads the saved login from this browser; no network call
    ]);

    // Is this browser signed in as the admin? (only asked when a session exists)
    let isAdmin = false;
    if (session.data && session.data.session) {
      const r = await client.rpc('is_admin');
      isAdmin = r.data === true;
    }

    const pubUrl = (bucket, path) => (path ? client.storage.from(bucket).getPublicUrl(path).data.publicUrl : '');
    const rowsOf = (res) => (res.error ? [] : res.data || []);
    const published = (res) => rowsOf(res).filter((r) => r.published);

    // Screenshots grouped by project
    const shots = new Map();
    rowsOf(images).forEach((img) => {
      if (!shots.has(img.project_id)) shots.set(img.project_id, []);
      shots.get(img.project_id).push({ url: pubUrl('project-images', img.image_path), alt: img.alt_text || 'Project screenshot' });
    });

    // Project rows -> the shape projects.js expects
    const projectList = projects.error ? null : rowsOf(projects)
      .filter((p) => p.published || isAdmin) // admin also sees drafts
      .map((p, i) => ({
        id: p.slug, number: String(i + 1).padStart(2, '0'), title: p.title, status: p.status_label,
        shortDescription: p.short_description, categories: p.categories, technologies: p.technologies,
        overview: p.overview, problem: p.problem, solution: p.solution,
        architecture: Array.isArray(p.architecture) ? p.architecture : [],
        highlights: p.highlights, demoUrl: p.demo_url, repositoryUrl: p.repo_url,
        image: pubUrl('project-images', p.thumbnail_path) || null,
        screenshots: shots.get(p.id) || [], draft: !p.published
      }));

    return {
      isAdmin, pubUrl,
      profile: profile.error ? null : profile.data,
      settings: settings.error ? null : settings.data,
      projects: projectList,
      skills: published(skills), achievements: published(achievements), education: published(education),
      certificates: published(certificates), social: published(social)
    };
  }

  /* ---------- Render helpers (each wrapped so one failure cannot break the rest) ---------- */
  const safe = (fn, data) => { try { fn(data); } catch (err) { console.warn('site-data render problem:', err); } };

  function renderProfile({ profile, settings, pubUrl }) {
    if (profile) {
      if (profile.full_name) $('hero-eyebrow').textContent = `Hello, I'm ${profile.full_name}`;
      if (profile.availability) $('hero-status').textContent = profile.availability;
      if (profile.bio) {
        const box = document.querySelector('.about-text');
        const paras = profile.bio.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
        if (box && paras.length) box.replaceChildren(...paras.map((t) => el('p', '', t)));
      }
      if (profile.avatar_path) {
        const img = $('hero-avatar');
        img.src = pubUrl('avatars', profile.avatar_path);
        img.alt = `Portrait of ${profile.full_name || 'the portfolio owner'}`;
        img.hidden = false;
      }
    }
    if (settings) {
      if (settings.hero_headline) $('hero-title').textContent = settings.hero_headline;
      if (settings.hero_intro) document.querySelector('.hero-lead').textContent = settings.hero_intro;
    }
  }

  function renderSkills({ skills }) {
    const grid = document.querySelector('.skills-grid');
    if (!grid || !skills.length) return; // keep the built-in list
    const groups = Object.keys(SKILL_GROUPS).map((key) => {
      const items = skills.filter((s) => s.category === key);
      if (!items.length) return null;
      const card = el('article', 'skill-group');
      const h3 = el('h3');
      h3.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#${SKILL_GROUPS[key][1]}"/></svg>`; // icon id comes from the fixed map above
      h3.appendChild(document.createTextNode(SKILL_GROUPS[key][0]));
      const ul = el('ul', 'badges');
      items.forEach((s) => ul.appendChild(el('li', '', s.level ? `${s.name} · ${s.level}` : s.name)));
      card.append(h3, ul);
      return card;
    }).filter(Boolean);
    grid.replaceChildren(...groups);
  }

  // Fill a section's list and reveal the section, but only if there is something to show.
  function fillSection(sectionId, listId, items, build, allowed) {
    const section = $(sectionId), listEl = $(listId);
    if (!section || !listEl || !allowed || !items.length) return;
    listEl.replaceChildren(...items.map(build));
    section.hidden = false;
  }

  function renderSections({ achievements, education, certificates, settings, pubUrl }) {
    const flag = (name) => !settings || settings[name] !== false;

    fillSection('achievements', 'achievements-list', achievements, (a) => {
      const li = el('li', 'info-card');
      li.appendChild(el('h3', '', a.title));
      if (a.achieved_on) li.appendChild(el('p', 'info-meta', fmtDate(a.achieved_on)));
      if (a.description) li.appendChild(el('p', '', a.description));
      return li;
    }, flag('show_achievements'));

    fillSection('education', 'education-list', education, (e) => {
      const li = el('li', 'info-card');
      li.appendChild(el('h3', '', e.school));
      if (e.program) li.appendChild(el('p', 'info-meta', e.program));
      const years = [e.start_year, e.end_year].filter(Boolean).join(' – ');
      if (years) li.appendChild(el('p', 'info-meta', years));
      if (e.description) li.appendChild(el('p', '', e.description));
      return li;
    }, flag('show_education'));

    fillSection('certificates', 'certificates-list', certificates, (c) => {
      const li = el('li', 'info-card');
      const url = pubUrl('certificates', c.file_path);
      if (url && /\.(jpe?g|png|webp)$/i.test(c.file_path)) {
        const img = el('img', 'cert-img'); img.src = url; img.alt = `Certificate: ${c.title}`;
        img.loading = 'lazy'; img.width = 640; img.height = 400;
        li.appendChild(img);
      }
      li.appendChild(el('h3', '', c.title));
      const meta = [c.issuer, fmtDate(c.issued_on)].filter(Boolean).join(' · ');
      if (meta) li.appendChild(el('p', 'info-meta', meta));
      const links = el('p', 'info-links');
      const addLink = (href, text) => {
        const a = el('a', '', text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
        links.appendChild(a);
      };
      if (url && /\.pdf$/i.test(c.file_path)) addLink(url, 'View certificate (PDF)');
      if (c.verify_url) addLink(c.verify_url, 'Verify');
      if (links.childNodes.length) li.appendChild(links);
      return li;
    }, flag('show_certificates'));
  }

  function renderResume({ settings, pubUrl }) {
    const section = $('resume'), link = $('resume-link');
    if (!section || !link || !settings || !settings.resume_path || settings.show_resume === false) return;
    link.href = pubUrl('resume', settings.resume_path);
    section.hidden = false;
  }

  // Social links: update the fixed GitHub/LinkedIn buttons and rebuild the contact list.
  function renderSocial({ social }) {
    if (!social.length) return;
    ['github', 'linkedin'].forEach((platform) => {
      const link = social.find((s) => s.platform === platform);
      document.querySelectorAll(`[data-social="${platform}"]`).forEach((a) => {
        if (link) { a.href = link.url; a.hidden = false; } else if (platform === 'linkedin') a.hidden = true;
      });
    });

    const list = $('contact-list'), status = $('copy-status');
    if (!list) return;
    const items = social.map((s) => {
      const li = el('li');
      const inner = [el('span', '', s.label), el('small', '', s.platform === 'email' ? 'Copy email address' : s.url.replace(/^https:\/\//, ''))];
      const icon = { github: 'i-github', linkedin: 'i-linkedin', email: 'i-mail' }[s.platform] || 'i-external';
      const svg = () => { const n = document.createElement('span'); n.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#${icon}"/></svg>`; return n.firstChild; };

      if (s.platform === 'email') {
        const address = s.url.replace(/^mailto:/i, '');
        const btn = el('button', 'contact-item'); btn.type = 'button';
        btn.append(svg(), ...inner);
        btn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(address);
            status.textContent = 'Email address copied to clipboard.'; status.classList.remove('is-error');
          } catch (err) {
            // Clipboard blocked: show the address as selectable text.
            status.textContent = `Could not copy automatically. Email: ${address}`; status.classList.add('is-error');
            const range = document.createRange(); range.selectNodeContents(status);
            const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
          }
        });
        li.appendChild(btn);
      } else {
        const a = el('a', 'contact-item'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.append(svg(), ...inner, el('span', 'visually-hidden', '(opens in a new tab)'));
        li.appendChild(a);
      }
      return li;
    });
    list.replaceChildren(...items);
  }

  // Admin-only extras: preview banner and the footer Admin button.
  function renderAdminUi({ isAdmin }) {
    const adminLink = $('admin-link');
    if (adminLink) adminLink.hidden = !(isAdmin || SHOW_ADMIN_LINK_TO_EVERYONE);
    if (!isAdmin) return;
    const bar = el('div', 'preview-bar');
    bar.setAttribute('role', 'status');
    bar.append(document.createTextNode('Signed in as admin. Draft projects are visible only to you. '));
    const a = el('a', '', 'Open admin'); a.href = 'admin/';
    bar.appendChild(a);
    document.body.prepend(bar);
  }

  /* ---------- Start ---------- */
  async function load() {
    if (!cfg || !window.supabase) return null;
    try {
      const client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
      // Give up after a few seconds so a slow or paused database never blocks the page.
      const data = await Promise.race([
        fetchAll(client),
        new Promise((resolve) => setTimeout(() => resolve(null), TIMEOUT_MS))
      ]);
      if (!data) return null;
      [renderProfile, renderSkills, renderSections, renderResume, renderSocial, renderAdminUi].forEach((fn) => safe(fn, data));
      return data;
    } catch (err) {
      console.warn('Could not load portfolio data; showing built-in content.', err);
      return null;
    }
  }

  window.PortfolioData = { ready: load() };
})();