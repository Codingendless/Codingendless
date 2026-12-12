import { exampleLogo, products } from "./product-feed.js";
import { GRID_SIZE, TOTAL_SLOTS, revealOrder } from "./reveal-order.js";
import { shuffled } from "./random.js";
import { createSky } from "./sky.js";

const wall = document.querySelector("#wall");
const preview = document.querySelector("#preview");
const media = preview.querySelector(".preview-media");
const progress = document.querySelector(".progress");
const catalog = document.querySelector("#catalog");
const detail = document.querySelector("#product-detail");
const replay = document.querySelector("#replay");
const artwork = document.querySelector("#artwork");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const pointerPreview = matchMedia("(min-width: 701px) and (hover: hover) and (pointer: fine)");
const keyboardPreview = matchMedia("(min-width: 701px)");

let activeLink;
let openTimer;
let closeTimer;

function httpUrl(value) {
  if (typeof value !== "string" || !value.trim()) return;
  try {
    const url = new URL(value, document.baseURI);
    if (url.protocol === "http:" || url.protocol === "https:") return url;
  } catch {
    return;
  }
}

function makeLogo(product) {
  if (!product.logo && exampleLogo && Number.isInteger(product.exampleIndex)) {
    return exampleLogo(product.exampleIndex);
  }

  const logo = document.createElement("span");
  logo.className = "mark";
  logo.setAttribute("aria-hidden", "true");
  const fallback = () => {
    logo.classList.add("fallback");
    logo.textContent = Array.from(product.name.trim())[0];
  };
  const source = httpUrl(product.logo);
  if (source) {
    const image = new Image();
    image.alt = "";
    image.addEventListener("error", fallback, { once: true });
    image.src = source.href;
    logo.append(image);
  } else {
    fallback();
  }
  return logo;
}

function previewMessage(message) {
  const text = document.createElement("p");
  text.className = "preview-message";
  text.textContent = message;
  media.replaceChildren(text);
}

function showPreviewMedia(product, address) {
  const imageUrl = httpUrl(product.previewImage);
  if (imageUrl) {
    const image = new Image();
    image.alt = product.name + "预览";
    image.addEventListener("error", () => {
      if (media.contains(image)) previewMessage("首页图片暂时无法加载");
    }, { once: true });
    image.src = imageUrl.href;
    media.replaceChildren(image);
  } else if (product.type === "app") {
    previewMessage("首页截图待补充");
  } else {
    const destination = httpUrl(product.previewUrl) ?? address;
    const frame = document.createElement("iframe");
    frame.src = destination.href;
    frame.title = product.name + "首页";
    frame.tabIndex = -1;
    frame.referrerPolicy = "no-referrer";
    if (destination.origin !== location.origin) {
      frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
    }
    media.replaceChildren(frame);
  }
}

function closePreview() {
  clearTimeout(openTimer);
  clearTimeout(closeTimer);
  activeLink?.classList.remove("is-active");
  activeLink = undefined;
  preview.hidden = true;
  media.replaceChildren();
}

function closeSoon() {
  clearTimeout(openTimer);
  clearTimeout(closeTimer);
  closeTimer = setTimeout(closePreview, 210);
}

