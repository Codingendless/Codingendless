const api = "/api/products";
const limit = 100;
const form = document.querySelector("#product-form");
const list = document.querySelector("#products");
const listMessage = document.querySelector("#list-message");
const listStatus = document.querySelector("#list-status");
const formStatus = document.querySelector("#form-status");
const fields = document.querySelector("#form-fields");
const heading = document.querySelector("#editor-title");
const cancel = document.querySelector("#clear-editor");
const quickAdd = document.querySelector("#quick-add");
const save = document.querySelector("#save");
const template = document.querySelector("#product-template");
const logoInput = form.elements.logo;
const screenshotInput = form.elements.previewImage;
const codeInput = form.elements.miniProgramCode;
const removeCode = form.elements.removeMiniProgramCode;
const logoThumbnail = document.querySelector("#logo-thumbnail");
const screenshotThumbnail = document.querySelector("#screenshot-thumbnail");
const codeThumbnail = document.querySelector("#code-thumbnail");
const previewUrls = new Map();

let products = [];
let revision;
let editing;
let busy = false;

function message(element, text, error = false) {
  element.textContent = text;
  element.toggleAttribute("data-error", error);
}

function resolveUrl(value) {
  if (!value) return;
  try {
    const url = new URL(value, location.origin);
    if (url.protocol === "https:" || url.protocol === "http:") return url;
  } catch {
    return;
  }
}

function photoUrl(value) {
  const url = resolveUrl(value);
  if (!url) return;
  if (url.pathname.startsWith("/assets/") &&
      (url.origin === location.origin || url.origin === "https://codingendless.com")) {
    return "/media/" + url.pathname.slice("/assets/".length);
  }
  return url.href;
}

function showThumbnail(holder, source) {
  holder.querySelector("img")?.remove();
  if (!source) return;
  const image = new Image();
  image.alt = "";
  image.addEventListener("error", () => image.remove(), { once: true });
  image.src = source;
  holder.append(image);
}

function displayPhoto(input, holder, value) {
  if (previewUrls.has(input)) {
    URL.revokeObjectURL(previewUrls.get(input));
    previewUrls.delete(input);
  }
  let source = photoUrl(value);
  if (input.files.length) {
    source = URL.createObjectURL(input.files[0]);
    previewUrls.set(input, source);
  }
  showThumbnail(holder, source);
}

function updateScreenshotRequirement() {
  const product = products[editing];
  const isApp = form.elements.type.value === "app";
  const needsPreview = isApp || (!form.elements.url.value.trim() && !product?.retired);
  screenshotInput.required = needsPreview && !product?.previewImage;
}

function updateUploads() {
  const product = products[editing];
  const existingScreenshot = product?.previewImage;
  logoInput.required = !product?.logo;
  updateScreenshotRequirement();
  document.querySelector("#logo-info").textContent = product?.logo
    ? "已上传，未选择新文件时保留当前 Logo。" : "PNG、JPG、WebP，最多 4 MB";
  document.querySelector("#app-info").textContent = existingScreenshot
    ? "未选择新文件时保留当前预览图。" : "App 或未填链接时必传，最多 12 MB。";
  displayPhoto(logoInput, logoThumbnail, product?.logo);
  displayPhoto(screenshotInput, screenshotThumbnail, existingScreenshot);
  const isApp = form.elements.type.value === "app";
  document.querySelector("#code-upload").hidden = !isApp;
  codeInput.disabled = !isApp;
  removeCode.parentElement.hidden = !product?.miniProgramCode;
  removeCode.disabled = !isApp || !product?.miniProgramCode;
  displayPhoto(codeInput, codeThumbnail, removeCode.checked ? null : product?.miniProgramCode);
}

function openEditor(index, focus = false) {
  editing = index;
  form.reset();
  const product = products[index];
  heading.textContent = product ? "编辑产品" : "新增产品";
  cancel.hidden = !product;
  save.textContent = product ? "保存修改" : "保存并上架";
  message(formStatus, "");
  if (product) {
    form.elements.name.value = product.name;
    form.elements.url.value = product.url;
    form.elements.type.value = product.type;
  }
  updateUploads();
  updateControls();
  if (focus) {
    const field = product && !product.url ? form.elements.url : form.elements.name;
    field.focus();
  }
}

function updateControls() {
  const full = products.length >= limit && !products.includes(null);
  fields.disabled = busy || !revision;
  save.disabled = !revision || busy || (editing === undefined && full);
  cancel.disabled = busy;
  quickAdd.disabled = busy || full;
  for (const button of list.querySelectorAll("button")) button.disabled = busy;
  if (!busy && editing === undefined && full) message(formStatus, "100 个格子已分配，可编辑已有产品。");
}

