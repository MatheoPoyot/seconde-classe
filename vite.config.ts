// Deux builds : le client (dist/client, avec un manifeste des fichiers hachés) et le rendu serveur (dist/serveur).
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss()],
  publicDir: false, // public/ est servi par Express sous /static
  resolve: { alias: { '@': fileURLToPath(new URL('./front', import.meta.url)) } },
  build: isSsrBuild
    ? { ssr: true, outDir: 'dist/serveur', emptyOutDir: true, rollupOptions: { input: 'front/entree-serveur.tsx' } }
    : { outDir: 'dist/client', manifest: true, emptyOutDir: true, rollupOptions: { input: 'front/entree-client.tsx' } },
}));