function positionPreview() {
  if (!activeLink) return;

  const viewportWidth = document.documentElement.clientWidth;
  const link = activeLink.getBoundingClientRect();
  if (!keyboardPreview.matches || link.bottom <= 0 || link.top >= innerHeight) {
    closePreview();
    return;
  }

  const gap = 16;
  const padding = 12;
  const portrait = wall.getBoundingClientRect();
  const railWidth = Math.min(portrait.left, viewportWidth - portrait.right) - padding - gap;
  const hasRoomBesidePortrait = railWidth >= 292;
  if (hasRoomBesidePortrait) {
    preview.style.setProperty("--preview-limit", railWidth + "px");
  } else {
    preview.style.removeProperty("--preview-limit");
  }
  const width = preview.offsetWidth;
  const height = preview.offsetHeight;
  const goLeft = hasRoomBesidePortrait
    ? (link.left + link.right) / 2 < (portrait.left + portrait.right) / 2
    : link.right + width + gap > viewportWidth - padding;
  const anchor = hasRoomBesidePortrait ? portrait : link;
  const left = goLeft ? anchor.left - width - gap : anchor.right + gap;
  const top = Math.max(padding, Math.min(link.top - 11, innerHeight - height - padding));

  preview.classList.toggle("to-left", goLeft);
  preview.style.left = Math.max(padding, Math.min(left, viewportWidth - width - padding)) + "px";
  preview.style.top = top + "px";
  preview.style.setProperty("--point",
    Math.max(9, Math.min(height - 15, (link.top + link.bottom) / 2 - top - 4)) + "px");

  const frame = media.querySelector("iframe");
  if (frame) frame.style.transform = "scale(" + media.clientWidth / 720 + ")";
}

function platformName(product) {
  return product.platform ?? (product.type === "app" ? "App" : "Web");
}

function openPreview(link, product, address) {
  clearTimeout(openTimer);
  clearTimeout(closeTimer);
  if (activeLink === link || detail.open || catalog.open) return;
  activeLink?.classList.remove("is-active");
  activeLink = link;
  activeLink.classList.add("is-active");

  preview.classList.toggle("app", product.type === "app" && !product.landscape);
  preview.querySelector(".preview-title").textContent = product.name;
  preview.querySelector(".preview-address").textContent = product.exampleAddress ??
    (address ? address.host + (address.pathname === "/" ? "" : address.pathname) : "点击查看大图");
  preview.querySelector(".preview-platform").textContent = platformName(product);
  preview.querySelector(".preview-brand").replaceChildren(makeLogo(product));
  showPreviewMedia(product, address);
  preview.hidden = false;
  positionPreview();
}

function productLink(product, address) {
  const link = document.createElement("a");
  if (address) {
    link.href = address.href;
    return link;
  }

  // Keep a usable image link for open-in-new-tab and modified clicks.
  link.href = product.previewImage;
  link.setAttribute("aria-haspopup", "dialog");
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    closePreview();
    detail.querySelector(".preview-brand").replaceChildren(makeLogo(product));
    detail.querySelector("h2").textContent = product.name;
    detail.querySelector("p").textContent = product.description || platformName(product) + " 预览";
    const image = detail.querySelector(":scope > img");
    image.alt = product.name + "预览";
    image.src = link.href;
    detail.classList.toggle("portrait", product.type === "app" && !product.landscape);
    detail.showModal();
    syncSky();
  });
  return link;
}

function makeLink(product, address) {
  const link = productLink(product, address);
  link.className = "slot lit";
  link.setAttribute("aria-label", product.name);
  link.append(makeLogo(product));

  link.addEventListener("pointerenter", event => {
    if (!pointerPreview.matches || event.pointerType === "touch") return;
    clearTimeout(closeTimer);
    clearTimeout(openTimer);
    openTimer = setTimeout(() => openPreview(link, product, address), 145);
  });
  link.addEventListener("pointerleave", () => {
    if (pointerPreview.matches && !link.matches(":focus-visible")) closeSoon();
  });
  link.addEventListener("focus", () => {
    if (keyboardPreview.matches && link.matches(":focus-visible")) openPreview(link, product, address);
  });
  link.addEventListener("blur", closeSoon);
  return link;
}

const assigned = new Map();
for (const [position, product] of products.slice(0, TOTAL_SLOTS).entries()) {
  const address = httpUrl(product?.url);
  if (!product || product.published === false || typeof product.name !== "string" || !product.name.trim()) continue;
  if (!address && !(product.url === "" && httpUrl(product.previewImage))) continue;
  assigned.set(revealOrder[position], { product, address, position });
}

