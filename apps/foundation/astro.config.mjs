import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import node from '@astrojs/node';

export default defineConfig({
  site: 'https://wadeh.in',
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  devToolbar: {
    enabled: false,
  },
  integrations: [
    react(),
    sitemap(),
  ],
  vite: {
    plugins: [tailwindcss()],
    envDir: '../../',
  },
  image: {
    remotePatterns: [
      { protocol: 'https', hostname: 'api.wadeh.in' },
    ],
  },
});
