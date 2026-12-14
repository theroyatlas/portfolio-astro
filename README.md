# Roy Wang — Portfolio

Personal site for Roy Wang, a product-minded engineer building AI-powered tools and interactive web apps.

**Live:** https://theroyatlas.github.io/portfolio-astro/

## Tech

- [Astro](https://astro.build/)
- GSAP and Lenis for motion
- Matter.js for the hero physics
- GitHub Pages, deployed by GitHub Actions

## Run locally

Node.js 22.12 or newer.

```sh
npm install
npm run dev
```

The dev server is at `http://localhost:4321/portfolio-astro/` because `astro.config.mjs` sets `base` to `/portfolio-astro`.

## Build and deploy

```sh
npm run build
npm run preview
```

Pushes to `main` run `.github/workflows/deploy.yml`, which builds with Node 24 and deploys to GitHub Pages.

## Profile data

The profile, projects and resume come from a committed snapshot (`src/data/identity.json`, `public/identity.json`,
`public/resume.html`, `public/ai-context.md`, `public/introductions.md`, `public/identity-source.json`).
`npm run build` only checks that snapshot against `public/identity-source.json`; it makes no network request.
To refresh it from a local checkout of the private source repository:

```sh
IDENTITY_SOURCE_DIR=../builder-context npm run sync:identity
```

Links into the private source repository are removed from the snapshot, because visitors would get a 404.
