import assert from "node:assert/strict";

const origin = "https://codingendless.com";
const query = "?lang=zh&verify=1";
const html = (marker, status = 200) => async response => {
  assert.equal(response.status, status);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  assert.ok((await response.text()).includes(marker), "Expected HTML marker is missing");
};
const redirect = target => async response => {
  assert.equal(response.status, 308);
  const location = response.headers.get("location");
  assert.ok(location, "Redirect has no Location header");
  assert.equal(new URL(location, response.url).href, target);
};
const preview = status => async response => {
  assert.equal(response.status, status);
  assert.match(response.headers.get("content-type") ?? "", /^application\/json\b/i);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = await response.json();
  assert.ok(body && typeof body === "object" && !Array.isArray(body), "Expected a JSON object");
  if ("image" in body) {
    assert.equal(status, 200);
    assert.equal(typeof body.image, "string");
    assert.match(body.image, /^https?:\/\//);
  } else {
    assert.deepEqual(body, {});
  }
};

const checks = [
  [origin + "/", html("<title>Codingendless · 百大计划</title>")],
  [origin + "/letters/2026", html("<h1>回礼</h1>")],
  [origin + "/letters/2027", html("<h1>写给 2027 年的你</h1>")],
  [origin + "/letters/2026.html" + query, redirect(origin + "/letters/2026" + query)],
  [origin + "/letters/2027.html" + query, redirect(origin + "/letters/2027" + query)],
  ["https://www.codingendless.com/letters/2026" + query, redirect(origin + "/letters/2026" + query)],
  ["http://codingendless.com/letters/2027" + query, redirect(origin + "/letters/2027" + query)],
  [origin + "/api/preview?slot=0", preview(400)],
  [origin + "/api/preview?slot=1", preview(200)],
  [origin + "/__production_check_missing_page__", html("<title>404 · Codingendless</title>", 404)]
];

let failures = 0;
for (const [url, check] of checks) {
  let response;
  try {
    response = await fetch(url, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(15_000) });
    const ray = response.headers.get("cf-ray");
    console.log(`${response.status} ${url} (cf-ray: ${ray ?? "missing"})`);
    await check(response);
    assert.ok(ray, "Expected Cloudflare cf-ray header");
  } catch (error) {
    failures++;
    // Avoid logging response data even if JSON parsing or an assertion fails.
    const reason = error instanceof assert.AssertionError && typeof error.actual === "object"
      ? "Response did not match expected JSON"
      : error instanceof SyntaxError ? "Response is not valid JSON" : error.message;
    const cause = error.cause?.code;
    console.error(`FAIL ${url}: ${reason}${cause ? ` (${cause})` : ""}`);
  } finally {
    await response?.body?.cancel().catch(() => {});
  }
}

console.log(`${checks.length - failures}/${checks.length} production checks passed`);
if (failures) process.exitCode = 1;
