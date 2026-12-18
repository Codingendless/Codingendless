import { TOTAL_SLOTS } from "../public/reveal-order.js";
import { fetchOpenGraph } from "./open-graph.mjs";

const MAX_CACHED_URLS = TOTAL_SLOTS * 2;
const IMAGE_TTL = 5 * 60_000;
const EMPTY_TTL = 60_000;
const ERROR_TTL = 15_000;

function websiteUrl(product) {
  if (product?.type !== "web" || product.published === false || product.retired) return;
  const value = typeof product.url === "string" && product.url.trim();
  if (!value || !/^https?:\/\//i.test(value)) return;
  const url = URL.parse(value);
  if (!url || url.username || url.password) return;
  url.hash = "";
  return url.href;
}

function json(response, status, body = {}) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  };
  if (status === 405) headers.Allow = "GET";
  response.writeHead(status, headers);
  response.end(JSON.stringify(body));
}

export function createPreviewHandler(readOpenGraph = fetchOpenGraph, now = Date.now) {
  const cache = new Map();

  function getPreview(url) {
    const cached = cache.get(url);
    if (cached && cached.expires > now()) return cached.result;

    cache.delete(url);
    if (cache.size >= MAX_CACHED_URLS) cache.delete(cache.keys().next().value);

    const entry = { expires: Infinity };
    entry.result = (async () => {
      try {
        const { image } = await readOpenGraph(url);
        entry.expires = now() + (image ? IMAGE_TTL : EMPTY_TTL);
        return image ? { image } : {};
      } catch {
        entry.expires = now() + ERROR_TTL;
        return {};
      }
    })();
    cache.set(url, entry);
    return entry.result;
  }

  return async function servePreview(request, response, products) {
    if (request.method !== "GET") return json(response, 405);

    const requestUrl = URL.parse(request.url, "http://localhost");
    const slots = requestUrl?.searchParams.getAll("slot");
    if (slots?.length !== 1 || !/^[1-9]\d{0,2}$/.test(slots[0]) || Number(slots[0]) > TOTAL_SLOTS) {
      return json(response, 400);
    }

    // Use the original catalog index so unpublished slots do not shift anyone else's URL.
    const url = websiteUrl(products[Number(slots[0]) - 1]);
    if (!url) return json(response, 404);

    return json(response, 200, await getPreview(url));
  };
}

export const servePreview = createPreviewHandler();
