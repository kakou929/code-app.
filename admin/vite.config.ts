import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' : l'espace admin peut être servi depuis n'importe quel dossier (ex. /admin/ du serveur).
export default defineConfig({ plugins: [react()], base: './' })
