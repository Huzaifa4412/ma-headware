# MA Headware

Static Vite storefront built with HTML, CSS and JavaScript. Sanity Studio manages the live public catalogue.

Shoppers can save available caps in a local cart, enter delivery details, choose a payment preference and review the order. Checkout opens a WhatsApp draft. The shopper sends it and MA Headware confirms stock, shipping and payment in chat. The static build does not record orders or collect payment. Only product IDs and quantities persist in local storage.

## Open locally

Storefront: http://127.0.0.1:5174

Sanity Studio: [hosted Studio](https://ma-headware.sanity.studio/) · http://127.0.0.1:3333 locally

The storefront and Studio target Sanity project **g139r3fw**, dataset **production**. [Manage the project](https://www.sanity.io/manage/project/g139r3fw).

Sign in to Studio with a Sanity account that has access to the project.

## Commands

Use a current Node 24 LTS runtime. Node **24.15+** is recommended for the current Sanity Studio dependencies; builds and browser checks also passed with the available local Node 24.13 runtime.

    npm install
    npm run dev

In another terminal:

    npm --prefix studio install
    npm run studio

Static build and local preview:

    npm run build
    npm run preview

`npm run build` also runs `scripts/prerender.mjs`, which writes one HTML file per page (home, shop, info pages, and every collection and product in Sanity) with that page's title, description and share image, so WhatsApp, Instagram and Facebook link previews show the right product.

## Hosting (Vercel)

The site is a static build on Vercel (`vercel.json`, `.vercelignore`). Redeploy from this folder after checking the account:

    vercel whoami
    vercel deploy --prod

Studio content changes appear on the site without a redeploy. A product added in Studio gets its own link preview after the next deploy. Any new domain must be added to the Sanity project's CORS origins, or the site falls back to the built-in catalogue.

Checks:

    npm test
    npm run studio:build
    npm --prefix studio run schema:extract

To deploy Studio to Sanity hosting, sign in to a Sanity account with deploy access to the configured project and run:

    cd studio
    npx sanity deploy

## Storefront

- Product and collection pages, galleries, colour variants, search, filtering and sorting.
- Product enquiry links to Instagram and to WhatsApp when configured.
- Manage products, prices, stock, images and store details in Sanity Studio.

## Hosting

Publish the contents of `dist/` on a static host. Use an SPA fallback to `/index.html` for product and collection URLs. Add the deployed origin to Sanity CORS with credentials disabled so the browser can read the live catalogue. No server tokens are needed for the published storefront.

## Catalogue import

    npm run cms:import

To import only the Velvet collection without updating other collections or store settings:

    npm run cms:import -- --collection=velvet

The import uses SKU fields to find existing products and leaves existing merchant edits intact. Ordinary documents use Sanity-generated IDs; only the settings singleton has a fixed ID.

Image provenance: **research/new-collection-assets.json** and **asset-manifest.json**. The raw Instagram snapshots (`research/instagram-*.json`) stay local and are not committed.

## Source evidence

- Account: https://www.instagram.com/ma_headware/
- Suede launch: https://www.instagram.com/ma_headware/p/DgSOKRDIXtB/
- Suede lifestyle photo: https://www.instagram.com/ma_headware/p/DgU0l-goqrU/
- Original four colourways: https://www.instagram.com/ma_headware/p/Df11gPKIhq_/
- Signature lifestyle: https://www.instagram.com/ma_headware/p/Df48ObbIf_I/
- Green hoodie campaign: https://www.instagram.com/ma_headware/p/DfmRlAuCG1s/
- Original Signature pricing: https://www.instagram.com/p/DdZTL8uoj6-/

Design: **research/design-direction.md**.
