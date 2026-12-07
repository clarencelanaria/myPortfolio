/* ==========================================================
   pages-site.js
   The two "one-row" admin pages:
     - Profile  (table: profile, bucket: avatars)
     - Settings (table: site_settings)
   admin.js calls AdminPages.profile() / AdminPages.settings()
   each time you open the page, so the form always shows fresh data.
   ========================================================== */
(() => {
  'use strict';

  const app = window.AdminApp;
  if (!app) return; // admin.js did not start (e.g. Supabase failed to load)
  const { db } = app;

  const $ = (id) => document.getElementById(id);

  // Show a message under a form. ok=true makes it green.
  function say(el, text, ok) {
    el.textContent = text;
    el.classList.toggle('is-ok', Boolean(ok));
  }

  /* ==================== PROFILE ==================== */
  const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // matches the 2 MB bucket limit
  const AVATAR_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

  const pf = {
    form: $('profile-form'), msg: $('pf-msg'), save: $('pf-save'),
    name: $('pf-name'), title: $('pf-title-in'), location: $('pf-location'),
    avail: $('pf-avail'), bio: $('pf-bio'),
    file: $('pf-file'), preview: $('pf-preview'), noimg: $('pf-noimg'), remove: $('pf-remove')
  };

  let profileRow = null;      // the row as last loaded from the database
  let pendingFile = null;     // a newly chosen picture, not uploaded yet
  let removeAvatar = false;   // "Remove picture" clicked, not saved yet
  let objectUrl = null;       // temporary browser URL for the preview

  const avatarUrl = (path) => (path ? db.storage.from('avatars').getPublicUrl(path).data.publicUrl : '');

  function setPreview(url) {
    if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; }
    pf.preview.hidden = !url;
    pf.noimg.hidden = Boolean(url);
    if (url) pf.preview.src = url; else pf.preview.removeAttribute('src');
  }

  async function loadProfile() {
    say(pf.msg, 'Loading…');
    const { data, error } = await db.from('profile').select('*').eq('id', 1).single();
    if (error) { say(pf.msg, 'Could not load profile: ' + error.message); return; }
    profileRow = data;
    pf.name.value = data.full_name;
    pf.title.value = data.title;
    pf.location.value = data.location;
    pf.avail.value = data.availability;
    pf.bio.value = data.bio;
    pendingFile = null; removeAvatar = false; pf.file.value = '';
    setPreview(avatarUrl(data.avatar_path));
    say(pf.msg, '');
  }

  // Picking a file: check the type, open the cropper (square), then preview the result.
  // Nothing is uploaded until you click Save.
  const MAX_SOURCE_BYTES = 20 * 1024 * 1024; // big phone photos are fine: they are shrunk by cropping
  pf.file.addEventListener('change', async () => {
    const file = pf.file.files[0];
    if (!file) return;
    pf.file.value = ''; // so choosing the same picture again still opens the cropper
    if (!AVATAR_TYPES[file.type]) { say(pf.msg, 'Please choose a JPG, PNG or WebP image.'); pf.file.value = ''; return; }
    if (file.size > MAX_SOURCE_BYTES) { say(pf.msg, 'That image is too large to open (over 20 MB).'); pf.file.value = ''; return; }

    const res = await window.AdminCrop.crop(file, { aspect: 1, width: 512, round: true, title: 'Crop profile picture' });
    if (res.status === 'cancel') { pf.file.value = ''; return; }
    if (res.status === 'error') { say(pf.msg, res.message); pf.file.value = ''; return; }
    if (res.file.size > MAX_AVATAR_BYTES) { say(pf.msg, 'The picture is still larger than 2 MB. Crop it instead of using the original.'); pf.file.value = ''; return; }

    pendingFile = res.file; removeAvatar = false;
    setPreview(null);
    objectUrl = URL.createObjectURL(res.file);
    pf.preview.hidden = false; pf.noimg.hidden = true; pf.preview.src = objectUrl;
    say(pf.msg, 'Preview only. Click "Save profile" to apply.');
  });

  pf.remove.addEventListener('click', () => {
    pendingFile = null; removeAvatar = true; pf.file.value = '';
    setPreview(null);
    say(pf.msg, 'Picture will be removed when you click "Save profile".');
  });

  pf.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!profileRow) return;
    if (!pf.name.value.trim()) { say(pf.msg, 'Full name is required.'); pf.name.focus(); return; }

    pf.save.disabled = true;
    say(pf.msg, 'Saving…');

    let newPath = profileRow.avatar_path;
    let oldPath = null; // old file to delete after the database update succeeds

    // 1) Upload the new picture first (a unique name avoids stale cached images).
    if (pendingFile) {
      const path = `avatar-${Date.now()}.${AVATAR_TYPES[pendingFile.type]}`;
      const up = await db.storage.from('avatars').upload(path, pendingFile, { contentType: pendingFile.type });
      if (up.error) { say(pf.msg, 'Upload failed: ' + up.error.message); pf.save.disabled = false; return; }
      oldPath = profileRow.avatar_path;
      newPath = path;
    } else if (removeAvatar) {
      oldPath = profileRow.avatar_path;
      newPath = null;
    }

    // 2) Save the text fields (and the new picture path) to the database.
    const { data, error } = await db.from('profile').update({
      full_name: pf.name.value.trim(),
      title: pf.title.value.trim(),
      location: pf.location.value.trim(),
      availability: pf.avail.value.trim(),
      bio: pf.bio.value.trim(),
      avatar_path: newPath
    }).eq('id', 1).select().single();

    if (error) {
      // Undo the upload so we do not leave an unused file behind.
      if (pendingFile) await db.storage.from('avatars').remove([newPath]);
      say(pf.msg, 'Could not save: ' + error.message);
      pf.save.disabled = false;
      return;
    }

    // 3) Delete the replaced picture, if there was one.
    if (oldPath) await db.storage.from('avatars').remove([oldPath]);

    profileRow = data; pendingFile = null; removeAvatar = false; pf.file.value = '';
    setPreview(avatarUrl(data.avatar_path));
    say(pf.msg, 'Profile saved.', true);
    pf.save.disabled = false;
  });

  /* ==================== SETTINGS ==================== */
  const st = {
    form: $('settings-form'), msg: $('st-msg'), save: $('st-save'),
    headline: $('st-headline'), intro: $('st-intro'),
    ach: $('st-ach'), edu: $('st-edu'), cert: $('st-cert'), resume: $('st-resume')
  };
  let settingsLoaded = false;

  async function loadSettings() {
    say(st.msg, 'Loading…');
    const { data, error } = await db.from('site_settings').select('*').eq('id', 1).single();
    if (error) { say(st.msg, 'Could not load settings: ' + error.message); return; }
    st.headline.value = data.hero_headline;
    st.intro.value = data.hero_intro;
    st.ach.checked = data.show_achievements;
    st.edu.checked = data.show_education;
    st.cert.checked = data.show_certificates;
    st.resume.checked = data.show_resume;
    settingsLoaded = true;
    say(st.msg, '');
  }

  st.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!settingsLoaded) return;
    if (!st.headline.value.trim()) { say(st.msg, 'The hero headline cannot be empty.'); st.headline.focus(); return; }

    st.save.disabled = true;
    say(st.msg, 'Saving…');
    const { error } = await db.from('site_settings').update({
      hero_headline: st.headline.value.trim(),
      hero_intro: st.intro.value.trim(),
      show_achievements: st.ach.checked,
      show_education: st.edu.checked,
      show_certificates: st.cert.checked,
      show_resume: st.resume.checked
    }).eq('id', 1);

    if (error) say(st.msg, 'Could not save: ' + error.message);
    else say(st.msg, 'Settings saved.', true);
    st.save.disabled = false;
  });

  // admin.js calls these when you open each page.
  window.AdminPages = { profile: loadProfile, settings: loadSettings };
})();