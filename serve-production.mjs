import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { products } from "./dist/products.js";
import { servePreview } from "./scripts/preview-api.mjs";
import { serveStatic } from "./scripts/serve-static.mjs";

const siteRoot = fileURLToPath(new URL("./dist/", import.meta.url));

createServer(async (request, response) => {
  const url = URL.parse(request.url, "http://localhost");
  if (!url) {
    response.writeHead(400).end("Bad request");
    return;
  }

  try {
    if (url.pathname === "/api/preview") {
      await servePreview(request, response, products);
    } else {
      await serveStatic(request, response, siteRoot, url.pathname);
    }
  } catch (error) {
    console.error(error);
    if (response.headersSent) {
      response.destroy();
    } else {
      response.writeHead(500).end("Internal server error");
    }
  }
}).listen(3000, "0.0.0.0", () => {
  console.log("Codingendless listening on port 3000");
});
