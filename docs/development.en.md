# Codingendless Development Guide

[中文](development.md) · **English** · [Back to Profile](../README.en.md) · [Browse Products](products.en.md)

## Local Preview

Node.js 24 is recommended. The project has zero third-party dependencies.

Run `npm run dev` and open http://127.0.0.1:4173/. When the product catalog is empty, 58 demo items are displayed. You can also visit `/?demo=1` to view them.

The [6 starter demos](http://127.0.0.1:4173/?demo=starter) showcase the first six lit tiles. Demo entries are only available during development and are excluded from production builds.

Run `npm run build` to generate the deployable `dist/` directory. Run `npm run preview` to inspect it at http://127.0.0.1:4174/. Each published product reveals one tile. The product catalog lives in `public/products.js`, and icons/screenshots live in `public/assets/products/`.

## Deployment

Cloudflare Pages builds the `main` branch using `npm test && npm run build` and deploys both `dist/` and Pages Functions. Run `npx wrangler@4 pages dev dist` after building to test the Pages runtime locally. See [DEPLOYMENT.md](../.github/DEPLOYMENT.md) for deployment and rollback instructions.

Vercel's automatic Git deployments are disabled via `git.deploymentEnabled` in `vercel.json`. The local admin panel runs only on your machine; commit updated catalog and asset files to GitHub when ready to publish.

## Browsing Project 100

Each product is assigned a unique random cell in the 10×10 portrait grid that stays fixed across reloads. On every visit or when clicking **Replay**, shipped products light up in a fresh random order. The **Catalog** keeps launch order.

Click the mist to trigger ripples. Use **Hide icons** to admire the revealed portrait by itself. When the system requests reduced motion, the page stays still by default.

On desktop, hover a product tile to preview it; on touch devices, tap a tile. The external-link icon in the top-right corner of the card opens the product site in a new tab.

Website preview cards load in this order: **Open Graph image → uploaded screenshot → embedded iframe**. Missing, broken, or timed-out assets fall through to the next option. The iframe uses `previewUrl` (or `url` if omitted). Apps and products without a public URL always use uploaded images.

Local dev, built preview, the admin homepage, and Cloudflare Pages expose `GET /api/preview?slot=1` (1-indexed by catalog order) for published web products. Open Graph images are cached for 5 minutes, missing results for 1 minute, and errors retry after 15 seconds. Pages follows redirects only on the same host or its www variant. Static-only hosting without `/api/preview` falls straight back to the uploaded screenshot.

The site supports Chinese and English: toggle via the button in the top-right corner (saved to `localStorage`), or force a language with `?lang=zh` / `?lang=en`. Optional English titles and descriptions live in `public/products.js` as `nameEn` and `descriptionEn`.

Orbit trails and starfield are rendered by `public/sky.js`. See [background notes and prompt](nightfall.md).

## Managing Products

Run `npm run admin` and open [the local admin panel](http://127.0.0.1:4175/admin/). Fill in the name and type, and upload a logo. Apps and web products without a URL require a preview image; web products with a URL may include a fallback screenshot. PNG, JPG, and WebP are supported.

For WeChat Mini Programs, select `App` and optionally upload a Mini Program QR code (`miniProgramCode`, up to 4 MB). It appears in the bottom-right corner of both the hover preview and detail dialog.

Saving, unpublishing, or republishing automatically rebuilds `dist/`. Unpublishing returns the tile to mist; editing and republishing keep its original cell.

TornPick retains its slot as a retired record and is excluded from the count and production build.

## Updating the GitHub Profile

Run `npm run profile` to regenerate both Chinese and English [star maps](profile.svg) ([English](profile.en.svg)) and [product indexes](products.md) ([English](products.en.md)) from `public/products.js`. They share the same tile positions as the interactive wall. Commit all four generated files alongside catalog updates.

Featured product copy and links are maintained directly in [README.md](../README.md) and [README.en.md](../README.en.md).
