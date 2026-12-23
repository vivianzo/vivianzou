// Makes the web copies of the original photos: photos/<folder>/<name>.jpg (kept out of git, full
// size, with camera metadata) → src/assets/photos/<folder>/<name>.webp, upright, at most 640px on
// the long side, with all metadata (GPS included) stripped. Also writes their sizes to sizes.ts.
// Runs before `npm run dev`, or on its own with `npm run photos` (`-- --force` remakes them all;
// `-- --prune` deletes copies whose original is gone).
// Without photos/, does nothing.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import sharp from 'sharp'

const SRC = 'photos'
const OUT = 'src/assets/photos'
const LONG_EDGE = 640
const QUALITY = 80
// what each copy was made from, so a swapped original (even an older file) or new settings remake it
const CACHE = 'node_modules/.cache/photos.json'

if (!existsSync(SRC)) process.exit(0)

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
const slug = (name) => name.toLowerCase().replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const parts = (path) => path.split(/[\\/]/)

const force = process.argv.includes('--force')
const cache = existsSync(CACHE) && !force ? JSON.parse(readFileSync(CACHE, 'utf8')) : {}
const sizes = {}
const made = new Map()
let count = 0
for (const file of walk(SRC).sort()) {
  if (/\.(heic|heif)$/i.test(file)) {
    console.warn(`photos: skipped ${file}: export it as JPEG first`)
    continue
  }
  if (!/\.(jpe?g|png|webp|tiff?)$/i.test(file)) continue
  const key = parts(file).slice(1).map(slug).join('/')
  if (made.has(key)) {
    console.warn(`photos: skipped ${file}: ${made.get(key)} already makes ${key}.webp`)
    continue
  }
  made.set(key, file)
  const out = join(OUT, `${key}.webp`)
  const { size, mtimeMs } = statSync(file)
  const stamp = `${size}:${mtimeMs}:${LONG_EDGE}:${QUALITY}`
  try {
    if (!existsSync(out) || cache[key] !== stamp) {
      mkdirSync(dirname(out), { recursive: true })
      // (sharp writes no metadata unless asked, so the GPS and camera tags are dropped)
      await sharp(file).rotate().resize(LONG_EDGE, LONG_EDGE, { fit: 'inside', withoutEnlargement: true }).webp({ quality: QUALITY }).toFile(out)
      cache[key] = stamp
      count++
    }
    const { width, height } = await sharp(out).metadata()
    sizes[key] = [width, height]
  } catch (e) {
    console.warn(`photos: skipped ${file}: ${e.message}`)
  }
}

// copies whose original isn't here, in the folders there are originals for: deleted only when
// asked (another machine may have only some of the originals), otherwise just listed
const prune = process.argv.includes('--prune')
const folders = new Set([...made.keys()].map((k) => dirname(k)))
for (const folder of folders) {
  for (const out of walk(join(OUT, folder))) {
    const key = parts(out).slice(parts(OUT).length).join('/').replace(/\.webp$/, '')
    if (out.endsWith('.webp') && dirname(key) === folder && !made.has(key)) {
      if (prune) rmSync(out)
      console.log(prune ? `photos: removed ${out} (its original is gone)` : `photos: ${out} has no original here (\`npm run photos -- --prune\` removes it)`)
    }
  }
}

// keep the sizes of the copies not made here (no original, or it failed) that are still there
const SIZES = join(OUT, 'sizes.ts')
if (existsSync(SIZES)) {
  for (const [, k, w, h] of readFileSync(SIZES, 'utf8').matchAll(/'([^']+)': \[(\d+), (\d+)\]/g)) {
    if (!sizes[k] && existsSync(join(OUT, `${k}.webp`))) sizes[k] = [+w, +h]
  }
}

mkdirSync(OUT, { recursive: true })
const sorted = Object.keys(sizes).sort()
writeFileSync(SIZES, `// Made by scripts/photos.mjs: each web copy's width and height.\nexport const sizes: Record<string, [number, number]> = {\n${sorted.map((k) => `  '${k}': [${sizes[k].join(', ')}],`).join('\n')}\n}\n`)
mkdirSync(dirname(CACHE), { recursive: true })
writeFileSync(CACHE, JSON.stringify(cache))
if (count) console.log(`photos: made ${count} web ${count === 1 ? 'copy' : 'copies'}`)
