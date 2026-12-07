/* ==========================================================
   pages-lists.js
   1. A reusable "list manager" that builds a full admin page
      (list, add/edit form, publish toggle, reorder, delete)
      from a small settings object (CONFIGS below).
   2. The Resume page (upload / replace / remove one PDF).

   To add another simple list later, add one more entry to CONFIGS.
   ========================================================== */
(() => {
  'use strict';

  const app = window.AdminApp;
  if (!app) return;
  const { db } = app;

  const $ = (id) => document.getElementById(id);
  const say = (node, text, ok) => { node.textContent = text; node.classList.toggle('is-ok', Boolean(ok)); };
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text; // textContent: never raw HTML
    return node;
  }
  const MAX_BYTES = 5 * 1024 * 1024;
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /* ---------- Settings for each page ---------- */
  const SKILL_CATEGORIES = {
    frontend: 'Frontend', backend: 'Backend', mobile: 'Mobile',
    database_cloud: 'Database & Cloud', iot_embedded: 'IoT & Embedded', tools: 'Development Tools'
  };
  const PLATFORMS = { github: 'GitHub', linkedin: 'LinkedIn', email: 'Email', other: 'Other' };

  // field types: text, textarea, select, date, year, url
  const CONFIGS = {
    skills: {
      page: 'page-skills', table: 'skills', title: 'Skills', singular: 'skill',
      blurb: 'Technologies shown on the public site, grouped by category.',
      itemTitle: (r) => r.name, itemMeta: (r) => SKILL_CATEGORIES[r.category] || r.category,
      fields: [
        { key: 'category', label: 'Category', type: 'select', required: true, options: Object.entries(SKILL_CATEGORIES) },
        { key: 'name', label: 'Name', type: 'text', required: true, max: 60 },
        { key: 'level', label: 'Level (optional, e.g. Learning or Comfortable)', type: 'text', max: 40, nullable: true }
      ],
      duplicateMessage: 'That skill already exists in this category.'
    },
    achievements: {
      page: 'page-achievements', table: 'achievements', title: 'Achievements', singular: 'achievement',
      blurb: 'Accomplishments, milestones, and awards. Only add things that are true.',
      itemTitle: (r) => r.title, itemMeta: (r) => r.achieved_on || '',
      fields: [
        { key: 'title', label: 'Title', type: 'text', required: true, max: 120 },
        { key: 'description', label: 'Description', type: 'textarea', max: 1000 },
        { key: 'achieved_on', label: 'Date (optional)', type: 'date', nullable: true }
      ]
    },
    education: {
      page: 'page-education', table: 'education', title: 'Education', singular: 'education entry',
      blurb: 'Schools, programs, and relevant academic information.',
      itemTitle: (r) => r.school,
      itemMeta: (r) => [r.program, [r.start_year, r.end_year].filter(Boolean).join(' – ')].filter(Boolean).join(' · '),
      fields: [
        { key: 'school', label: 'School', type: 'text', required: true, max: 120 },
        { key: 'program', label: 'Program / degree', type: 'text', max: 120 },
        { key: 'description', label: 'Description', type: 'textarea', max: 1000 },
        { key: 'start_year', label: 'Start year (optional)', type: 'year', nullable: true },
        { key: 'end_year', label: 'End year (optional)', type: 'year', nullable: true }
      ],
      validate: (v) => (v.start_year && v.end_year && v.end_year < v.start_year ? 'The end year cannot be before the start year.' : '')
    },
    certificates: {
      page: 'page-certificates', table: 'certificates', title: 'Certificates', singular: 'certificate',
      blurb: 'Certificates with an optional image or PDF and verification link.',
      itemTitle: (r) => r.title, itemMeta: (r) => [r.issuer, r.issued_on].filter(Boolean).join(' · '),
      fields: [
        { key: 'title', label: 'Certificate title', type: 'text', required: true, max: 160 },
        { key: 'issuer', label: 'Issuing organization', type: 'text', max: 120 },
        { key: 'issued_on', label: 'Date obtained (optional)', type: 'date', nullable: true },
        { key: 'verify_url', label: 'Verification link (https://, optional)', type: 'url', nullable: true }
      ],
      file: { bucket: 'certificates', column: 'file_path', label: 'Certificate image or PDF (up to 5 MB)',
        types: { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' } }
    },
    social: {
      page: 'page-social', table: 'social_links', title: 'Social links', singular: 'link',
      blurb: 'Links shown in the hero and contact sections. For email, type the address (it is saved as a mailto: link).',
      itemTitle: (r) => r.label, itemMeta: (r) => r.url,
      fields: [
        { key: 'platform', label: 'Platform', type: 'select', required: true, options: Object.entries(PLATFORMS) },
        { key: 'label', label: 'Label', type: 'text', required: true, max: 40 },
        { key: 'url', label: 'URL (https://...) or email address', type: 'text', required: true, max: 300 }
      ],
      normalize: (v) => { if (v.platform === 'email' && EMAIL.test(v.url)) v.url = 'mailto:' + v.url; },
      validate: (v) => (/^(https:\/\/\S+|mailto:[^\s@]+@[^\s@]+\.[^\s@]+)$/i.test(v.url) ? '' : 'Enter a link that starts with https:// or a valid email address.')
    }
  };

  /* ---------- The reusable list manager ---------- */
  function createManager(cfg) {
    const root = $(cfg.page);
    if (!root) return () => {};

    let rows = [];
    let editing = null;               // saved row being edited, or null for a new one
    let pickedFile = null, removeFile = false;
    const inputs = {};

    /* Build the page once */
    const listView = el('div');
    listView.append(el('h1', '', cfg.title), el('p', 'muted', cfg.blurb));
    const toolbar = el('div', 'toolbar');
    const newBtn = el('button', 'btn btn-primary', 'Add ' + cfg.singular); newBtn.type = 'button';
    toolbar.appendChild(newBtn);
    const listMsg = el('p', 'form-msg'); listMsg.setAttribute('role', 'status');
    const list = el('ul', 'proj-list');
    listView.append(toolbar, listMsg, list);

    const form = el('form', 'form'); form.hidden = true; form.noValidate = true;
    const formTitle = el('h1');
    form.appendChild(formTitle);

    cfg.fields.forEach((f) => {
      const id = `${cfg.table}-${f.key}`;
      const wrap = el('div', 'field');
      const label = el('label', '', f.label); label.htmlFor = id;
      let input;
      if (f.type === 'textarea') { input = el('textarea'); input.rows = 4; }
      else if (f.type === 'select') {
        input = el('select');
        f.options.forEach(([value, text]) => { const o = el('option', '', text); o.value = value; input.appendChild(o); });
      } else {
        input = el('input');
        input.type = f.type === 'year' ? 'number' : f.type === 'date' ? 'date' : 'text';
        if (f.type === 'year') { input.min = '1950'; input.max = '2100'; input.step = '1'; }
        if (f.type === 'url') input.inputMode = 'url';
      }
      input.id = id;
      if (f.max) input.maxLength = f.max;
      inputs[f.key] = input;
      wrap.append(label, input);
      form.appendChild(wrap);
    });

    // Optional file field (certificates)
    let fileInput, fileCurrent, fileRemoveBtn;
    if (cfg.file) {
      const wrap = el('div', 'field');
      const label = el('label', '', cfg.file.label); label.htmlFor = cfg.table + '-file';
      fileInput = el('input'); fileInput.type = 'file'; fileInput.id = cfg.table + '-file';
      fileInput.accept = Object.keys(cfg.file.types).join(',');
      fileCurrent = el('p', 'hint');
      fileRemoveBtn = el('button', 'btn btn-ghost btn-sm', 'Remove file'); fileRemoveBtn.type = 'button';
      wrap.append(label, fileInput, fileCurrent, fileRemoveBtn);
      form.appendChild(wrap);

      fileInput.addEventListener('change', async () => {
        let file = fileInput.files[0];
        if (!file) return;
        fileInput.value = ''; // so choosing the same file again still works
        if (!cfg.file.types[file.type]) { say(formMsg, 'Unsupported file type.'); fileInput.value = ''; return; }
        if (file.size > 20 * 1024 * 1024) { say(formMsg, 'That file is too large to open (over 20 MB).'); fileInput.value = ''; return; }
        if (file.type !== 'application/pdf') { // images can be cropped; PDFs are used as they are
          const res = await window.AdminCrop.crop(file, { aspect: 16 / 10, width: 1280, title: 'Crop certificate image' });
          if (res.status === 'cancel') { fileInput.value = ''; return; }
          if (res.status === 'error') { say(formMsg, res.message); fileInput.value = ''; return; }
          file = res.file;
        }
        if (file.size > MAX_BYTES) { say(formMsg, 'That file is still larger than 5 MB.'); fileInput.value = ''; return; }
        pickedFile = file; removeFile = false;
        say(formMsg, `"${file.name}" will be uploaded when you click Save.`);
      });
      fileRemoveBtn.addEventListener('click', () => {
        pickedFile = null; removeFile = true; fileInput.value = '';
        say(formMsg, 'File will be removed when you click Save.');
      });
    }

    const pubWrap = el('div', 'checks');
    const pubLabel = el('label', 'check');
    const pubBox = el('input'); pubBox.type = 'checkbox';
    pubLabel.append(pubBox, document.createTextNode(' Published (visible to the public)'));
    pubWrap.appendChild(pubLabel);
    form.appendChild(pubWrap);

    const actions = el('div', 'actions');
    const saveBtn = el('button', 'btn btn-primary', 'Save'); saveBtn.type = 'submit';
    const backBtn = el('button', 'btn btn-secondary', 'Back to list'); backBtn.type = 'button';
    const delBtn = el('button', 'btn btn-ghost danger', 'Delete'); delBtn.type = 'button';
    actions.append(saveBtn, backBtn, delBtn);
    const formMsg = el('p', 'form-msg'); formMsg.setAttribute('role', 'status');
    form.append(actions, formMsg);
    root.replaceChildren(listView, form);

    /* ----- list ----- */
    async function load() {
      listView.hidden = false; form.hidden = true;
      say(listMsg, 'Loading…');
      const { data, error } = await db.from(cfg.table).select('*').order('sort_order').order('created_at');
      if (error) { say(listMsg, 'Could not load: ' + error.message); return; }
      rows = data; say(listMsg, ''); renderList();
    }

    function renderList() {
      list.replaceChildren();
      if (!rows.length) { list.appendChild(el('li', 'empty', `No ${cfg.title.toLowerCase()} yet. Click "Add ${cfg.singular}".`)); return; }
      rows.forEach((r, i) => {
        const li = el('li', 'row-item');
        const info = el('div');
        info.appendChild(el('h2', '', cfg.itemTitle(r)));
        const meta = cfg.itemMeta(r);
        if (meta) info.appendChild(el('p', 'meta', meta));
        const badges = el('div', 'badges-row');
        badges.appendChild(el('span', 'badge' + (r.published ? ' live' : ''), r.published ? 'Published' : 'Draft'));
        info.appendChild(badges);

        const acts = el('div', 'row-actions');
        const name = cfg.itemTitle(r);
        const mk = (text, aria, fn, disabled) => {
          const b = el('button', 'btn btn-secondary btn-sm', text); b.type = 'button';
          b.setAttribute('aria-label', `${aria} ${name}`); b.disabled = Boolean(disabled);
          b.addEventListener('click', fn); return b;
        };
        acts.append(
          mk('Edit', 'Edit', () => openForm(r)),
          mk(r.published ? 'Unpublish' : 'Publish', r.published ? 'Unpublish' : 'Publish', () => togglePublished(r)),
          mk('↑', 'Move up', () => move(i, -1), i === 0),
          mk('↓', 'Move down', () => move(i, 1), i === rows.length - 1)
        );
        li.append(info, acts);
        list.appendChild(li);
      });
    }

    async function togglePublished(r) {
      say(listMsg, 'Updating…');
      const { data, error } = await db.from(cfg.table).update({ published: !r.published }).eq('id', r.id).select().single();
      if (error) { say(listMsg, 'Could not update: ' + error.message); return; }
      rows[rows.indexOf(r)] = data;
      say(listMsg, data.published ? 'Published.' : 'Changed to draft.', true);
      renderList();
    }

    async function move(index, dir) {
      const target = index + dir;
      if (target < 0 || target >= rows.length) return;
      const next = rows.slice();
      [next[index], next[target]] = [next[target], next[index]];
      const changed = [];
      next.forEach((r, i) => { if (r.sort_order !== i + 1) changed.push([r, i + 1]); });
      say(listMsg, 'Saving order…');
      const results = await Promise.all(changed.map(([r, n]) => db.from(cfg.table).update({ sort_order: n }).eq('id', r.id)));
      const bad = results.find((x) => x.error);
      if (bad) { say(listMsg, 'Could not save order: ' + bad.error.message); return; }
      changed.forEach(([r, n]) => { r.sort_order = n; });
      rows = next; say(listMsg, 'Order saved.', true); renderList();
    }

    /* ----- form ----- */
    function showFileInfo(row) {
      if (!cfg.file) return;
      const path = row && row[cfg.file.column];
      fileCurrent.replaceChildren();
      if (path) {
        const a = el('a', '', 'View current file');
        a.href = db.storage.from(cfg.file.bucket).getPublicUrl(path).data.publicUrl;
        a.target = '_blank'; a.rel = 'noopener noreferrer';
        fileCurrent.appendChild(a);
      } else fileCurrent.textContent = 'No file uploaded.';
      fileRemoveBtn.hidden = !path;
    }

    function openForm(row) {
      editing = row; pickedFile = null; removeFile = false;
      if (fileInput) fileInput.value = '';
      listView.hidden = true; form.hidden = false;
      say(formMsg, '');
      formTitle.textContent = (row ? 'Edit ' : 'Add ') + cfg.singular;
      cfg.fields.forEach((f) => { inputs[f.key].value = row ? (row[f.key] ?? '') : (f.type === 'select' ? f.options[0][0] : ''); });
      pubBox.checked = row ? row.published : true;
      delBtn.hidden = !row;
      showFileInfo(row);
      window.scrollTo(0, 0);
    }

    const readField = (f) => {
      const v = inputs[f.key].value.trim();
      if (f.type === 'year') return v === '' ? null : Number(v);
      return f.nullable && v === '' ? null : v;
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const values = {};
      for (const f of cfg.fields) {
        values[f.key] = readField(f);
        if (f.required && !values[f.key]) { say(formMsg, `${f.label} is required.`); inputs[f.key].focus(); return; }
        if (f.type === 'year' && values[f.key] !== null && !(Number.isInteger(values[f.key]) && values[f.key] >= 1950 && values[f.key] <= 2100)) {
          say(formMsg, `${f.label}: enter a year between 1950 and 2100.`); inputs[f.key].focus(); return;
        }
        if (f.type === 'url' && values[f.key] && !/^https:\/\/\S+$/i.test(values[f.key])) {
          say(formMsg, `${f.label} must start with https://`); inputs[f.key].focus(); return;
        }
      }
      if (cfg.normalize) cfg.normalize(values);
      const problem = cfg.validate ? cfg.validate(values) : '';
      if (problem) { say(formMsg, problem); return; }
      values.published = pubBox.checked;

      saveBtn.disabled = true; say(formMsg, 'Saving…');
      const problems = [];

      // 1) the row
      let res;
      if (editing) res = await db.from(cfg.table).update(values).eq('id', editing.id).select().single();
      else {
        values.sort_order = rows.reduce((m, r) => Math.max(m, r.sort_order), 0) + 1;
        res = await db.from(cfg.table).insert(values).select().single();
      }
      if (res.error) {
        say(formMsg, res.error.code === '23505' ? (cfg.duplicateMessage || 'That entry already exists.') : 'Could not save: ' + res.error.message);
        saveBtn.disabled = false; return;
      }
      let row = res.data; editing = row; delBtn.hidden = false;
      formTitle.textContent = 'Edit ' + cfg.singular;

      // 2) optional file (upload first, then point the row at it, then delete the old one)
      if (cfg.file && (pickedFile || (removeFile && row[cfg.file.column]))) {
        const { bucket, column, types } = cfg.file;
        const oldPath = row[column];
        let newPath = null, ok = true;
        if (pickedFile) {
          newPath = `${row.id}/${Date.now()}.${types[pickedFile.type]}`;
          const up = await db.storage.from(bucket).upload(newPath, pickedFile, { contentType: pickedFile.type });
          if (up.error) { problems.push('File upload failed: ' + up.error.message); ok = false; }
        }
        if (ok) {
          const upd = await db.from(cfg.table).update({ [column]: newPath }).eq('id', row.id).select().single();
          if (upd.error) {
            problems.push('Could not save the file: ' + upd.error.message);
            if (newPath) await db.storage.from(bucket).remove([newPath]);
          } else {
            row = upd.data; editing = row;
            if (oldPath) await db.storage.from(bucket).remove([oldPath]);
            pickedFile = null; removeFile = false; fileInput.value = '';
          }
        }
        showFileInfo(row);
      }

      const at = rows.findIndex((r) => r.id === row.id);
      if (at === -1) rows.push(row); else rows[at] = row;
      say(formMsg, problems.length ? 'Saved, but: ' + problems.join(' ') : (row.published ? 'Saved and published.' : 'Saved as a draft.'), !problems.length);
      saveBtn.disabled = false;
    });

    delBtn.addEventListener('click', async () => {
      if (!editing) return;
      if (!window.confirm(`Delete "${cfg.itemTitle(editing)}" permanently? This cannot be undone.`)) return;
      delBtn.disabled = true; say(formMsg, 'Deleting…');
      if (cfg.file && editing[cfg.file.column]) await db.storage.from(cfg.file.bucket).remove([editing[cfg.file.column]]);
      const { error } = await db.from(cfg.table).delete().eq('id', editing.id);
      delBtn.disabled = false;
      if (error) { say(formMsg, 'Could not delete: ' + error.message); return; }
      editing = null;
      await load();
      say(listMsg, 'Deleted.', true);
    });

    newBtn.addEventListener('click', () => openForm(null));
    backBtn.addEventListener('click', () => { editing = null; load(); });
    return load;
  }

  /* ---------- Resume page ---------- */
  function createResumePage() {
    const current = $('rs-current'), fileEl = $('rs-file'), msg = $('rs-msg');
    const uploadBtn = $('rs-upload'), removeBtn = $('rs-remove');
    if (!current) return () => {};
    let path = null;

    function show() {
      current.replaceChildren();
      removeBtn.hidden = !path;
      if (!path) { current.textContent = 'No resume uploaded yet.'; return; }
      const a = el('a', '', 'View current resume (PDF)');
      a.href = db.storage.from('resume').getPublicUrl(path).data.publicUrl;
      a.target = '_blank'; a.rel = 'noopener noreferrer';
      current.append(document.createTextNode('Current file: '), a);
    }

    async function load() {
      say(msg, '');
      const { data, error } = await db.from('site_settings').select('resume_path').eq('id', 1).single();
      if (error) { current.textContent = 'Could not load: ' + error.message; return; }
      path = data.resume_path; show();
    }

    uploadBtn.addEventListener('click', async () => {
      const file = fileEl.files[0];
      if (!file) { say(msg, 'Choose a PDF file first.'); return; }
      if (file.type !== 'application/pdf') { say(msg, 'The resume must be a PDF.'); return; }
      if (file.size > MAX_BYTES) { say(msg, 'That file is larger than 5 MB.'); return; }
      uploadBtn.disabled = true; say(msg, 'Uploading…');
      const newPath = `resume-${Date.now()}.pdf`; // unique name, so browsers never show an old cached copy
      const up = await db.storage.from('resume').upload(newPath, file, { contentType: 'application/pdf' });
      if (up.error) { say(msg, 'Upload failed: ' + up.error.message); uploadBtn.disabled = false; return; }
      const { error } = await db.from('site_settings').update({ resume_path: newPath }).eq('id', 1);
      if (error) {
        await db.storage.from('resume').remove([newPath]);
        say(msg, 'Could not save: ' + error.message); uploadBtn.disabled = false; return;
      }
      if (path) await db.storage.from('resume').remove([path]);
      path = newPath; fileEl.value = ''; show();
      say(msg, 'Resume uploaded.', true); uploadBtn.disabled = false;
    });

    removeBtn.addEventListener('click', async () => {
      if (!path || !window.confirm('Remove the resume? Visitors will no longer be able to download it.')) return;
      const { error } = await db.from('site_settings').update({ resume_path: null }).eq('id', 1);
      if (error) { say(msg, 'Could not remove: ' + error.message); return; }
      await db.storage.from('resume').remove([path]);
      path = null; show(); say(msg, 'Resume removed.', true);
    });
    return load;
  }

  /* ---------- Register pages with admin.js ---------- */
  window.AdminPages = Object.assign(window.AdminPages || {}, {
    skills: createManager(CONFIGS.skills),
    achievements: createManager(CONFIGS.achievements),
    education: createManager(CONFIGS.education),
    certificates: createManager(CONFIGS.certificates),
    social: createManager(CONFIGS.social),
    resume: createResumePage()
  });
})();