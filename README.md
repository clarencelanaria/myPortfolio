# Clarence Lanaria – Developer Portfolio

A static portfolio website (HTML, CSS, vanilla JavaScript) with a private admin dashboard.
Content is stored in **Supabase** and the site is hosted on **Vercel**. There is no build step.

## How it fits together

| Part                        | What it does                                                                                       |
| --------------------------- | -------------------------------------------------------------------------------------------------- |
| `index.html`, `css/`, `js/` | The public website. `js/site-data.js` loads published content from Supabase.                       |
| `admin/`                    | The private dashboard at `/admin/`. Only your Google account can edit anything.                    |
| Supabase                    | Database (content), Google sign-in, file storage (images, resume), and the permission rules (RLS). |
| `vercel.json`               | Security headers and clean URLs for Vercel.                                                        |

Security comes from the **database rules (RLS)**, not from hiding the admin page. The Supabase URL and
_publishable_ key in `js/config.js` are meant to be public. **Never** put a secret key or `service_role`
key in this project.

If Supabase is unreachable, the public site still shows its built-in text and projects (a snapshot).

## Folder structure

```
index.html
vercel.json
.gitignore
css/style.css
js/    config.js  site-data.js  projects.js  architecture.js  terminal.js  main.js
admin/ index.html admin.css admin.js pages-site.js pages-projects.js pages-lists.js
assets/images/og-image.png
```

## Run it on your computer

Use VS Code **Live Server** with the _project folder itself_ opened (so `index.html` is at the top).

- Public site: `http://127.0.0.1:5500/`
- Admin: `http://127.0.0.1:5500/admin/`

Use the same address every time: `127.0.0.1` and `localhost` keep separate logins.

## Editing your content (admin)

1. Open the **Admin** button in the footer (or go to `/admin/`) and click **Sign in with Google**.
2. Use the sidebar: Overview, Profile, Projects, Skills, Achievements, Education, Certificates,
   Resume, Social links, Settings.
3. Projects start as **drafts**. While you are signed in, the public site shows your drafts with a
   "Draft" label so you can preview them. Visitors never see drafts.
4. Click **Publish** when a project (or skill, achievement, etc.) is ready.

## Database setup (already done once)

The SQL files live **outside** this folder (they contain your admin email):
`001_schema.sql` (tables, permissions, storage) and `002_seed_projects.sql` (your four projects).
Keep them somewhere safe. For future database changes, add a new numbered file (`003_...sql`) and run it
in Supabase → SQL Editor.

## Deploy to Vercel

1. Push this folder to your GitHub repository.
2. In Vercel: **Add New → Project**, import the repository.
3. Set **Framework Preset** to **Other**. Leave the build command and output directory empty. Click **Deploy**.
4. Copy your site address (for example `https://your-site.vercel.app`) and add it to:
   - **Supabase → Authentication → URL Configuration**: set **Site URL**, and add `https://your-site.vercel.app/**` to **Redirect URLs**.
   - **Google Cloud Console → your OAuth client → Authorized JavaScript origins**: add `https://your-site.vercel.app`.
5. Open `https://your-site.vercel.app/admin/` and test Google sign-in.

After this, every `git push` to the connected branch redeploys automatically.

## Updating the code later

Change files locally, test with Live Server, then:

```bash
git add .
git commit -m "Describe your change"
git push
```

Vercel publishes the new version within a minute or so.
