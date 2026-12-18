import assert from "node:assert/strict";
import test from "node:test";
import { fetchOpenGraph, parseOpenGraph } from "../scripts/open-graph.mjs";

const pageUrl = "https://www.example.org/products/current";

test("reads the secure image from common Open Graph meta tag formats", () => {
  const html = `<!doctype html><html><head>
    <!-- <meta property="og:image:secure_url" content="https://ignored.example.org/comment.png"> -->
    <script>const fake = '<meta property="og:image:secure_url" content="https://ignored.example.org/script.png">';</script>
    <meta property=og:image content=/preview.png>
    <META CONTENT='../share.png?crop=large&amp;quality=90' PROPERTY='OG:IMAGE:SECURE_URL' />
    </head><body><meta property="og:image:secure_url" content="https://ignored.example.org/body.png"></body></html>`;
  assert.deepEqual(parseOpenGraph(html, pageUrl), { image: "https://www.example.org/share.png?crop=large&quality=90" });
});

test("resolves an Open Graph image using the page's base URL", () => {
  const html = `<head><base href="https://assets.example.org/products/">
    <meta property="og:image:secure_url" content="javascript:void(0)">
    <meta property="og:image" content="http://192.168.2.8/photo.png">
    <meta name="og:image:url" content="cards/chip.png?a=2&#x26;b=3">
    </head>`;
  assert.deepEqual(parseOpenGraph(html, pageUrl), { image: "https://assets.example.org/products/cards/chip.png?a=2&b=3" });
});

test("returns an empty result when the page has no Open Graph image", () => {
  assert.deepEqual(parseOpenGraph(`<head><meta name=twitter:image content=/social.png></head>`, pageUrl), {});
  assert.deepEqual(parseOpenGraph(`<head></head><body><meta property=og:image content=/body.png>`, pageUrl), {});
});

test("uses the first valid Open Graph image if a site publishes multiple candidates", () => {
  const html = `<meta property="og:image" content="data:image/png,invalid">
    <meta property="og:image" content="/card.png">
    <meta property="og:image" content="/second.png">`;
  assert.deepEqual(parseOpenGraph(html, pageUrl), { image: "https://www.example.org/card.png" });
});

test("rejects non-public targets before opening a connection", async () => {
  for (const url of [
    "file:///etc/passwd", "https://user:pass@example.org", "https://example.org:8080",
    "http://local.test", "http://localhost", "http://2130706433", "http://169.254.169.254",
    "http://100.64.1.2", "http://[::1]", "http://[::ffff:127.0.0.1]", "http://[fd00::1]"
  ]) await assert.rejects(fetchOpenGraph(url), /requires a public HTTP\(S\) URL/);
});
