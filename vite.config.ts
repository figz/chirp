import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Writes dist/sw.js with a precache list of the built files, so the app runs offline. */
function serviceWorker(): Plugin {
  return {
    name: 'precache-sw',
    apply: 'build',
    closeBundle() {
      const dist = 'dist'
      const walk = (dir: string): string[] =>
        readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
          e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
        )
      const files = walk(dist)
        .filter((f) => !f.endsWith('sw.js') && !f.endsWith('.woff'))
        .sort()
      const hash = createHash('sha256')
      for (const f of files) hash.update(f).update(readFileSync(f))
      const urls = files.map((f) => '/' + relative(dist, f).split('\\').join('/'))
      const source = readFileSync('src/sw.template.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__FILES__', JSON.stringify(urls))
      writeFileSync(join(dist, 'sw.js'), source)
    },
  }
}

export default defineConfig({
  plugins: [react(), serviceWorker()],
  test: { include: ['src/**/*.test.ts'] },
} as Parameters<typeof defineConfig>[0])
