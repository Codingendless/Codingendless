import { cp, lstat, mkdtemp, rename, rm, stat, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { products } from "../public/products.js";
import { TOTAL_SLOTS } from "../public/reveal-order.js";

const workspace = fileURLToPath(new URL("../", import.meta.url));
const source = join(workspace, "public");
const output = join(workspace, "dist");
const site = new URL("https://codingendless.com/");
if (!Array.isArray(products) || products.length > TOTAL_SLOTS) {
  throw new Error("public/products.js must list up to " + TOTAL_SLOTS + " product slots.");
}
const published = products.map(product => product?.published === false ? null : product);
const uploadedAssets = new Set();
for (const product of published) {
  for (const value of [product?.logo, product?.previewImage, product?.miniProgramCode]) {
    if (typeof value !== "string") continue;
    const url = URL.parse(value, site);
    if (url?.origin === site.origin && url.pathname.startsWith("/assets/products/")) {
      uploadedAssets.add(url.pathname.slice(1));
    }
  }
}

function shouldPublish(file) {
  const path = relative(source, file).split(sep).join("/");
  return path !== "examples" && !path.startsWith("examples/")
    && path !== "assets/examples" && !path.startsWith("assets/examples/")
    && path !== "assets/portrait.png"
    && (!path.startsWith("assets/products/") || uploadedAssets.has(path));
}

function productUrl(value, field) {
  if (typeof value === "string" && value.trim()) {
    try {
      const url = new URL(value.trim(), site);
      if (url.protocol === "https:" || url.protocol === "http:") return url;
    } catch {
      // Report malformed URLs with the corresponding product slot and field.
    }
  }
  throw new Error(field + " must be an HTTP(S) URL or a path relative to the homepage.");
}

async function validateAsset(value, field) {
  const url = productUrl(value, field);
  if (url.origin !== site.origin) return;

  const file = resolve(source, "." + decodeURIComponent(url.pathname));
  const path = relative(source, file);
  const insidePublic = path && path !== ".." && !path.startsWith(".." + sep) && !isAbsolute(path);
  if (!insidePublic || !shouldPublish(file) || !(await stat(file).catch(() => null))?.isFile()) {
    throw new Error(field + " cannot be found in the production site: " + value);
  }
}

for (const [index, product] of published.entries()) {
  if (product === null) continue;
  const field = "public/products.js, slot " + (index + 1);
  if (typeof product?.name !== "string" || !product.name.trim()) {
    throw new Error(field + " requires a product name.");
  }
  if (product.type !== "web" && product.type !== "app") {
    throw new Error(field + " type must be web or app.");
  }
  // A product without a public domain opens its local preview instead.
  if (product.url !== "") productUrl(product.url, field + " url");
  await validateAsset(product.logo, field + " logo");
  if (!product.url || product.type === "app" || product.previewImage !== undefined) {
    await validateAsset(product.previewImage, field + " previewImage");
  }
  if (product.miniProgramCode !== undefined) {
    await validateAsset(product.miniProgramCode, field + " miniProgramCode");
  }
  if (product.previewUrl !== undefined) productUrl(product.previewUrl, field + " previewUrl");
}

const outputInfo = await lstat(output).catch(error => {
  if (error.code !== "ENOENT") throw error;
});
if (outputInfo && (!outputInfo.isDirectory() || outputInfo.isSymbolicLink())) {
  throw new Error("The build destination must be a regular dist directory.");
}

const work = await mkdtemp(join(workspace, ".build-"));
if (!/^\.build-[^\\/]+$/.test(relative(workspace, work))) {
  throw new Error("The temporary build directory is outside the workspace.");
}
const next = join(work, "next");
const previous = join(work, "previous");
let preserveBackup = false;

try {
  await cp(source, next, { recursive: true, filter: shouldPublish });
  await writeFile(join(next, "products.js"), "export const products = " + JSON.stringify(published, null, 2) + ";\n");
  await writeFile(join(next, "product-feed.js"), [
    'export { products } from "./products.js";',
    "export const exampleLogo = undefined;",
    ""
  ].join("\n"));

  if (outputInfo) await rename(output, previous);
  try {
    await rename(next, output);
  } catch (error) {
    if (outputInfo) {
      try {
        await rename(previous, output);
      } catch (restoreError) {
        preserveBackup = true;
        throw new AggregateError([error, restoreError], "The previous build is backed up at " + previous);
      }
    }
    throw error;
  }
} finally {
  if (!preserveBackup) await rm(work, { recursive: true, force: true });
}

console.log("Built dist/ (" + published.filter(Boolean).length + "/" + TOTAL_SLOTS + " products).");
