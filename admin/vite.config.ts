import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

const vide = fileURLToPath(new URL('./src/vide/index.ts', import.meta.url))

// base './' : l'espace admin peut être servi depuis n'importe quel dossier (ex. /admin/ du serveur).
export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: { alias: { html2canvas: vide, dompurify: vide, canvg: vide } },
  // La police Inter (environ 130 Ko) est intégrée au CSS : l'aperçu tient en un seul fichier.
  build: { assetsInlineLimit: 200_000, rollupOptions: { output: { inlineDynamicImports: true } } },
})
