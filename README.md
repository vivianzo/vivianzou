# vivianzou

Personal website, v2. Soft Sand palette, Newsreader + Inter, and a calligraphy
ink brushstroke that paints itself across the page when it loads.

```sh
npm install
npm run dev      # local dev server
npm run build    # type-check + production build into dist/
```

- `src/styles/tokens.css` — colors and fonts (mirrors the Figma Foundations page)
- `src/lib/brush.ts` — the brushstroke geometry (pure math, no DOM)
- `src/lib/timeMap.ts` — when the brush reaches each pixel
- `src/lib/inkGL.ts` — draws the stroke on the GPU, up to wherever the brush is
- `src/components/Brushstroke.tsx` — animates the stroke and stamps the seal
- Deploys to GitHub Pages from `master` via `.github/workflows/deploy.yml`

The previous version of the site lives on the [`archive/v1`](../../tree/archive/v1) branch.
