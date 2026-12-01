# Clarence Lanaria – Developer Portfolio

A static, single-page portfolio built with HTML, CSS, and vanilla JavaScript.
No npm, no build step, no frameworks, and no Firebase SDK is needed to run it.

## File structure

```
clarence-portfolio/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── main.js            navigation, scroll effects, contact settings
│   ├── projects.js        project data, filtering, case-study modal
│   ├── terminal.js        command bar
│   └── architecture.js    interactive LaundryMatic diagram
├── assets/                (create when needed; see sections 2 and 5)
│   ├── images/
│   └── resume.pdf
└── README.md
```

## 1. Open it locally

**Quickest:** double-click `index.html`. It opens in your browser.

**Recommended:** serve it so the browser behaves like a real website
(the email copy button needs a secure context, and `localhost` counts as one).

```bash
cd clarence-portfolio
python -m http.server 8000
```

Then visit <http://localhost:8000>. In VS Code, the "Live Server" extension also works.

## 2. Replace project screenshots

Until you add screenshots, each project card shows a small generated illustration.

1. Create the folder `assets/images/` and add your image, for example `laundrymatic.png`.
   A 16:9 image around 1280 × 720 px works best. Keep files small (under about 300 KB).
2. Open `js/projects.js`, find the project in the `projects` array, and change:

   ```js
   image: null,
   ```

   to

   ```js
   image: 'assets/images/laundrymatic.png',
   ```

3. Only set `image` for files that exist. A wrong path shows a broken image.

## 3. Update GitHub and LinkedIn URLs

**GitHub** appears in three places. Search for `github.com/clarencelanaria` and replace it in:

- `index.html` (several links)
- `js/projects.js` (the `GITHUB_URL` constant at the top)
- `js/terminal.js` (the `GITHUB_URL` constant at the top)

**LinkedIn:** open `js/main.js` and fill in the `CONFIG` object at the top:

```js
linkedinUrl: 'https://www.linkedin.com/in/your-name',
```

The LinkedIn item stays hidden while this is empty.

## 4. Add an email address

In `js/main.js`:

```js
email: 'you@example.com',
```

The Email item appears with a "copy" button. If the browser blocks clipboard access,
the address is shown as selectable text instead.

## 5. Add a resume

1. Put your PDF at `assets/resume.pdf`.
2. In `js/main.js`, set:

   ```js
   resumeUrl: 'assets/resume.pdf',
   ```

The Resume download stays hidden until `resumeUrl` is set.

## 6. Deploy with Firebase Hosting

**Important:** LaundryMatic already uses the Firebase project behind
`laundrymatic-51608.web.app`. Create a **new** Firebase project (or a new hosting site)
for the portfolio so you do not overwrite LaundryMatic.

```bash
npm install -g firebase-tools
firebase login
cd clarence-portfolio
firebase init hosting
```

Answer the prompts like this:

- Project: choose **Create a new project** (or select your portfolio project)
- Public directory: `.` (a single dot)
- Configure as a single-page app: **No**
- Set up automatic builds with GitHub: **No**
- "File ./index.html already exists. Overwrite?": **No**

Make sure the generated `firebase.json` looks like this:

```json
{
  "hosting": {
    "public": ".",
    "ignore": ["firebase.json", "**/.*", "**/node_modules/**", "README.md"]
  }
}
```

Then deploy:

```bash
firebase deploy --only hosting
```

The command prints your live URL.

## 7. Deploy with GitHub Pages

1. Create a new repository on GitHub, for example `clarence-portfolio`.
   (Name it `clarencelanaria.github.io` if you want the site at the root address.)
2. From inside the project folder:

   ```bash
   git init
   git add .
   git commit -m "Initial portfolio"
   git branch -M main
   git remote add origin https://github.com/clarencelanaria/clarence-portfolio.git
   git push -u origin main
   ```

3. On GitHub open **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**,
   choose branch `main` and folder `/ (root)`, then click **Save**.
5. Wait a minute or two. The site appears at
   `https://clarencelanaria.github.io/clarence-portfolio/`.

All file paths in the project are relative, so it works under a sub-path like this.

## Editing content

- **Projects:** edit the `projects` array in `js/projects.js`. Cards, filters, and the
  case-study modal are generated from it.
- **LaundryMatic diagram:** edit the `NODES` array in `js/architecture.js`.
- **Terminal commands:** edit the `COMMANDS` table in `js/terminal.js`.
- **Colors and fonts:** change the variables in the `:root` block of `css/style.css`.
