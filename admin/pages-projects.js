/* ==========================================================
   pages-projects.js
   Admin "Projects" page.
     LIST   : search, status filter, reorder, publish/unpublish, edit
     EDITOR : create / edit all fields, thumbnail, screenshots, delete
   Tables: projects, project_images.  Bucket: project-images.
   ========================================================== */
(() => {
  'use strict';

  const app = window.AdminApp;
  if (!app) return;
  const { db } = app;

  const $ = (id) => document.getElementById(id);
  const BUCKET = 'project-images';
  const MAX_BYTES = 5 * 1024 * 1024; // matches the 5 MB bucket limit
  const MAX_SHOTS = 8;
  const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  const CAT_LABELS = { iot: 'IoT & Hardware', web: 'Full-Stack Web', mobile: 'Mobile Apps' };

  /* ---------- small helpers ---------- */
  const pubUrl = (path) => (path ? db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl : '');
  const say = (el, text, ok) => { el.textContent = text; el.classList.toggle('is-ok', Boolean(ok)); };
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text; // textContent: never raw HTML
    return node;
  }
  const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  const lines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);
  // Split on commas/new lines; drop empties and duplicates (ignoring capitalization), keep first spelling.
  const csv = (s) => [...new Map(
    s.split(/[\n,]/).map((x) => x.trim()).filter(Boolean).map((x) => [x.toLowerCase(), x])
  ).values()].slice(0, 30);
  const isHttps = (v) => !v || /^https:\/\/\S+$/i.test(v);

  // "Name | Description" lines <-> [{name, detail}] stored as JSON
  const parseArch = (text) => lines(text).map((line) => {
    const i = line.indexOf('|');
    return i === -1 ? { name: line, detail: '' } : { name: line.slice(0, i).trim(), detail: line.slice(i + 1).trim() };
  }).filter((s) => s.name);
  const archToText = (arr) => (Array.isArray(arr) ? arr : []).map((s) => (s.detail ? `${s.name} | ${s.detail}` : s.name)).join('\n');

  /* ---------- element references ---------- */
  const listView = $('pj-list-view'), form = $('pj-form');
  const listEl = $('pj-list'), listMsg = $('pj-list-msg'), msg = $('pj-msg');
  const search = $('pj-search'), filter = $('pj-filter');
  const f = {
    title: $('pj-name'), slug: $('pj-slug'), status: $('pj-status'), short: $('pj-short'),
    overview: $('pj-overview'), problem: $('pj-problem'), solution: $('pj-solution'),
    tech: $('pj-tech'), high: $('pj-high'), arch: $('pj-arch'), demo: $('pj-demo'), repo: $('pj-repo'),
    featured: $('pj-featured'), published: $('pj-published'),
    thumbFile: $('pj-thumb-file'), thumbImg: $('pj-thumb-img'), thumbNone: $('pj-thumb-none'),
    thumbRemove: $('pj-thumb-remove'), shotsFile: $('pj-shots-file'), shots: $('pj-shots'),
    save: $('pj-save'), del: $('pj-delete')
  };
  const catBoxes = () => Array.from(document.querySelectorAll('input[name="pj-cat"]'));

  /* ---------- state ---------- */
  let projects = [];     // all rows, in display order
  let editing = null;    // the saved row being edited, or null for a new project
  let thumbFile = null, removeThumb = false, thumbObjUrl = null;
  let shotRows = [];     // existing screenshots (rows from project_images)
  let newShots = [];     // staged screenshots: { file, url }
  const altEdits = new Map(); // screenshot id -> edited alt text

  /* ==================== LIST VIEW ==================== */
  async function loadList() {
    listView.hidden = false; form.hidden = true;
    say(listMsg, 'Loading…');
    const { data, error } = await db.from('projects').select('*').order('sort_order').order('created_at');
    if (error) { say(listMsg, 'Could not load projects: ' + error.message); return; }
    projects = data;
    say(listMsg, '');
    renderList();
  }

  function renderList() {
    const q = search.value.trim().toLowerCase();
    const status = filter.value;
    const canReorder = status === 'all' && !q; // reordering only makes sense on the full list
    const shown = projects.filter((p) => (status === 'all' || (status === 'published') === p.published)
      && (!q || p.title.toLowerCase().includes(q)));

    listEl.replaceChildren();
    if (!shown.length) {
      listEl.appendChild(el('li', 'empty', projects.length ? 'No projects match your search.' : 'No projects yet. Click "New project" to add one.'));
      return;
    }

    shown.forEach((p) => {
      const index = projects.indexOf(p);
      const li = el('li', 'proj-item');

      const thumb = el('div', 'proj-thumb');
      if (p.thumbnail_path) {
        const img = el('img'); img.src = pubUrl(p.thumbnail_path); img.alt = ''; img.loading = 'lazy';
        thumb.appendChild(img);
      } else thumb.textContent = 'No image';

      const info = el('div', 'proj-info');
      info.appendChild(el('h2', '', p.title));
      const badges = el('div', 'badges-row');
      badges.appendChild(el('span', 'badge' + (p.published ? ' live' : ''), p.published ? 'Published' : 'Draft'));
      if (p.featured) badges.appendChild(el('span', 'badge feat', 'Featured'));
      p.categories.forEach((c) => badges.appendChild(el('span', 'badge', CAT_LABELS[c] || c)));
      info.appendChild(badges);

      const actions = el('div', 'proj-actions');
      const btn = (label, aria, handler, disabled) => {
        const b = el('button', 'btn btn-secondary btn-sm', label);
        b.type = 'button'; b.setAttribute('aria-label', aria); b.disabled = Boolean(disabled);
        b.addEventListener('click', handler);
        return b;
      };
      actions.appendChild(btn('Edit', `Edit ${p.title}`, () => openEditor(p)));
      actions.appendChild(btn(p.published ? 'Unpublish' : 'Publish', `${p.published ? 'Unpublish' : 'Publish'} ${p.title}`, () => togglePublished(p)));
      if (canReorder) {
        actions.appendChild(btn('↑ Up', `Move ${p.title} up`, () => move(index, -1), index === 0));
        actions.appendChild(btn('↓ Down', `Move ${p.title} down`, () => move(index, 1), index === projects.length - 1));
      }
      li.append(thumb, info, actions);
      listEl.appendChild(li);
    });
  }

  async function togglePublished(p) {
    say(listMsg, 'Updating…');
    const { data, error } = await db.from('projects').update({ published: !p.published }).eq('id', p.id).select().single();
    if (error) { say(listMsg, 'Could not update: ' + error.message); return; }
    projects[projects.indexOf(p)] = data;
    say(listMsg, data.published ? `"${data.title}" is now published.` : `"${data.title}" is now a draft.`, true);
    renderList();
  }

  // Swap with a neighbour, then renumber everything 1..n and save only what changed.
  async function move(index, dir) {
    const target = index + dir;
    if (target < 0 || target >= projects.length) return;
    const next = projects.slice();
    [next[index], next[target]] = [next[target], next[index]];
    const changed = [];
    next.forEach((p, i) => { if (p.sort_order !== i + 1) changed.push([p, i + 1]); });

    say(listMsg, 'Saving order…');
    const results = await Promise.all(changed.map(([p, order]) => db.from('projects').update({ sort_order: order }).eq('id', p.id)));
    const failed = results.find((r) => r.error);
    if (failed) { say(listMsg, 'Could not save order: ' + failed.error.message); return; }
    changed.forEach(([p, order]) => { p.sort_order = order; });
    projects = next;
    say(listMsg, 'Order saved.', true);
    renderList();
  }

  search.addEventListener('input', renderList);
  filter.addEventListener('change', renderList);
  $('pj-new').addEventListener('click', () => openEditor(null));

  /* ==================== EDITOR ==================== */
  function clearStaged() {
    if (thumbObjUrl) { URL.revokeObjectURL(thumbObjUrl); thumbObjUrl = null; }
    newShots.forEach((s) => URL.revokeObjectURL(s.url));
    thumbFile = null; removeThumb = false; newShots = []; shotRows = []; altEdits.clear();
    f.thumbFile.value = ''; f.shotsFile.value = '';
  }

  function showThumb(url) {
    f.thumbImg.hidden = !url; f.thumbNone.hidden = Boolean(url);
    if (url) f.thumbImg.src = url; else f.thumbImg.removeAttribute('src');
  }

  async function openEditor(row) {
    clearStaged();
    editing = row;
    listView.hidden = true; form.hidden = false;
    say(msg, '');
    $('pj-form-title').textContent = row ? 'Edit project' : 'New project';
    f.del.hidden = !row;

    const r = row || {};
    f.title.value = r.title || ''; f.slug.value = r.slug || ''; f.status.value = r.status_label || '';
    f.short.value = r.short_description || ''; f.overview.value = r.overview || '';
    f.problem.value = r.problem || ''; f.solution.value = r.solution || '';
    f.tech.value = (r.technologies || []).join(', ');
    f.high.value = (r.highlights || []).join('\n');
    f.arch.value = archToText(r.architecture);
    f.demo.value = r.demo_url || ''; f.repo.value = r.repo_url || '';
    f.featured.checked = Boolean(r.featured); f.published.checked = Boolean(r.published);
    catBoxes().forEach((b) => { b.checked = (r.categories || []).includes(b.value); });
    showThumb(pubUrl(r.thumbnail_path));
    renderShots();
    window.scrollTo(0, 0);

    if (row) await loadShots(row.id);
  }

  async function loadShots(projectId) {
    const { data, error } = await db.from('project_images').select('*').eq('project_id', projectId).order('created_at');
    if (error) { say(msg, 'Could not load screenshots: ' + error.message); return; }
    if (editing && editing.id === projectId) { shotRows = data; renderShots(); }
  }

  function renderShots() {
    f.shots.replaceChildren();
    shotRows.forEach((s) => {
      const li = el('li', 'shot');
      const img = el('img'); img.src = pubUrl(s.image_path); img.alt = s.alt_text || 'Screenshot'; img.loading = 'lazy';
      const alt = el('input'); alt.type = 'text'; alt.maxLength = 200; alt.value = altEdits.get(s.id) ?? s.alt_text;
      alt.setAttribute('aria-label', 'Screenshot description (alt text)');
      alt.addEventListener('input', () => altEdits.set(s.id, alt.value));
      const rm = el('button', 'btn btn-ghost btn-sm danger', 'Delete'); rm.type = 'button';
      rm.addEventListener('click', () => deleteShot(s));
      li.append(img, alt, rm);
      f.shots.appendChild(li);
    });
    newShots.forEach((s, i) => {
      const li = el('li', 'shot');
      const img = el('img'); img.src = s.url; img.alt = 'New screenshot preview';
      li.append(img, el('span', 'tag', 'New: saved when you click "Save project"'));
      const rm = el('button', 'btn btn-ghost btn-sm', 'Remove'); rm.type = 'button';
      rm.addEventListener('click', () => { URL.revokeObjectURL(s.url); newShots.splice(i, 1); renderShots(); });
      li.append(rm);
      f.shots.appendChild(li);
    });
  }

  async function deleteShot(s) {
    if (!window.confirm('Delete this screenshot permanently?')) return;
    const rm = await db.storage.from(BUCKET).remove([s.image_path]);
    if (rm.error) { say(msg, 'Could not delete the file: ' + rm.error.message); return; }
    const { error } = await db.from('project_images').delete().eq('id', s.id);
    if (error) { say(msg, 'Could not delete the screenshot: ' + error.message); return; }
    shotRows = shotRows.filter((x) => x.id !== s.id);
    renderShots();
    say(msg, 'Screenshot deleted.', true);
  }

  /* ----- file pickers: validate, then preview (nothing uploads until Save) ----- */
  const MAX_SOURCE_BYTES = 20 * 1024 * 1024; // big phone photos are fine: they are shrunk by cropping
  const typeProblem = (file) => (!TYPES[file.type] ? 'Use JPG, PNG or WebP images.' : file.size > MAX_SOURCE_BYTES ? `"${file.name}" is too large to open (over 20 MB).` : '');
  const sizeProblem = (file) => (file.size > MAX_BYTES ? `"${file.name}" is still larger than 5 MB. Crop it instead of using the original.` : '');

  f.thumbFile.addEventListener('change', async () => {
    const file = f.thumbFile.files[0];
    if (!file) return;
    f.thumbFile.value = ''; // so choosing the same picture again still opens the cropper
    const problem = typeProblem(file);
    if (problem) { say(msg, problem); f.thumbFile.value = ''; return; }
    const res = await window.AdminCrop.crop(file, { aspect: 16 / 9, width: 1280, title: 'Crop thumbnail (16:9)' });
    if (res.status === 'cancel') { f.thumbFile.value = ''; return; }
    if (res.status === 'error') { say(msg, res.message); f.thumbFile.value = ''; return; }
    const tooBig = sizeProblem(res.file);
    if (tooBig) { say(msg, tooBig); f.thumbFile.value = ''; return; }
    if (thumbObjUrl) URL.revokeObjectURL(thumbObjUrl);
    thumbFile = res.file; removeThumb = false;
    thumbObjUrl = URL.createObjectURL(res.file);
    showThumb(thumbObjUrl);
    say(msg, 'Thumbnail preview. Click "Save project" to apply.');
  });

  f.thumbRemove.addEventListener('click', () => {
    if (thumbObjUrl) { URL.revokeObjectURL(thumbObjUrl); thumbObjUrl = null; }
    thumbFile = null; removeThumb = true; f.thumbFile.value = '';
    showThumb('');
    say(msg, 'Thumbnail will be removed when you click "Save project".');
  });

  // Screenshots: each chosen file opens in the cropper one after another ("Use original" keeps it as is).
  f.shotsFile.addEventListener('change', async () => {
    const files = Array.from(f.shotsFile.files);
    f.shotsFile.value = '';
    for (const file of files) {
      if (shotRows.length + newShots.length >= MAX_SHOTS) { say(msg, `Maximum ${MAX_SHOTS} screenshots per project.`); break; }
      const problem = typeProblem(file);
      if (problem) { say(msg, problem); continue; }
      const res = await window.AdminCrop.crop(file, { aspect: 16 / 9, width: 1600, title: `Crop screenshot: ${file.name}` });
      if (res.status === 'cancel') continue; // skip this one
      if (res.status === 'error') { say(msg, res.message); continue; }
      const tooBig = sizeProblem(res.file);
      if (tooBig) { say(msg, tooBig); continue; }
      newShots.push({ file: res.file, url: URL.createObjectURL(res.file) });
      renderShots();
    }
    renderShots();
  });

  /* ----- save ----- */
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const title = f.title.value.trim();
    const cats = catBoxes().filter((b) => b.checked).map((b) => b.value);
    const demo = f.demo.value.trim(), repo = f.repo.value.trim();
    const arch = parseArch(f.arch.value);

    if (!title) { say(msg, 'Title is required.'); f.title.focus(); return; }
    if (!cats.length) { say(msg, 'Choose at least one category.'); return; }
    if (!isHttps(demo)) { say(msg, 'The live demo link must start with https://'); f.demo.focus(); return; }
    if (!isHttps(repo)) { say(msg, 'The GitHub link must start with https://'); f.repo.focus(); return; }

    const fields = {
      title, slug: slugify(f.slug.value.trim() || title),
      status_label: f.status.value.trim(), short_description: f.short.value.trim(),
      overview: f.overview.value.trim(), problem: f.problem.value.trim(), solution: f.solution.value.trim(),
      categories: cats, technologies: csv(f.tech.value), highlights: lines(f.high.value),
      architecture: arch, demo_url: demo || null, repo_url: repo || null,
      featured: f.featured.checked, published: f.published.checked
    };
    if (!fields.slug) { say(msg, 'Could not create a slug. Please type one using letters or numbers.'); f.slug.focus(); return; }

    f.save.disabled = true;
    say(msg, 'Saving…');
    const problems = [];

    // 1) the project row
    let res;
    if (editing) {
      res = await db.from('projects').update(fields).eq('id', editing.id).select().single();
    } else {
      fields.sort_order = projects.reduce((max, p) => Math.max(max, p.sort_order), 0) + 1;
      res = await db.from('projects').insert(fields).select().single();
    }
    if (res.error) {
      say(msg, res.error.code === '23505' ? 'Another project already uses that slug. Change the slug and try again.' : 'Could not save: ' + res.error.message);
      f.save.disabled = false;
      return;
    }
    let row = res.data;
    editing = row; // from now on, Save updates this row instead of creating another
    f.slug.value = row.slug;
    $('pj-form-title').textContent = 'Edit project';
    f.del.hidden = false;

    // 2) thumbnail
    if (thumbFile || (removeThumb && row.thumbnail_path)) {
      const oldPath = row.thumbnail_path;
      let newPath = null;
      let ok = true;
      if (thumbFile) {
        newPath = `${row.id}/thumb-${Date.now()}.${TYPES[thumbFile.type]}`;
        const up = await db.storage.from(BUCKET).upload(newPath, thumbFile, { contentType: thumbFile.type });
        if (up.error) { problems.push('Thumbnail upload failed: ' + up.error.message); ok = false; }
      }
      if (ok) {
        const upd = await db.from('projects').update({ thumbnail_path: newPath }).eq('id', row.id).select().single();
        if (upd.error) {
          problems.push('Could not save the thumbnail: ' + upd.error.message);
          if (newPath) await db.storage.from(BUCKET).remove([newPath]);
        } else {
          row = upd.data; editing = row;
          if (oldPath) await db.storage.from(BUCKET).remove([oldPath]);
          thumbFile = null; removeThumb = false; f.thumbFile.value = '';
        }
      }
    }

    // 3) new screenshots
    if (newShots.length) {
      const inserted = [];
      for (let i = 0; i < newShots.length; i += 1) {
        const file = newShots[i].file;
        const path = `${row.id}/shot-${Date.now()}-${i}.${TYPES[file.type]}`;
        const up = await db.storage.from(BUCKET).upload(path, file, { contentType: file.type });
        if (up.error) { problems.push(`"${file.name}" failed: ${up.error.message}`); continue; }
        inserted.push({ project_id: row.id, image_path: path, alt_text: `${title} screenshot`, sort_order: shotRows.length + inserted.length });
      }
      if (inserted.length) {
        const ins = await db.from('project_images').insert(inserted);
        if (ins.error) {
          problems.push('Could not save screenshots: ' + ins.error.message);
          await db.storage.from(BUCKET).remove(inserted.map((r) => r.image_path)); // avoid orphan files
        } else {
          newShots.forEach((s) => URL.revokeObjectURL(s.url));
          newShots = [];
        }
      }
    }

    // 4) edited alt texts
    for (const [id, alt] of altEdits) {
      const r = await db.from('project_images').update({ alt_text: alt.trim() }).eq('id', id);
      if (r.error) problems.push('Could not save a screenshot description: ' + r.error.message);
    }
    altEdits.clear();

    // refresh local list + screenshots
    const at = projects.findIndex((p) => p.id === row.id);
    if (at === -1) projects.push(row); else projects[at] = row;
    showThumb(pubUrl(row.thumbnail_path));
    await loadShots(row.id);

    if (problems.length) say(msg, 'Saved, but: ' + problems.join(' '));
    else say(msg, row.published ? 'Project saved and published.' : 'Project saved as a draft.', true);
    f.save.disabled = false;
  });

  /* ----- delete project (with confirmation) ----- */
  f.del.addEventListener('click', async () => {
    if (!editing) return;
    if (!window.confirm(`Delete "${editing.title}" permanently? Its images will be deleted too. This cannot be undone.`)) return;
    f.del.disabled = true;
    say(msg, 'Deleting…');

    const imgs = await db.from('project_images').select('image_path').eq('project_id', editing.id);
    const paths = (imgs.data || []).map((r) => r.image_path);
    if (editing.thumbnail_path) paths.push(editing.thumbnail_path);
    if (paths.length) await db.storage.from(BUCKET).remove(paths);

    const { error } = await db.from('projects').delete().eq('id', editing.id); // image rows are removed automatically
    f.del.disabled = false;
    if (error) { say(msg, 'Could not delete: ' + error.message); return; }
    clearStaged(); editing = null;
    await loadList();
    say(listMsg, 'Project deleted.', true);
  });

  $('pj-cancel').addEventListener('click', () => { clearStaged(); editing = null; loadList(); });

  // admin.js calls this each time you open the Projects page.
  window.AdminPages = Object.assign(window.AdminPages || {}, { projects: loadList });
})();