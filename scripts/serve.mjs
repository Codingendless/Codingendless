import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { serveStatic } from "./serve-static.mjs";

const serveBuild = process.argv[3] === "dist";
const siteRoot = fileURLToPath(new URL(serveBuild ? "../dist/" : "../public/", import.meta.url));
const port = Number(process.argv[2] ?? 4173);
if (serveBuild && !await stat(join(siteRoot, "index.html")).catch(() => undefined)) {
  console.error("Run npm run build before npm run preview.");
  process.exit(1);
}

createServer((request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  void serveStatic(request, response, siteRoot, pathname);
}).listen(port, "127.0.0.1", () => {
  console.log("Codingendless at http://127.0.0.1:" + port + "/");
});
