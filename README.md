# rebeccaceccatelli.github.io

Personal website — built with [Astro](https://astro.build), deployed to GitHub Pages.

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # static site in dist/
```

## Where things live

| What | File |
|---|---|
| Profile, CV entries, music videos, Tonic links, passions & stories | `src/data/site.ts` |
| Portrait on the home page | `src/assets/portrait.jpg` (replace with a ≥600×600 original) |
| Photos with friends (Life page) | drop images into `src/assets/photos/` — file name = caption |
| Cabinet of Curiosities (`/curiosities/`; the old `/cues/` address redirects) | `src/content/cues/YYYY-MM.yaml` (Markdown text) |
| The category it opens on | `defaultCategory` in `src/data/site.ts` (the local dev server always opens on everything) |
| Full articles (the future blog) | `src/content/notes/<slug>.md`, see `_example.md` |
| Lead the dance (`/dance/`, linked from Home and Music) | `src/pages/dance.astro`, `src/scripts/dance.js` |
| Lead the dance: moves, print and video | `src/scripts/dance.js`, `src/scripts/film.js` (records in the browser, MP4 where possible, otherwise WebM) |
| The first 30 seconds of a visit, offered back as a dance | `src/scripts/visit.js` (recording, in memory only), `visit-card.js`, `visit-dance.js`; on the dev server `/?visit=10` shortens them |
| Colours, type, glass styles | `src/styles/global.css` |
| Liquid mouse effect (WebGL fluid) | `src/scripts/fluid.ts` · per-page strength via `fluid="full|soft|subtle"` on `<Base>` |

### Adding to the Cabinet of Curiosities

Add a day to the current month’s YAML (or create `2026-11.yaml`):

```yaml
  - date: 2026-11-18
    label: "Nov 18"
    items:
      - tag: "Music"
        text: "Something worth sharing: [a link](https://…)"
        sub:
          - text: "an optional sub-point"
```

When an entry grows into an article, write `src/content/notes/my-article.md` and add `note: my-article` to that entry.
`npm run import-cues` re-imports everything from the Google Doc. It keeps the categories set here, and stops without
writing if an entry was edited here and would be lost (`npm run import-cues -- --force` replaces it anyway).

### Changing categories

Run `npm run edit`. The site opens on your computer, and every category on the Curiosities page becomes a menu: pick
another one, or "New category…". Each change is saved straight to the month's YAML file; "Undo" takes back the last one,
and "Miscellaneous" lists the entries still to sort. Nothing is online until you commit and push. The editor is part of
the local dev server only (`tools/category-editor.mjs`) and never of the published site.

## Deploying

The repository must be named **`rebeccaceccatelli.github.io`**. In the repo’s *Settings → Pages*, set *Source* to **GitHub Actions**.
Every push to `main` then rebuilds and publishes the site. Existing project sites (`/tonic`, `/music_EBT`, …) keep working.

## Pictures in the Cabinet of Curiosities

Entries normally show the preview picture of their link (`src/data/previews.json`, generated).
To choose a picture by hand, put it in `public/cue-images/` and add it to `src/data/cue-images.json`:
the entry's `date`, the first words of its text (`starts`), the `caption`, the `source` page, the `license`
and, when the licence asks for it, the `author` and `licenseUrl`. `focus` is optional and says which part stays
visible when the picture is cropped (for example `50% 20%`).
