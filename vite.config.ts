import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { host: true },
  build: {
    chunkSizeWarningLimit: 4000,
    // (as letras vão dentro do css: a tela já abre com elas)
    assetsInlineLimit: (arquivo) => (arquivo.endsWith('.woff2') ? true : undefined),
  },
});
