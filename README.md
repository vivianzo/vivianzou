# vivianzou

Personal website, v2. Soft Sand palette, Newsreader + Inter, and a calligraphy
ink brushstroke that paints across the page as you scroll.

```sh
npm install
npm run dev      # local dev server
npm run build    # type-check + production build into dist/
```

- `src/styles/tokens.css` — colors and fonts (mirrors the Figma Foundations page)
- `src/lib/brush.ts` — the brushstroke geometry (pure math, no DOM)
- `src/components/Brushstroke.tsx` — draws the stroke as you scroll
- Deploys to GitHub Pages from `master` via `.github/workflows/deploy.yml`

The previous version of the site lives on the [`archive/v1`](../../tree/archive/v1) branch.
