import assert from "node:assert/strict";
import { test } from "node:test";
import vercelHandler from "../api/preview.js";
import { createPreviewHandler } from "../scripts/preview-api.mjs";

const web = { type: "web", url: "https://product.example.org/" };
const image = "https://assets.example.org/preview.webp";

async function request(handler, products, query = "?slot=1", method = "GET") {
  const reply = {};
  await handler({ method, url: "/api/preview" + query }, {
    writeHead(status, headers) {
      Object.assign(reply, { status, headers });
    },
    end(text) {
      reply.body = JSON.parse(text);
    }
  }, products);
  return reply;
}

test("loads the published web product at its original slot and ignores request-supplied destinations", async () => {
  const calls = [];
  const handler = createPreviewHandler(async url => {
    calls.push(url);
    return { image, title: "Extra metadata" };
  });
  const result = await request(handler, [null, { ...web, url: web.url + "#section" }], "?slot=2&url=https://other.example.org");
  assert.equal(result.status, 200);
  assert.equal(result.headers["Cache-Control"], "no-store");
  assert.deepEqual(result.body, { image });
  assert.deepEqual(calls, [web.url]);
});

test("accepts GET with exactly one valid slot number", async () => {
  const calls = [];
  const handler = createPreviewHandler(async url => calls.push(url));
  const denied = await request(handler, [web], "?slot=1", "POST");
  assert.equal(denied.status, 405);
  assert.equal(denied.headers.Allow, "GET");
  for (const query of ["", "?slot=0", "?slot=-1", "?slot=1e0", "?slot=001", "?slot=101", "?slot=1&slot=2"]) {
    assert.equal((await request(handler, [web], query)).status, 400, query);
  }
  assert.deepEqual(calls, []);
  assert.equal((await request(vercelHandler, [], "?slot=0")).status, 400);
});

test("skips unpublished, retired, app, and invalid destinations", async () => {
  const calls = [];
  const handler = createPreviewHandler(async url => calls.push(url));
  const products = [
    undefined, null, { ...web, published: false }, { ...web, retired: true },
    { ...web, type: "app" }, { ...web, url: "" }, { ...web, url: "./relative" },
    { ...web, url: "//product.example.org/" }, { ...web, url: "ftp://product.example.org/" },
    { ...web, url: "https://username@product.example.org/" }, { ...web, url: "https://" }
  ];
  for (const [index] of products.entries()) {
    assert.equal((await request(handler, products, "?slot=" + (index + 1))).status, 404);
  }
  assert.deepEqual(calls, []);
});

test("combines concurrent requests for the same URL and refreshes successful metadata after five minutes", async () => {
  let calls = 0;
  let time = 0;
  const pending = Promise.withResolvers();
  const handler = createPreviewHandler(async () => {
    calls += 1;
    return pending.promise;
  }, () => time);
  const requests = [
    request(handler, [web, web]),
    request(handler, [web, web], "?slot=2")
  ];
  assert.equal(calls, 1);
  pending.resolve({ image });
  for (const reply of await Promise.all(requests)) assert.deepEqual(reply.body, { image });

  time = 299_999;
  await request(handler, [web]);
  assert.equal(calls, 1);
  time += 1;
  await request(handler, [web]);
  assert.equal(calls, 2);
  await request(handler, [{ ...web, url: web.url + "new" }]);
  assert.equal(calls, 3, "a changed URL refreshes before the previous metadata expires");
});

test("retries missing and failed metadata after their respective cache periods", async () => {
  let calls = 0;
  let time = 0;
  const handler = createPreviewHandler(async () => {
    calls += 1;
    if (calls === 1) throw new Error("Request timed out");
    return calls === 2 ? {} : { image };
  }, () => time);
  assert.deepEqual((await request(handler, [web])).body, {});
  time = 14_999;
  await request(handler, [web]);
  assert.equal(calls, 1);

  time = 15_000;
  assert.deepEqual((await request(handler, [web])).body, {});
  time = 74_999;
  await request(handler, [web]);
  assert.equal(calls, 2);

  time = 75_000;
  assert.deepEqual((await request(handler, [web])).body, { image });
  assert.equal(calls, 3);
});

test("limits how many old product addresses remain in memory across catalog edits", async () => {
  let calls = 0;
  const handler = createPreviewHandler(async () => {
    calls += 1;
    return { image };
  }, () => 0);
  await request(handler, [web]);
  for (let index = 1; index <= 200; index += 1) {
    await request(handler, [{ ...web, url: web.url + index }]);
  }
  assert.equal(calls, 201);
  await request(handler, [{ ...web, url: web.url + "200" }]);
  assert.equal(calls, 201);
  await request(handler, [web]);
  assert.equal(calls, 202);
});
