import { defineConfig } from 'vite'

export default defineConfig({
  base: '/parcel-parade/',
  server: { host: '127.0.0.1', port: 5201, strictPort: true },
  preview: { host: '127.0.0.1', port: 5201, strictPort: true },
})
