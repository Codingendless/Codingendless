import { TOTAL_SLOTS } from "../public/reveal-order.js";
import { fetchOpenGraph } from "./open-graph.mjs";

export const MAX_CACHED_URLS = TOTAL_SLOTS * 2;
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

export function previewTarget(method, requestUrl, products) {
  if (method !== "GET") return { status: 405 };
  const slots = URL.parse(requestUrl, "http://localhost")?.searchParams.getAll("slot");
  if (slots?.length !== 1 || !/^[1-9]\d{0,2}$/.test(slots[0]) || Number(slots[0]) > TOTAL_SLOTS) {
    return { status: 400 };
  }
  // Use the original catalog index so unpublished slots do not shift anyone else's URL.
  const url = websiteUrl(products[Number(slots[0]) - 1]);
  return url ? { status: 200, url } : { status: 404 };
}

export function previewHeaders(status) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  };
  if (status === 405) headers.Allow = "GET";
  return headers;
}

export async function loadPreviewResult(readOpenGraph, url) {
  try {
    const { image } = await readOpenGraph(url);
    return image ? { body: { image }, ttl: IMAGE_TTL } : { body: {}, ttl: EMPTY_TTL };
  } catch {
    return { body: {}, ttl: ERROR_TTL };
  }
}

function json(response, status, body = {}) {
  response.writeHead(status, previewHeaders(status));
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
      const { body, ttl } = await loadPreviewResult(readOpenGraph, url);
      entry.expires = now() + ttl;
      return body;
    })();
    cache.set(url, entry);
    return entry.result;
  }

  return async function servePreview(request, response, products) {
    const { status, url } = previewTarget(request.method, request.url, products);
    return json(response, status, url ? await getPreview(url) : undefined);
  };
}

export const servePreview = createPreviewHandler();
