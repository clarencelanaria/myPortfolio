/* ==========================================================
   admin.js
   1. Connect to Supabase
   2. Show the right view (login / denied / dashboard)
   3. Sign in with Google and log out
   4. Overview counts (read from the real database)

   IMPORTANT: hiding or showing views here is only for convenience.
   The real security is the database rules (RLS) from 001_schema.sql.
   ========================================================== */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const VIEWS = ['loading', 'login', 'denied', 'app'];

  // Show one view and hide the others.
  function show(name) {
    VIEWS.forEach((v) => { $('view-' + v).hidden = v !== name; });
  }

  /* ---------- 1. Connect to Supabase ---------- */
  const cfg = window.PORTFOLIO_CONFIG;
  if (!cfg || !window.supabase) {
    show('login');
    $('btn-google').disabled = true;
    $('login-msg').textContent = 'Could not load Supabase. Check your internet connection and js/config.js.';
    return;
  }
  const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  window.AdminApp = { db }; // shared with the page files (pages-site.js)

  /* ---------- 2. Decide which view to show ---------- */
  async function route(session) {
    if (!session) {
      show('login');
      return;
    }
    // Ask the database: is this signed-in user in admin_users?
    const { data: isAdmin, error } = await db.rpc('is_admin');
    if (error) {
      $('denied-text').textContent = 'Could not verify admin access. Make sure 001_schema.sql was run. (' + error.message + ')';
      show('denied');
      return;
    }
    if (isAdmin !== true) {
      $('denied-text').textContent = (session.user.email || 'This account') + ' does not have admin access.';
      show('denied');
      return;
    }
    $('acct-email').textContent = session.user.email || '';
    show('app');
    render();
  }

  // supabase-js tells us when someone signs in or out. We wait one tick before
  // calling the database inside this callback to avoid a known supabase-js deadlock.
  db.auth.onAuthStateChange((event, session) => {
    if (['INITIAL_SESSION', 'SIGNED_IN', 'SIGNED_OUT', 'USER_UPDATED'].includes(event)) {
      setTimeout(() => route(session), 0);
    }
  });

  /* ---------- Router: #overview, #profile, #settings ---------- */
  const PAGES = ['overview', 'profile', 'projects', 'skills', 'achievements', 'education', 'certificates', 'resume', 'social', 'settings'];

  const currentPage = () => {
    const name = window.location.hash.slice(1);
    return PAGES.includes(name) ? name : 'overview';
  };

  // Show the page named in the URL hash, highlight its menu link, and load its data.
  function render() {
    const name = currentPage();
    PAGES.forEach((p) => { $('page-' + p).hidden = p !== name; });
    document.querySelectorAll('.side-list a').forEach((a) => {
      const on = a.getAttribute('href') === '#' + name;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    const loader = name === 'overview' ? loadStats : (window.AdminPages || {})[name];
    if (typeof loader === 'function') loader();
  }
  window.addEventListener('hashchange', () => { if (!$('view-app').hidden) render(); });

  /* ---------- 3. Sign in / log out ---------- */
  $('btn-google').addEventListener('click', async () => {
    const btn = $('btn-google');
    btn.disabled = true;
    $('login-msg').textContent = '';
    const { error } = await db.auth.signInWithOAuth({
      provider: 'google',
      // Come back to this same page after Google finishes.
      options: { redirectTo: window.location.origin + window.location.pathname }
    });
    if (error) {
      $('login-msg').textContent = 'Sign-in failed: ' + error.message;
      btn.disabled = false;
    }
  });

  // After signing out, go to the public site (not back to the sign-in screen).
  const logout = async () => {
    await db.auth.signOut();
    window.location.assign('/');
  };
  $('btn-logout').addEventListener('click', logout);
  $('btn-denied-logout').addEventListener('click', logout);

  /* ---------- 4. Overview counts ---------- */
  // Each stat: label, table, optional [column, value] filter.
  const STATS = [
    ['Total projects', 'projects'],
    ['Published projects', 'projects', ['published', true]],
    ['Draft projects', 'projects', ['published', false]],
    ['Total skills', 'skills'],
    ['Total achievements', 'achievements'],
    ['Total certificates', 'certificates']
  ];

  async function loadStats() {
    const grid = $('stats');
    const msg = $('stats-msg');
    msg.textContent = '';
    grid.innerHTML = '';

    // Build the cards first with a dash, then fill each number in.
    const valueEls = STATS.map(([label]) => {
      const card = document.createElement('div');
      card.className = 'stat';
      const value = document.createElement('div');
      value.className = 'stat-value';
      value.textContent = '–';
      const text = document.createElement('div');
      text.className = 'stat-label';
      text.textContent = label;
      card.append(value, text);
      grid.appendChild(card);
      return value;
    });

    // head:true asks only for the count, not the rows.
    const results = await Promise.all(STATS.map(([, table, filter]) => {
      let query = db.from(table).select('*', { count: 'exact', head: true });
      if (filter) query = query.eq(filter[0], filter[1]);
      return query;
    }));

    results.forEach(({ count, error }, i) => {
      if (error) {
        msg.textContent = 'Could not load some counts: ' + error.message;
        return;
      }
      valueEls[i].textContent = String(count);
    });
  }
})();