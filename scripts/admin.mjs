import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { TOTAL_SLOTS } from "../public/reveal-order.js";
import { serveSite, serveStatic } from "./serve-static.mjs";

const run = promisify(execFile);
const workspace = fileURLToPath(new URL("../", import.meta.url));
const catalogFile = join(workspace, "public", "products.js");
const publicAssets = join(workspace, "public", "assets");
const uploads = join(publicAssets, "products");
const port = Number(process.argv[2] ?? 4175);
const origin = "http://127.0.0.1:" + port;
const host = new URL(origin).host;
const imageLimit = { logo: 4 * 1024 ** 2, previewImage: 12 * 1024 ** 2, miniProgramCode: 4 * 1024 ** 2 };
let pendingUpdate = Promise.resolve();

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(response, status, data, revision) {
  const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
  if (revision) headers.ETag = revision;
  response.writeHead(status, headers);
  response.end(JSON.stringify(data));
}

function digest(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function catalog() {
  const source = await readFile(catalogFile, "utf8");
  const hash = digest(source);
  const { products } = await import(pathToFileURL(catalogFile).href + "?revision=" + hash);
  return { source, revision: '"' + hash + '"', products };
}

async function writeAtomically(path, content) {
  const temp = path + "." + randomUUID() + ".tmp";
  try {
    await writeFile(temp, content, { flag: "wx" });
    await rename(temp, path);
  } finally {
    await rm(temp, { force: true });
  }
}

async function readForm(request) {
  const contentType = request.headers["content-type"];
  if (!contentType?.startsWith("multipart/form-data;")) {
    throw new RequestError(415, "请通过产品表单上传资料。");
  }
  const limit = imageLimit.logo + imageLimit.previewImage + imageLimit.miniProgramCode + 65536;
  const tooLarge = "图片太大，Logo 和小程序码各限 4 MB，产品预览图上限 12 MB。";
  if (Number(request.headers["content-length"]) > limit) {
    throw new RequestError(413, tooLarge);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) {
      request.resume();
      throw new RequestError(413, tooLarge);
    }
    chunks.push(chunk);
  }
  try {
    return await new Response(Buffer.concat(chunks), { headers: { "Content-Type": contentType } }).formData();
  } catch {
    throw new RequestError(400, "表单读取失败，请重新选择文件。");
  }
}

