# General Hook

General Hook is a browser-based mock API and webhook tool built with BrowserPod.

It lets you:

- create mock API routes manually
- upload existing API definitions and convert them into routes
- generate OpenAPI YAML from scratch
- run a webhook receiver with a public URL

The UI is drawn as a pixel art scene with a ship at sea, in night and day versions. The page scrolls from the sky down to the sea bed.

## Project Structure

The application now lives at the repository root.

Key paths:

- `index.html` for the home page
- `webhook-tester.html`, `openapi-mock-server.html` and `har-to-mock-server.html` for the tool pages
- `compare.html` and `compare/` for the comparisons
- `docs.html` for the docs
- `partials/` for the header, footer, tool and other shared markup
- `src/main.js` for app state, startup flow, and UI logic
- `src/openapi.js` for import/export parsing and OpenAPI generation
- `src/style.css` for the tool and base styles
- `src/site.css` for page layout, header, footer and window styles
- `src/site.js` for the header menu, day or night switch and sea sound
- `src/world.js` for the animated sky, sea and sea bed
- `public/icons.svg` for the pixel icon set, drawn on an 11 by 11 grid
- `public/project/` for the generated mock server runtime
- `public/webhook/` for the webhook receiver runtime

## Adding a page

Every `.html` file in the root and in `compare/` is built automatically. `vite.config.js` fills in these markers:

- `<!-- include header -->` is replaced with `partials/header.html`, and the same goes for the other partials
- `<!-- contents -->` becomes a list of links to the page's `<h2 id="...">` headings

A page that has the tool on it also loads `src/main.js`. Set `data-start-tab` on `<body>` to choose the open tab, and `data-start-sample` to load a file from `public/test-files/`.

Add new pages to `public/sitemap.xml`.

## Requirements

- Node.js 18+ recommended
- npm
- a BrowserPod API key

## Getting Started

1. Install dependencies:

```bash
npm install
```

2. Create an env file from the example:

```bash
cp .env.example .env
```

3. Add your BrowserPod API key:

```bash
VITE_BP_APIKEY=your_key_here
```

4. Start the dev server:

```bash
npm run dev
```

5. Build for production:

```bash
npm run build
```

## Available Scripts

From the repository root:

- `npm run dev` starts the Vite dev server
- `npm run build` creates a production build in `dist/`
- `npm run preview` serves the production build locally

## Git Readiness

This repository already contains a `.git` directory at the root.

To keep the first commit clean, the root `.gitignore` excludes:

- `node_modules/`
- build output such as `dist/`
- local env files
- macOS metadata like `.DS_Store`

Recommended next steps:

```bash
git status
git add .
git commit -m "Initial project import"
```

## Notes

- The app expects `VITE_BP_APIKEY` at build/runtime through Vite env handling.
- `node_modules/` and `dist/` should not be committed.
