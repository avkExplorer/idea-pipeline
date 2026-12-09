import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { cpSync, existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

let out = 'dist';

export default defineConfig({
  plugins: [
    react(),
    {
      // The platform writes the policy pages next to index.html; they must ship with every build.
      name: 'policy-pages',
      configResolved(config) {
        out = config.build.outDir;
      },
      closeBundle() {
        for (const dir of ['legal', '.well-known']) if (existsSync(dir)) cpSync(dir, `${out}/${dir}`, { recursive: true });
      },
    },
    {
      // Added here, not in index.html: the platform's page check looks for linked files at the repository root.
      name: 'app-icons',
      transformIndexHtml: () => [
        { tag: 'link', attrs: { rel: 'icon', href: '/icons/icon.svg', type: 'image/svg+xml' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' }, injectTo: 'head' },
      ],
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/icon.svg'],
      manifest: {
        name: 'Idea Pipeline',
        short_name: 'Ideas',
        description: 'Track ideas from first spark to a live app.',
        display: 'standalone',
        background_color: '#f4f6fb',
        theme_color: '#1240e0',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        // Real pages and endpoints must not be answered with the app shell.
        navigateFallbackDenylist: [/^\/legal\//, /^\/\.well-known\//, /^\/healthz/, /^\/readyz/],
      },
    }),
  ],
  test: { include: ['src/tests/**/*.test.ts'] },
});
