import assert from "node:assert/strict";
import { test } from "node:test";
import { createPagesPreviewHandler, onRequest } from "../functions/api/preview.js";
import { fetchOpenGraphOnPages } from "../scripts/open-graph.mjs";

const product = { type: "web", url: "https://product.example.org/page#section" };
const image = "https://assets.example.org/preview.webp";

const request = (handler, query, method = "GET") => handler({
  request: new Request("https://codingendless.pages.dev/api/preview" + query, { method })
});

test("Pages exposes the preview contract through Web Request and Response", async () => {
  const calls = [];
  const handler = createPagesPreviewHandler({
    products: [null, product, { ...product, published: false }, { ...product, retired: true }, { ...product, type: "app" }],
    readOpenGraph(url) {
      calls.push(url);
      return { image, title: "Excluded metadata" };
    }
  });

  const rejected = await request(onRequest, "?slot=2", "POST");
  assert.equal(rejected.status, 405);
  assert.equal(rejected.headers.get("Allow"), "GET");
  for (const query of ["", "?slot=2&slot=1", "?slot=101"]) {
    assert.equal((await request(handler, query)).status, 400);
  }
  for (const slot of [1, 3, 4, 5]) {
    assert.equal((await request(handler, "?slot=" + slot)).status, 404);
  }
  assert.deepEqual(calls, []);

  const response = await request(handler, "?slot=2&url=https://ignored.example.org/");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Content-Type"), /^application\/json/);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.deepEqual(await response.json(), { image });
  assert.deepEqual(calls, ["https://product.example.org/page"]);
});

test("Pages retries failed previews and caches completed metadata", async () => {
  let calls = 0;
  let time = 0;
  const handler = createPagesPreviewHandler({
    products: [product],
    now: () => time,
    readOpenGraph() {
      if (++calls === 1) throw new Error("Upstream timeout");
      return { image };
    }
  });

  async function previewBody(at) {
    time = at;
    const response = await request(handler, "?slot=1");
    assert.equal(response.status, 200);
    return response.json();
  }

  assert.deepEqual(await previewBody(0), {});
  assert.deepEqual(await previewBody(14_999), {});
  assert.equal(calls, 1);
  assert.deepEqual(await previewBody(15_000), { image });
  assert.deepEqual(await previewBody(314_999), { image });
  assert.equal(calls, 2);
  assert.deepEqual(await previewBody(315_000), { image });
  assert.equal(calls, 3);
});

test("Pages reads HTML after a www redirect and resolves relative preview images", async () => {
  const calls = [];
  const result = await fetchOpenGraphOnPages("https://product.example.org/page", {
    fetchUrl(url, options) {
      assert.equal(options.redirect, "manual");
      calls.push(url.href);
      if (calls.length === 1) return Response.redirect("https://www.product.example.org/page/");
      return new Response('<head><meta property="og:image" content="share.png"></head>', {
        headers: { "Content-Type": "text/html; charset=utf-8" }
      });
    }
  });

  assert.deepEqual(calls, ["https://product.example.org/page", "https://www.product.example.org/page/"]);
  assert.deepEqual(result, { image: "https://www.product.example.org/page/share.png" });
});

test("Pages does not follow a redirect outside the catalog hostname", async () => {
  let calls = 0;
  const result = await fetchOpenGraphOnPages("https://product.example.org/", {
    fetchUrl() {
      calls += 1;
      return Response.redirect("https://other.example.org/redirect");
    }
  });

  assert.deepEqual(result, {});
  assert.equal(calls, 1);
});
