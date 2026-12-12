# vivianzou

Personal website, v2. Soft Sand palette, Newsreader + Inter, and ink swirls in
the hero that you can stir like wet watercolor.

```sh
npm install
npm run dev      # local dev server
npm run build    # type-check + production build into dist/
```

- `src/styles/tokens.css` — colors and fonts (mirrors the Figma Foundations page)
- `src/lib/inkSwirls.ts` — the swirls: a small water simulation on the GPU that carries
  the ink (the feel is tuned in `TUNE`, the layout in `SWIRLS`)
- `src/components/InkSwirls/InkSwirls.tsx` — mounts it behind the hero, with a still fallback
- `src/lib/thread/` — the red thread: the drawing engine (`thread.ts`), each section's route
  (`routes.ts`) and the hero's traced line (`heroTrace.ts`)
- `src/components/` — reusable pieces, each in its own folder with its styles;
  `src/sections/` — the page's sections, in order
- `src/assets/` — the ink paintings, stored as grayscale (the ink color is applied in the shader)
- Deploys to GitHub Pages from `master` via `.github/workflows/deploy.yml`

The previous version of the site lives on the [`archive/v1`](../../tree/archive/v1) branch.