function extension(bytes) {
  if (bytes.length >= 24 && bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
      && bytes.subarray(12, 16).toString("ascii") === "IHDR") return "png";
  if (bytes.length >= 8 && bytes.subarray(0, 3).toString("hex") === "ffd8ff"
      && bytes.subarray(-2).toString("hex") === "ffd9") return "jpg";
  if (bytes.length >= 20 && bytes.subarray(0, 4).toString("ascii") === "RIFF"
      && bytes.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
}

async function saveImage(form, field, label, currentPath, created) {
  const file = form.get(field);
  if (!(file instanceof File) || !file.name) {
    if (currentPath) return currentPath;
    if (file instanceof File && !file.name) throw new RequestError(400, "请上传" + label + "。");
    throw new RequestError(400, "缺少" + label + "。");
  }
  if (file.size > imageLimit[field]) {
    throw new RequestError(413, label + "超过 " + imageLimit[field] / 1024 ** 2 + " MB。");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const suffix = extension(bytes);
  if (!suffix) throw new RequestError(400, label + "须是有效的 PNG、JPG 或 WebP。");

  const filename = digest(bytes) + "." + suffix;
  const target = join(uploads, filename);
  await mkdir(uploads, { recursive: true });
  const exists = await stat(target).catch(error => {
    if (error.code !== "ENOENT") throw error;
  });
  if (!exists) {
    await writeAtomically(target, bytes);
    created.push(target);
  }
  return "./assets/products/" + filename;
}

async function readProduct(form, previous, created) {
  const name = String(form.get("name") ?? "").trim();
  const enteredUrl = String(form.get("url") ?? "").trim();
  const type = form.get("type");
  if (!name || name.length > 80) throw new RequestError(400, "请填写 80 字以内的产品名称。");
  const explicit = /^(?:https?:\/\/|\.{1,2}\/|\/)/i.test(enteredUrl) || enteredUrl === previous?.url;
  const bareDomain = /^[a-z\d-]+(?:\.[a-z\d-]+)+(?::\d+)?(?:[/?#]|$)/i.test(enteredUrl)
    && !/\.html?(?:[/?#]|$)/i.test(enteredUrl);
  const url = !explicit && bareDomain ? "https://" + enteredUrl : enteredUrl;
  const parsed = URL.parse(url, "https://codingendless.com/");
  if (url && ((!explicit && !bareDomain) || !parsed || !["https:", "http:"].includes(parsed.protocol))) {
    throw new RequestError(400, "请填写有效网址，站内地址以 / 或 ./ 开头。");
  }
  if (type !== "web" && type !== "app") throw new RequestError(400, "请选择 Web 或 App。");

  const product = { ...previous, name, url, type };
  if (previous?.type !== type) {
    delete product.platform;
    delete product.landscape;
    delete product.previewUrl;
  }
  product.logo = await saveImage(form, "logo", "Logo", product.logo, created);
  if (type === "app" || (!url && !product.retired) || form.get("previewImage")?.name) {
    product.previewImage = await saveImage(form, "previewImage", "产品预览图", product.previewImage, created);
  }
  if (type === "web" || form.get("removeMiniProgramCode") === "on") {
    delete product.miniProgramCode;
  } else if (form.get("miniProgramCode")?.name) {
    product.miniProgramCode = await saveImage(form, "miniProgramCode", "小程序码", product.miniProgramCode, created);
  }
  return product;
}

async function updateCatalog(request, slot, form) {
  const current = await catalog();
  if (request.headers["if-match"] !== current.revision) {
    throw new RequestError(409, "产品清单已更新，请刷新页面后重试。");
  }

  const products = [...current.products];
  const adding = request.method === "POST" && slot === undefined;
  const index = adding ? (products.length < TOTAL_SLOTS ? products.length : products.indexOf(null)) : slot - 1;
  if (adding && index < 0) throw new RequestError(409, "100 个格子已分配。");
  if (!adding && !products[index]) throw new RequestError(404, "这个格子没有产品。");

  const created = [];
  let saved = false;
  try {
    if (adding || request.method === "PATCH") {
      products[index] = await readProduct(form, products[index], created);
    } else {
      const published = request.method !== "DELETE";
      if (published && products[index].retired && !products[index].url) {
        throw new RequestError(400, "已停运的产品需先填写新链接，再重新上架。");
      }
      products[index] = { ...products[index], published };
      if (published) delete products[index].retired;
    }

    const source = "export const products = " + JSON.stringify(products, null, 2) + ";\n";
    await writeAtomically(catalogFile, source);
    saved = true;
    try {
      await run(process.execPath, [join(workspace, "scripts", "build.mjs")], { cwd: workspace });
    } catch (error) {
      console.error(error.stderr || error.message);
      throw new RequestError(500, "生成首页失败，刚才的修改未发布。");
    }
    return { products, revision: '"' + digest(source) + '"' };
  } catch (error) {
    if (saved) await writeAtomically(catalogFile, current.source);
    await Promise.all(created.map(file => rm(file, { force: true })));
    throw error;
  }
}

const server = createServer(async (request, response) => {
  if (request.headers.host !== host) {
    json(response, 403, { message: "请通过本机管理地址访问。" });
    return;
  }

  const { pathname } = new URL(request.url, origin);
  const match = /^\/api\/products(?:\/([1-9]\d?|\d{3}))?(\/publish)?$/.exec(pathname);
  if (!match) {
    if (pathname === "/admin") {
      response.writeHead(302, { Location: "/admin/" }).end();
    } else if (pathname.startsWith("/admin/")) {
      await serveStatic(request, response, join(workspace, "admin"), pathname.slice("/admin".length));
    } else if (pathname.startsWith("/media/")) {
      await serveStatic(request, response, publicAssets, pathname.slice("/media".length));
    } else {
      await serveSite(request, response, join(workspace, "dist"), pathname);
    }
    return;
  }

  try {
    const slot = match[1] === undefined ? undefined : Number(match[1]);
    if (slot !== undefined && (slot < 1 || slot > TOTAL_SLOTS)) throw new RequestError(404, "格子不存在。");
    if (request.method === "GET" && slot === undefined && !match[2]) {
      await pendingUpdate;
      const { products, revision } = await catalog();
      json(response, 200, { products }, revision);
      return;
    }

    const adding = request.method === "POST" && slot === undefined && !match[2];
    const editing = request.method === "PATCH" && slot !== undefined && !match[2];
    const retiring = request.method === "DELETE" && slot !== undefined && !match[2];
    const publishing = request.method === "POST" && slot !== undefined && Boolean(match[2]);
    if (!adding && !editing && !retiring && !publishing) throw new RequestError(405, "此操作不受支持。");
    if (request.headers.origin !== origin) throw new RequestError(403, "请在本机管理页操作。");

    const form = adding || editing ? await readForm(request) : undefined;
    const update = pendingUpdate.then(() => updateCatalog(request, slot, form));
    pendingUpdate = update.catch(() => {});
    const { products, revision } = await update;
    json(response, adding ? 201 : 200, { products }, revision);
  } catch (error) {
    if (!error.status) console.error(error);
    json(response, error.status ?? 500, { message: error.status ? error.message : "保存失败，请重试。" });
  }
});

if (!await stat(join(workspace, "dist", "index.html")).catch(() => null)) {
  try {
    await run(process.execPath, [join(workspace, "scripts", "build.mjs")], { cwd: workspace });
  } catch (error) {
    console.error(error.stderr || error.message);
  }
}

server.listen(port, "127.0.0.1", () => {
  console.log("Codingendless admin at " + origin + "/admin/");
});