function render() {
  const rows = document.createDocumentFragment();
  let published = 0;

  for (const [index, product] of products.entries()) {
    if (!product) continue;
    const row = template.content.firstElementChild.cloneNode(true);
    const active = product.published !== false;
    const number = index + 1;

    if (active) published++;
    row.toggleAttribute("data-offline", !active);
    row.dataset.slot = number;
    row.querySelector(".slot-index").textContent = String(number).padStart(2, "0");
    row.querySelector(".identity-text strong").textContent = product.name;
    row.querySelector(".row-logo span").textContent = Array.from(product.name)[0];
    showThumbnail(row.querySelector(".row-logo"), photoUrl(product.logo));
    const link = row.querySelector(".identity-text a");
    const destination = resolveUrl(product.url);
    if (destination) {
      link.href = destination.href;
      link.textContent = product.url;
    } else if (product.retired) {
      link.textContent = "已关闭入口";
    } else {
      const fill = document.createElement("button");
      fill.type = "button";
      fill.className = "add-url";
      fill.textContent = "补充链接";
      fill.setAttribute("aria-label", "补充链接 " + product.name);
      fill.addEventListener("click", () => openEditor(index, true));
      link.replaceWith(fill);
    }
    const status = row.querySelector(".publication");
    status.textContent = product.retired ? "已停运" : active ? "已上架" : "已下架";
    status.classList.toggle("on", active);

    const edit = row.querySelector("[data-edit]");
    edit.setAttribute("aria-label", "编辑 " + product.name);
    edit.addEventListener("click", () => openEditor(index, true));
    const publication = row.querySelector("[data-publication]");
    publication.hidden = product.retired && !product.url;
    publication.textContent = active ? "下架" : "重新上架";
    publication.setAttribute("aria-label", publication.textContent + " " + product.name);
    publication.addEventListener("click", async () => {
      const path = api + "/" + number + (active ? "" : "/publish");
      if (await mutate(path, active ? "DELETE" : "POST", undefined, listStatus)) {
        message(listStatus, active ? "已下架，原格已恢复迷雾。" : "已重新上架，原格已点亮。");
        list.querySelector('.product-row[data-slot="' + number + '"] [data-publication]')?.focus();
      }
    });
    rows.append(row);
  }

  document.querySelector("#count").textContent = published;
  const hasProducts = rows.childElementCount > 0;
  listMessage.hidden = hasProducts;
  quickAdd.hidden = !hasProducts;
  document.querySelector(".workspace").classList.toggle("has-products", hasProducts);
  listMessage.textContent = "还没有产品，新增一个就能点亮第一格。";
  list.replaceChildren(rows);
  updateControls();
}

async function mutate(path, method, body, feedback) {
  if (busy || !revision) return false;
  busy = true;
  message(feedback, "正在保存并更新首页…");
  updateControls();
  try {
    const response = await fetch(path, { method, body, headers: { "If-Match": revision } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message);
    revision = response.headers.get("etag");
    products = data.products;
    render();
    return true;
  } catch (error) {
    message(feedback, error.message || "操作失败，请重试。", true);
    return false;
  } finally {
    busy = false;
    updateControls();
  }
}

for (const field of [logoInput, screenshotInput, form.elements.type]) field.addEventListener("change", updateUploads);
codeInput.addEventListener("change", () => {
  if (codeInput.files.length) removeCode.checked = false;
  updateUploads();
});
removeCode.addEventListener("change", () => {
  if (removeCode.checked) codeInput.value = "";
  updateUploads();
});
form.elements.url.addEventListener("input", updateScreenshotRequirement);
cancel.addEventListener("click", () => openEditor(undefined, true));
quickAdd.addEventListener("click", () => openEditor(undefined, true));
form.addEventListener("submit", async event => {
  event.preventDefault();
  const index = editing;
  const success = await mutate(index === undefined ? api : api + "/" + (index + 1),
    index === undefined ? "POST" : "PATCH", new FormData(form), formStatus);
  if (success) {
    openEditor(index);
    message(formStatus, index === undefined ? "已上架，首页已更新。" : "修改已保存，格子位置保持原样。");
  }
});

try {
  const response = await fetch(api);
  const data = await response.json();
  if (!response.ok) throw new Error(data.message);
  revision = response.headers.get("etag");
  products = data.products;
  render();
  openEditor();
} catch {
  listMessage.textContent = "产品读取失败，请刷新页面。";
}