function setFogEdges(tile, column, row) {
  const isFog = (x, y) => x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE
    && !assigned.has(y * GRID_SIZE + x);
  const left = isFog(column - 1, row);
  const right = isFog(column + 1, row);
  const top = isFog(column, row - 1);
  const bottom = isFog(column, row + 1);
  tile.classList.toggle("fog-left", left);
  tile.classList.toggle("fog-right", right);
  tile.classList.toggle("fog-top", top);
  tile.classList.toggle("fog-bottom", bottom);

  // At an inside corner, continue the two neighboring fades across this tile.
  if (!left && !top && isFog(column - 1, row - 1)) tile.classList.add("fog-top-left");
  if (!right && !top && isFog(column + 1, row - 1)) tile.classList.add("fog-top-right");
  if (!left && !bottom && isFog(column - 1, row + 1)) tile.classList.add("fog-bottom-left");
  if (!right && !bottom && isFog(column + 1, row + 1)) tile.classList.add("fog-bottom-right");
}

const tiles = document.createDocumentFragment();
for (let slot = 0; slot < TOTAL_SLOTS; slot++) {
  const assignment = assigned.get(slot);
  if (assignment) {
    const tile = makeLink(assignment.product, assignment.address);
    const column = slot % GRID_SIZE;
    const row = Math.floor(slot / GRID_SIZE);
    tile.dataset.slot = slot;
    tile.style.setProperty("--image-x", column / (GRID_SIZE - 1) * 100 + "%");
    tile.style.setProperty("--image-y", row / (GRID_SIZE - 1) * 100 + "%");
    // Keep the eyes and smile visible even with all product marks on.
    if (column >= 6) tile.classList.add("mark-right");
    if (row < 4) tile.classList.add("mark-top");
    if (row === 5) tile.classList.add("mark-middle");
    setFogEdges(tile, column, row);
    tiles.append(tile);
  } else {
    const tile = document.createElement("div");
    tile.className = "slot";
    tile.setAttribute("aria-hidden", "true");
    tiles.append(tile);
  }
}
wall.append(tiles);

progress.setAttribute("aria-valuenow", assigned.size);
const counter = progress.querySelector("b");
const filled = [...assigned.keys()].map(slot => wall.children[slot]);
const sky = createSky(document.querySelector(".sky"), wall, assigned.size);
const root = document.documentElement;
let playing;
let countFrame;
let entrance = [];
let ripple = [];

function showCount(count) {
  if (counter.textContent === String(count)) return;
  counter.textContent = count;
  progress.style.setProperty("--completion", count / TOTAL_SLOTS * 100 + "%");
}

function finishReveal() {
  cancelAnimationFrame(countFrame);
  for (const animation of entrance) animation.cancel();
  entrance = [];
  showCount(assigned.size);
}

// Randomize the animation independently of product placement and catalog order.
function reveal(replaying = false) {
  finishReveal();
  if (!playing || !filled.length) return;

  const duration = Math.min(replaying ? 3200 : 1000, filled.length * (replaying ? 90 : 36));
  for (const [index, tile] of shuffled(filled).entries()) {
    const delay = index / filled.length * duration;
    entrance.push(tile.animate([
      { opacity: 0, transform: "translateY(8%) scale(.83)" },
      { opacity: 1, transform: "translateY(0) scale(1)" }
    ], {
      pseudoElement: "::before", delay, duration: 490,
      easing: "cubic-bezier(.23, 1, .32, 1)", fill: "backwards"
    }));
    entrance.push(tile.querySelector(".mark").animate([
      { scale: ".6", opacity: 0 }, { scale: "1.12", opacity: 1, offset: .6 }, { scale: "1" }
    ], { delay: delay + 95, duration: 440, easing: "ease-out", fill: "backwards" }));
    if (replaying) {
      entrance.push(tile.animate([{ opacity: 1 }, { opacity: 0 }], {
        pseudoElement: "::after", delay, duration: 680, easing: "ease-out"
      }));
    }
  }
  const start = performance.now();
  showCount(0);
  function count(now) {
    const visible = Math.min(1, Math.max(0, (now - start) / duration));
    showCount(Math.round(visible * filled.length));
    if (visible < 1) countFrame = requestAnimationFrame(count);
  }
  countFrame = requestAnimationFrame(count);
}

