# alanyao.com

Alan Yao's personal site, served at <https://www.alanyao.com/>. It is one page and a 404 page, built with [Astro](https://astro.build) as static files. There is no UI framework and no third-party request.

## Run and build

Needs Node 22.12 or later.

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # writes dist/
npm run preview  # serves dist/
```

## Where things are

| Path | What it holds |
| --- | --- |
| `src/pages/index.astro` | The page: name, role, work and links |
| `src/pages/404.astro` | The not-found page |
| `src/layouts/Base.astro` | `<head>`, top bar and footer |
| `src/components/Builds.astro` | The Builds section and its styles |
| `src/scripts/builds.js` | Fills the Builds shelf from the games catalog |
| `src/styles/global.css` | Design tokens and shared styles |
| `public/` | Fonts with their licences, icons, `og.png`, `robots.txt`, `sitemap.xml`, `CNAME` |
| `scripts/` | Redraws `og.png` and the icons from `scripts/og.html` and `public/favicon.svg` (see below) |

## Redrawing the images

`public/og.png`, `public/apple-touch-icon.png` and `public/favicon.ico` are screenshots, so redraw them after changing `scripts/og.html` or `public/favicon.svg`. The script needs Google Chrome installed and `playwright-core`, which the site itself does not depend on:

```sh
npm install --no-save playwright-core && node scripts/images.mjs
```

`public/favicon.svg` is a copy of the games site's `favicon.svg`, so both sites show the same icon. The mark in the footer, the 404 page and `og.png` use the same three colours.

## The games

`/games/` is not in this repository. It is served from the separate `games` repository, a GitHub Pages project site on the same domain.

`public/sitemap.xml` lists `/games/` and `/games/bench/` as well as the home page, because the games site has no sitemap of its own.

At runtime the home page loads `/games/catalog.js` and shows the three highest-rated games, with clips and posters from `/games/media/`. If the catalog does not load, the Builds section shows its sentence and its two links and nothing else. That is also what `npm run dev` shows on its own.

To see the shelf locally, link a checkout of the games site into `public/`. Git ignores the link.

```sh
ln -s /path/to/games public/games
```

## Deploy

A push to `master` runs `.github/workflows/deploy.yml`. It builds the site with `withastro/action` and publishes `dist/` to GitHub Pages with `actions/deploy-pages`. The repository's Pages source must be set to "GitHub Actions".

The custom domain is `www.alanyao.com`. It is set in the repository's Pages settings, and `public/CNAME` records it.
