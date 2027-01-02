import { products as catalog } from "../../public/products.js";
import { fetchOpenGraphOnPages } from "../../scripts/open-graph.mjs";
import {
  loadPreviewResult,
  MAX_CACHED_URLS,
  previewHeaders,
  previewTarget
} from "../../scripts/preview-api.mjs";

export function createPagesPreviewHandler({
  products = catalog,
  readOpenGraph = fetchOpenGraphOnPages,
  now = Date.now
} = {}) {
  // Cache completed JSON data only. Worker I/O is bound to the request that started it.
  const cache = new Map();

  return async function pagesPreview({ request }) {
    const { status, url } = previewTarget(request.method, request.url, products);
    if (!url) return Response.json({}, { status, headers: previewHeaders(status) });

    const cached = cache.get(url);
    if (cached && cached.expires > now()) {
      return Response.json(cached.body, { status, headers: previewHeaders(status) });
    }

    const { body, ttl } = await loadPreviewResult(readOpenGraph, url);
    cache.delete(url);
    if (cache.size >= MAX_CACHED_URLS) cache.delete(cache.keys().next().value);
    cache.set(url, { body, expires: now() + ttl });
    return Response.json(body, { status, headers: previewHeaders(status) });
  };
}

export const onRequest = createPagesPreviewHandler();