function syncSky() {
  sky.setRunning(playing && !document.hidden && !catalog.open && !detail.open);
}

function setPlaying(enabled) {
  playing = enabled;
  root.classList.toggle("paused", !playing);
  replay.hidden = !playing || !assigned.size;
  if (!playing) {
    root.classList.remove("arriving");
    finishReveal();
    for (const wave of ripple) wave.cancel();
  }
  syncSky();
}

function setArtwork(show) {
  closePreview();
  finishReveal();
  wall.inert = show;
  root.classList.toggle("art-only", show);
  artwork.querySelector("span").textContent = show ? "显示图标" : "隐藏图标";
}

// A tap sends a wave through the fog without revealing unreleased products.
wall.addEventListener("pointerdown", event => {
  if (!playing || !event.isPrimary || event.button !== 0 || event.target.closest("a")) return;
  const bounds = wall.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width * GRID_SIZE;
  const y = (event.clientY - bounds.top) / bounds.height * GRID_SIZE;
  for (const wave of ripple) wave.cancel();
  ripple = [];
  for (const [index, tile] of [...wall.children].entries()) {
    if (assigned.has(index)) continue;
    const d = Math.hypot(index % GRID_SIZE + .5 - x, Math.floor(index / GRID_SIZE) + .5 - y);
    ripple.push(tile.animate([
      { opacity: 0, transform: "scale(.65)" },
      { opacity: 1, transform: "scale(1)", offset: .28 },
      { opacity: 0, transform: "scale(.85)" }
    ], { pseudoElement: "::after", duration: 680, delay: d * 65 }));
  }
});

document.addEventListener("visibilitychange", syncSky);
reduced.addEventListener("change", () => setPlaying(!reduced.matches));
artwork.hidden = !assigned.size;
artwork.addEventListener("click", () => setArtwork(!wall.inert));
replay.addEventListener("click", () => {
  setArtwork(false);
  reveal(true);
});
setPlaying(!reduced.matches);
if (playing) root.classList.add("arriving");
reveal();

function populateCatalog() {
  const list = catalog.querySelector("ol");
  if (list.childElementCount) return;
  catalog.querySelector(".empty-catalog").hidden = assigned.size > 0;
  for (const { product, address, position } of assigned.values()) {
    const item = document.createElement("li");
    const link = productLink(product, address);
    link.dataset.number = String(position + 1).padStart(2, "0");
    const title = document.createElement("span");
    title.className = "name";
    title.textContent = product.name;
    const platform = document.createElement("span");
    platform.className = "preview-platform";
    platform.textContent = platformName(product);
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("aria-hidden", "true");
    const arrow = document.createElementNS(icon.namespaceURI, "use");
    arrow.setAttribute("href", address ? "#arrow" : "#eye");
    icon.append(arrow);
    link.append(makeLogo(product), title, platform, icon);
    item.append(link);
    list.append(item);
  }
}

document.querySelector("#catalog-open").addEventListener("click", () => {
  closePreview();
  populateCatalog();
  catalog.showModal();
  syncSky();
});
for (const dialog of [catalog, detail]) {
  dialog.querySelector("button").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", syncSky);
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}

preview.addEventListener("pointerenter", () => clearTimeout(closeTimer));
preview.addEventListener("pointerleave", () => {
  if (!activeLink?.matches(":focus-visible")) closeSoon();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closePreview();
});
window.addEventListener("scroll", positionPreview, { passive: true });
window.addEventListener("resize", positionPreview);
