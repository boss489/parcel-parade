import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import { appIcon } from './scripts/app-icon.ts'

const base = '/parcel-parade/'
const sha = (data: string | Buffer) => createHash('sha256').update(data).digest('hex')

export default defineConfig({
  base,
  server: { host: '127.0.0.1', port: 5201, strictPort: true },
  preview: { host: '127.0.0.1', port: 5201, strictPort: true },
  plugins: [
    {
      name: 'parcel-offline',
      apply: 'build',
      generateBundle() {
        for (const size of [192, 512] as const)
          this.emitFile({ type: 'asset', fileName: `parcel-${size}.png`, source: appIcon(size) })
      },
      writeBundle({ dir }, bundle) {
        // Hash the final bytes, including the unversioned public files and worker logic.
        const files = [
          ...Object.keys(bundle),
          'manifest.webmanifest',
          'sound/post.mp3',
          'sound/parcelloop.mp3',
        ]
        const hashes = Object.fromEntries(
          files.sort().map((path) => [path, sha(readFileSync(join(dir!, path)))]),
        )
        const worker = readFileSync('src/sw.js', 'utf8')
        const version = sha(JSON.stringify({ base, hashes, worker }))
        const release = JSON.stringify({ base, version, hashes })
        writeFileSync(join(dir!, 'sw.js'), `const release = ${release}\n${worker}`)
      },
    },
  ],
})
