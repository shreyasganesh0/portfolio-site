// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  // The free Cloudflare Pages URL. Change to your custom domain when you wire one up
  // (and update public/robots.txt + public/_headers to match).
  site: 'https://shreyas-portfolio.pages.dev',
  output: 'static',                  // keep static-first; switch to 'server' only when you add a real backend
  trailingSlash: 'never',
  build: {
    // hashes go in /_astro/, so they can be cached forever
    assets: '_astro',
    inlineStylesheets: 'auto',       // inline small CSS to cut request count
  },
  integrations: [mdx(), sitemap()],
  // For the static path no adapter is needed. If you later switch to `output: 'server'`
  // for SSR on Cloudflare Pages, `npm i @astrojs/cloudflare` and add:
  //   import cloudflare from '@astrojs/cloudflare';
  //   adapter: cloudflare(),
  vite: {
    build: {
      assetsInlineLimit: 4096,       // inline small assets as base64 to cut request count
    },
  },
});
