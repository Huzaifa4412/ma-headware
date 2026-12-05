# MA Headware

Vite + plain HTML, CSS and JavaScript storefront, a Node HTTP checkout service, and a separate Sanity Studio. The storefront has not been migrated to a UI framework.

## Open locally

Storefront: http://127.0.0.1:5174

Sanity Studio: http://127.0.0.1:3333

Private order management: http://127.0.0.1:5174/admin

Sanity project: **ea6r9zge** / dataset **production**. Manage it at https://www.sanity.io/manage/project/ea6r9zge

The Studio requires signing in with the Sanity account that owns this project. The admin password is generated in the ignored **.env.local** file. It is not included in browser code or project packages.

## Commands

Use a current Node 24 LTS runtime. Node **24.15+** is recommended for the current Sanity Studio dependencies; builds and browser checks also passed with the available local Node 24.13 runtime.

    npm install
    npm run dev

In another terminal:

    npm --prefix studio install
    npm run studio

Production:

    npm run build
    npm start

Checks:

    npm test
    npm run studio:build
    npm --prefix studio run schema:extract

## What is implemented

- New Suede Collection, using the original current Instagram photos.
- Original Signature caps in navy, black, brown and green.
- Dedicated product URLs, image galleries, colour variants, quantity selection and Buy it now.
- Shop and collection pages, filtering, sorting, search and a persistent cart.
- Address-based checkout with server-side validation, authoritative prices and delivery charges.
- Price/delivery changes require the customer to review the updated total.
- COD plus manual bank transfer, Easypaisa and JazzCash.
- Durable orders, private receipt pages and retry-safe checkout request IDs.
- Transaction references and JPG/PNG/WebP payment proof uploads.
- Private merchant dashboard to confirm orders, set final delivery charges and verify payments.
- Delivery, privacy, terms and a branded not-found page.

## Details to provide later

Open Sanity Studio → **Products** → **The Suede Cap** to set its price. Until then it shows **Price on request** and cannot be purchased. The imported Signature price is Rs. 1,200, taken from the brand's published collection post; update it in Studio whenever pricing changes.

Open **Store settings & payment accounts** to configure:

- Delivery charge. Blank means it must be confirmed before dispatch; **0 means genuinely free delivery**.
- Bank name, account title and account number/IBAN.
- Easypaisa and JazzCash account titles/numbers.
- Payment instructions, and enabled/disabled payment methods.

Unconfigured transfer methods save an order but ask the customer to wait for verified account details and the final delivery total. They do not invent account numbers, request immediate payment to an unknown account, or automatically mark payments as paid.

## Order storage and hosting

The public Sanity dataset contains products, collections and storefront settings. **Customer addresses, phone numbers and payment receipts are never written to that public dataset.**

Private orders are stored in **data/orders.sqlite**, with payment screenshots in **data/proofs/**. The receipt signing secret is in **data/.receipt-secret**. Keep the entire directory private, persistent and backed up. It is ignored by Git and denied by the development web server.

On a persistent Node host, the local server uses the private SQLite directory described above. The Vercel deployment uses the API function in api/index.mjs and a private Vercel Blob store for order records and proof images.

Persistent Node host configuration:

- HOST=0.0.0.0 when the hosting platform requires it.
- PORT supplied by the platform.
- ORDER_DATA_DIR pointing to a persistent private volume.
- ADMIN_PASSWORD set in the server's secret environment.
- SANITY_PROJECT_ID and SANITY_DATASET matching this project's catalogue.
- A reverse proxy with HTTPS; preserve X-Forwarded-Proto for secure admin cookies.

The Vercel deployment runs in review mode by default and rejects order, payment and admin actions. To enable checkout on a commercial plan, connect the private store and configure BLOB_READ_WRITE_TOKEN, a stable random MA_SIGNING_SECRET, ADMIN_PASSWORD and MA_LIVE_ORDERS=1 in the production environment. Keep the signing secret stable so existing receipt links remain valid. Local SQLite records are not transferred to Blob automatically. Test checkout and receipt access in the hosted environment before accepting real payments.

The server reads the public catalogue directly from Sanity. No write token is needed for checkout. The content import script uses an explicit server-only token or the local authenticated Sanity CLI session, and never copies that token into the application.

## Catalogue import

    npm run cms:import

The import uses SKU fields to find existing products and leaves existing merchant edits intact. Ordinary documents use Sanity-generated IDs; only the settings singleton has a fixed ID.

See **asset-manifest.json** for the available image provenance.

## Source evidence

- Account: https://www.instagram.com/ma_headware/
- Suede launch: https://www.instagram.com/ma_headware/p/DgSOKRDIXtB/
- Suede lifestyle photo: https://www.instagram.com/ma_headware/p/DgU0l-goqrU/
- Original four colourways: https://www.instagram.com/ma_headware/p/Df11gPKIhq_/
- Signature lifestyle: https://www.instagram.com/ma_headware/p/Df48ObbIf_I/
- Green hoodie campaign: https://www.instagram.com/ma_headware/p/DfmRlAuCG1s/
- Original Signature pricing: https://www.instagram.com/p/DdZTL8uoj6-/
