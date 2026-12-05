import {defineConfig} from 'vite';

// `npm run dev` serves the whole project folder. Keep private and non-site files
// out of it (this replaces Vite's default list, so the defaults are repeated).
export default defineConfig({
  server: {
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem,key,p12,pfx,cer,der}',
        '.npmrc',
        '.yarnrc.yml',
        '**/.git/**',
        '**/.vercel/**',
        '**/data/**',
        '*.sqlite*',
        '.receipt-secret',
        '**/output/**',
        '**/research/**',
        '**/tests/**',
        '**/scripts/**',
        '**/studio/**',
        '**/.playwright-cli/**',
        // The browser imports server/catalog.mjs; nothing else in server/ is for the site.
        '**/server/!(catalog.mjs)',
        'instagram-source.json',
        'more-sources.json',
        'asset-manifest.json',
      ],
    },
  },
});
