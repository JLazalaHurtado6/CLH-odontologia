import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo, /api se redirige a la API publicada en la VM.
// Para usar la API de Docker local, cree frontend/.env.local con:
//   API_TARGET=http://localhost
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target =
    env.API_TARGET || 'https://clh-odontologia.northcentralus.cloudapp.azure.com';

  return {
    plugins: [react()],
    base: '/',
    build: {
      outDir: '../front',   // Caddy sirve esta carpeta
      emptyOutDir: true,
    },
    server: {
      proxy: {
        '/api': { target, changeOrigin: true },
      },
    },
  };
});
