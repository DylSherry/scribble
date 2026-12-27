import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  test: { include: ['tests/**/*.test.ts'] },
  base: './', // works at any address, including github.io/scribble
  define: { __VERSION__: JSON.stringify(pkg.version) },
  // Add the framework's own plugin, if there is one, at the start of this list.
  plugins: [{
    // Says which version is online. It's left out of the offline files, so it's always fetched fresh.
    name: 'version-file', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: pkg.version }) }); },
  }, VitePWA({
    registerType: 'prompt',
    // Any other file type the app needs offline (svg, webp, json data) must be added here. Don't add version.json.
    workbox: { globPatterns: ['**/*.{js,css,html,woff2,png}'], cleanupOutdatedCaches: true },
    manifest: {
      name: "Scribble", short_name: "Scribble", description: "An ad-free colouring book for iPad and Apple Pencil.", lang: 'en',
      display: 'standalone', start_url: './', scope: './', background_color: '#b81f56', theme_color: '#b81f56',
      icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
    },
  })],
});
