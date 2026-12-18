import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { fetchOpenGraph } from "./open-graph.mjs";
import { createPreviewHandler } from "./preview-api.mjs";

const preview = createPreviewHandler(url => fetchOpenGraph(url, { localProxy: true }));

export async function serveSite(request, response, root, pathname) {
  if (pathname !== "/api/preview") return serveStatic(request, response, root, pathname);

  // The local editor can rebuild the catalog without restarting the preview server.
  const file = join(root, "products.js");
  try {
    const { mtimeMs } = await stat(file);
    const { products } = await import(pathToFileURL(file).href + "?revision=" + mtimeMs);
    await preview(request, response, products);
  } catch {
    response.writeHead(503, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    response.end("{}");
  }
}

const types = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon"
};

export async function serveStatic(request, response, root, pathname) {
  const fail = (status, message) => {
    response.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
    response.end(message);
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    fail(405, "Method not allowed");
    return;
  }

  let file;
  let info;
  try {
    file = resolve(root, "." + decodeURIComponent(pathname));
    const fromRoot = relative(root, file);
    if (fromRoot === ".." || fromRoot.startsWith(".." + sep) || isAbsolute(fromRoot)) {
      fail(403, "Forbidden");
      return;
    }
    info = await stat(file);
    if (info.isDirectory()) {
      file = join(file, "index.html");
      info = await stat(file);
    }
    if (!info.isFile()) {
      fail(404, "Not found");
      return;
    }
  } catch {
    fail(404, "Not found");
    return;
  }

  response.writeHead(200, {
    "Content-Type": types[extname(file).toLowerCase()] ?? "application/octet-stream",
    "Content-Length": info.size,
    "X-Content-Type-Options": "nosniff"
  });
  if (request.method === "HEAD") {
    response.end();
  } else {
    const stream = createReadStream(file);
    stream.on("error", () => response.destroy());
    stream.pipe(response);
  }
}
