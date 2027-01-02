import {
  LANG_STORAGE_KEY,
  messages,
  platformLabel,
  productDescription,
  productName,
  resolveLocale
} from "./i18n.js";
import { buildOrbitOrder, shouldPauseOrbit, stopIndexToPhase } from "./orbit-loop.js";
import { exampleLogo, products } from "./product-feed.js";
import { GRID_SIZE, TOTAL_SLOTS, revealOrder } from "./reveal-order.js";
import { shuffled } from "./random.js";
import { createSky } from "./sky.js";
import { createSound } from "./sound.js";
import { showWebsitePreview } from "./website-preview.js";

const wall = document.querySelector("#wall");
const frame = document.querySelector("#frame");
const landscape = document.querySelector(".landscape");
const sheen = document.querySelector(".frame-sheen");
const lantern = document.querySelector(".lantern");
const preview = document.querySelector("#preview");
const previewInner = preview.querySelector(".preview-inner");
const media = preview.querySelector(".preview-media");
const progress = document.querySelector(".progress");
const catalog = document.querySelector("#catalog");
const detail = document.querySelector("#product-detail");
const replay = document.querySelector("#replay");
const artwork = document.querySelector("#artwork");
const langToggle = document.querySelector("#lang-toggle");
const soundToggle = document.querySelector("#sound-toggle");
const lettersLink = document.querySelector("#letters-link");
const catalogOpenButton = document.querySelector("#catalog-open");
const brandLink = document.querySelector(".brand");
const metaDescription = document.querySelector('meta[name="description"]');
const headingText = document.querySelector("#project-title .heading-text");
const headingSubtitle = document.querySelector(".heading p");
const isStarterDemo = new URLSearchParams(location.search).get("demo") === "starter";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const pointerPreview = matchMedia("(min-width: 701px) and (hover: hover) and (pointer: fine)");
const keyboardPreview = matchMedia("(min-width: 701px)");

const sound = createSound();

function readStoredLang() {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function writeStoredLang(value) {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, value);
  } catch {
    // Ignore storage quota or privacy mode errors.
  }
}

let lang = resolveLocale({
  search: location.search,
  stored: readStoredLang(),
  languages: navigator.languages?.length ? navigator.languages : [navigator.language].filter(Boolean)
});
let activePreviewData = null;
let activeDetailData = null;

function t() {
  return messages[lang];
}

let activeLink;
let openTimer;
let closeTimer;
let swapTimer;
let mediaClearTimer;
let previewOpen = false;
let previewSource = null;
let manualTileHover = false;
let manualPreviewHover = false;
let manualFocus = false;
let revealing = false;
let orbitResumeTimer;
let orbitLoadTimer;
let orbitPaused = true;
let previewLoadToken = 0;
const ORBIT_DWELL_SECONDS = 3.8;
const ORBIT_LOAD_TIMEOUT_MS = 5500;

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

function previewMessage(message, container = media) {
  const text = document.createElement("p");
  text.className = "preview-message";
  text.textContent = message;
  container.replaceChildren(text);
}

function waitForImage(image, timeoutMs = 4500) {
  if (image.complete) return Promise.resolve(true);
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(true), timeoutMs);
    const done = () => {
      clearTimeout(timer);
      resolve(true);
    };
    image.addEventListener("load", done, { once: true });
    image.addEventListener("error", done, { once: true });
  });
}

function showPreviewImage(container, product, src) {
  const name = productName(product, lang);
  const copy = t();
  const image = new Image();
  image.alt = copy.previewAlt(name);
  image.addEventListener("error", () => {
    if (container.contains(image)) previewMessage(copy.previewLoadFailed, container);
  }, { once: true });
  const waits = [waitForImage(image)];
  image.src = src;
  container.replaceChildren(image);

  const codeUrl = product.type === "app" && httpUrl(product.miniProgramCode);
  if (!codeUrl) return Promise.all(waits).then(() => true);

  const link = document.createElement("a");
  link.className = "mini-program-code";
  link.href = codeUrl.href;
  link.target = "_blank";
  link.rel = "noopener";
  link.title = copy.miniProgramTitle;
  if (container === media) link.tabIndex = -1;
  const code = new Image();
  code.alt = copy.miniProgramAlt(name);
  code.addEventListener("error", () => link.remove(), { once: true });
  waits.push(waitForImage(code, 2500));
  code.src = codeUrl.href;
  const caption = document.createElement("span");
  caption.textContent = copy.miniProgramCaption;
  link.append(code, caption);
  container.append(link);
  return Promise.all(waits).then(() => true);
}

function updateMiniProgramText(container, product) {
  const link = container.querySelector(".mini-program-code");
  if (!link) return;
  const copy = t();
  link.title = copy.miniProgramTitle;
  const code = link.querySelector("img");
  if (code) code.alt = copy.miniProgramAlt(productName(product, lang));
  const caption = link.querySelector("span");
  if (caption) caption.textContent = copy.miniProgramCaption;
}

function updateOpenLink(card, product, address) {
  const open = card.querySelector(".preview-open");
  const website = product.type === "web" && address;
  open.hidden = !website;
  if (website) {
    open.href = address.href;
    open.setAttribute("aria-label", t().openInNewTab(productName(product, lang)));
  } else {
    open.removeAttribute("href");
    open.removeAttribute("aria-label");
  }
  return website;
}

function showPreviewMedia(card, product, address) {
  const container = card.querySelector(".preview-media, .detail-media");
  const website = updateOpenLink(card, product, address);
  const name = productName(product, lang);
  const copy = t();

  const imageUrl = httpUrl(product.previewImage);
  if (website) {
    // The API indexes the catalog, not the randomly assigned cell on the wall.
    const slot = /^https?:\/\//i.test(product.url.trim()) ? products.indexOf(product) + 1 : null;
    const destination = httpUrl(product.previewUrl) ?? address;
    return showWebsitePreview(container, name, slot, imageUrl?.href, destination, {
      previewAlt: copy.previewAlt(name),
      homepageTitle: copy.homepageTitle(name)
    });
  }
  if (imageUrl) {
    return showPreviewImage(container, product, imageUrl.href);
  }
  previewMessage(copy.previewMissing, container);
  return Promise.resolve(true);
}

function releaseOrbitLoadHold() {
  clearTimeout(orbitLoadTimer);
  previewLoadToken++;
  sky.setOrbitHolding(false);
}

function closePreview() {
  clearTimeout(openTimer);
  clearTimeout(closeTimer);
  clearTimeout(swapTimer);
  releaseOrbitLoadHold();
  activeLink?.classList.remove("is-active");
  activeLink = undefined;
  activePreviewData = null;
  previewSource = null;
  if (previewOpen) {
    previewOpen = false;
    preview.dataset.open = "false";
    preview.setAttribute("aria-hidden", "true");
    previewInner.classList.remove("is-swapping");
    sky.clearTether();
    clearTimeout(mediaClearTimer);
    mediaClearTimer = setTimeout(() => {
      if (!previewOpen) media.replaceChildren();
    }, 180);
  }
}

function closeSoon() {
  clearTimeout(openTimer);
  clearTimeout(closeTimer);
  closeTimer = setTimeout(closePreview, 400);
}

function positionPreview(glide = false) {
  if (!activeLink) return;

  const viewportWidth = document.documentElement.clientWidth;
  const link = activeLink.getBoundingClientRect();
  if (!keyboardPreview.matches || link.bottom <= 0 || link.top >= innerHeight) {
    if (previewSource === "auto" && !keyboardPreview.matches) {
      if (previewOpen) {
        previewOpen = false;
        preview.dataset.open = "false";
        preview.setAttribute("aria-hidden", "true");
        sky.clearTether();
      }
      return;
    }
    closePreview();
    return;
  }

  const gap = 18;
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
  const clampedLeft = Math.max(padding, Math.min(left, viewportWidth - width - padding));
  const top = Math.max(padding, Math.min(link.top - 11, innerHeight - height - padding));
  const point = Math.max(12, Math.min(height - 18, (link.top + link.bottom) / 2 - top - 4));

  preview.dataset.glide = glide ? "true" : "false";
  preview.classList.toggle("to-left", goLeft);
  preview.style.setProperty("--px", Math.round(clampedLeft) + "px");
  preview.style.setProperty("--py", Math.round(top) + "px");
  preview.style.setProperty("--point", Math.round(point) + "px");

  // Draw a subtle golden constellation sightline from the hovered tile to the preview pointer tip
  const fromX = (link.left + link.right) * 0.5;
  const fromY = (link.top + link.bottom) * 0.5;
  const toX = goLeft ? clampedLeft + width + 4 : clampedLeft - 4;
  const toY = top + point + 4;
  if (hasRoomBesidePortrait || Math.abs(toX - fromX) >= 30) {
    sky.setTether(fromX, fromY, toX, toY, !glide);
  } else {
    sky.clearTether();
  }
}

function platformName(product) {
  return platformLabel(product, lang);
}

function updatePreviewHeader(product, address) {
  preview.querySelector(".preview-title").textContent = productName(product, lang);
  preview.querySelector(".preview-address").textContent = product.exampleAddress ??
    (address ? address.host + (address.pathname === "/" ? "" : address.pathname) : t().clickToViewFull);
  const platform = preview.querySelector(".preview-platform");
  platform.hidden = product.type === "web" && Boolean(address);
  platform.textContent = platformName(product);
}

function updateDetailText(product, address) {
  detail.querySelector("h2").textContent = productName(product, lang);
  detail.querySelector("p").textContent = productDescription(product, lang) || address?.host || t().platformPreview(platformName(product));
}

function openPreview(link, product, address, source = "manual") {
  clearTimeout(openTimer);
  clearTimeout(closeTimer);
  clearTimeout(mediaClearTimer);
  if (detail.open || catalog.open) return Promise.resolve(false);
  if (activeLink === link) {
    previewSource = source;
    if (source === "manual") releaseOrbitLoadHold();
    if (previewOpen) return Promise.resolve(true);
  }

  if (source === "manual") releaseOrbitLoadHold();
  const wasOpen = previewOpen;
  previewSource = source;
  activePreviewData = { product, address };
  activeLink?.classList.remove("is-active");
  activeLink = link;
  activeLink.classList.add("is-active");

  if (wasOpen && !reduced.matches) {
    previewInner.classList.add("is-swapping");
    clearTimeout(swapTimer);
    swapTimer = setTimeout(() => previewInner.classList.remove("is-swapping"), 135);
  }

  preview.classList.toggle("app", product.type === "app" && !product.landscape);
  updatePreviewHeader(product, address);
  preview.querySelector(".preview-brand").replaceChildren(makeLogo(product));
  const mediaLoaded = showPreviewMedia(preview, product, address);

  positionPreview(wasOpen);
  if (!wasOpen) {
    // Force initial coordinate placement before opening transition so the card never flies in from (0,0)
    void preview.offsetWidth;
    previewOpen = true;
    preview.dataset.open = "true";
    preview.setAttribute("aria-hidden", "false");
  }
  return mediaLoaded;
}

function showDetail(product, address) {
  closePreview();
  activeDetailData = { product, address };
  detail.querySelector(".preview-brand").replaceChildren(makeLogo(product));
  updateDetailText(product, address);
  detail.classList.toggle("portrait", product.type === "app" && !product.landscape);
  detail.showModal();
  showPreviewMedia(detail, product, address);
  sound.playUi("open");
  syncSky();
}

function productLink(product, address, onWall = false) {
  const link = document.createElement("a");
  if (address) {
    link.href = address.href;
    if (product.type !== "web") return link;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    if (!onWall) return link;
  } else {
    // Keep a usable image link for open-in-new-tab and modified clicks.
    link.href = product.previewImage;
    link.setAttribute("aria-haspopup", "dialog");
  }

  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    // On touch screens the first tap replaces the hover preview.
    if (address && pointerPreview.matches && event.pointerType !== "touch") return;
    event.preventDefault();
    showDetail(product, address);
  });
  return link;
}

function makeLink(product, address) {
  const link = productLink(product, address, true);
  link.className = "slot lit";
  link.setAttribute("aria-label", productName(product, lang));
  const logo = makeLogo(product);
  link.append(logo);

  link.addEventListener("pointerenter", event => {
    if (!pointerPreview.matches || event.pointerType === "touch") return;
    manualTileHover = true;
    syncOrbitLoop();
    clearTimeout(closeTimer);
    clearTimeout(openTimer);
    sound.playHover(Number(link.dataset.slot));
    if (activeLink === link && previewOpen) {
      previewSource = "manual";
      releaseOrbitLoadHold();
      return;
    }
    // Let the pointer cross other cells on its way to the external link.
    const delay = previewOpen ? 180 : 135;
    openTimer = setTimeout(() => openPreview(link, product, address, "manual"), delay);
  });
  link.addEventListener("pointermove", event => {
    if (!pointerPreview.matches || event.pointerType === "touch" || reduced.matches) return;
    const rect = link.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    logo.style.setProperty("--tx", (nx * 5.5).toFixed(2) + "px");
    logo.style.setProperty("--ty", (ny * 5.5).toFixed(2) + "px");
  }, { passive: true });
  link.addEventListener("pointerleave", event => {
    logo.style.removeProperty("--tx");
    logo.style.removeProperty("--ty");
    if (event.pointerType === "touch") return;
    manualTileHover = false;
    clearTimeout(openTimer);
    const wasManual = previewSource === "manual";
    if (pointerPreview.matches && wasManual && !link.matches(":focus-visible")) closeSoon();
    syncOrbitLoop({ delay: wasManual ? 1100 : 500 });
  });
  link.addEventListener("focus", () => {
    if (link.matches(":focus-visible")) {
      manualFocus = true;
      syncOrbitLoop();
      if (keyboardPreview.matches) openPreview(link, product, address, "manual");
    }
  });
  link.addEventListener("blur", () => {
    manualFocus = false;
    const wasManual = previewSource === "manual";
    if (wasManual) closeSoon();
    syncOrbitLoop({ delay: wasManual ? 1000 : 500 });
  });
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

const unlitTiles = [];
const tiles = document.createDocumentFragment();
for (let slot = 0; slot < TOTAL_SLOTS; slot++) {
  const assignment = assigned.get(slot);
  const column = slot % GRID_SIZE;
  const row = Math.floor(slot / GRID_SIZE);
  const distFromCenter = Math.hypot(column - 4.5, row - 4.5);

  if (assignment) {
    const tile = makeLink(assignment.product, assignment.address);
    tile.dataset.slot = slot;
    tile.style.setProperty("--image-x", column / (GRID_SIZE - 1) * 100 + "%");
    tile.style.setProperty("--image-y", row / (GRID_SIZE - 1) * 100 + "%");
    tile.querySelector(".mark").style.setProperty("--radial-delay", Math.round(distFromCenter * 24) + "ms");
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
    unlitTiles.push({ el: tile, col: column + 0.5, row: row + 0.5, hot: false });
    tiles.append(tile);
  }
}
wall.append(tiles);

progress.setAttribute("aria-valuenow", assigned.size);
const counter = progress.querySelector("b");
const filled = [...assigned.keys()].map(slot => wall.children[slot]);
const orbitItems = buildOrbitOrder([...assigned.keys()], GRID_SIZE).map(slot => {
  const { product, address } = assigned.get(slot);
  return {
    slot,
    col: slot % GRID_SIZE,
    row: Math.floor(slot / GRID_SIZE),
    tile: wall.children[slot],
    product,
    address
  };
});
const sky = createSky(
  document.querySelector(".sky"),
  document.querySelector(".sky-front"),
  wall,
  assigned.size,
  { frame, landscape, sheen, lantern }
);
const root = document.documentElement;
let playing;
let countFrame;
let entrance = [];
const activeRipples = new Set();
let draggingFog = false;

function isOrbitPausedState() {
  return shouldPauseOrbit({
    playing,
    hidden: document.hidden,
    revealing,
    artOnly: wall.inert,
    dialogOpen: detail.open || catalog.open,
    manualTileHover,
    manualPreviewHover,
    manualFocus,
    draggingFog,
    stopCount: orbitItems.length
  });
}

function activateOrbitStop(index, { spark = true } = {}) {
  const item = orbitItems[index];
  if (!item || isOrbitPausedState()) return;
  const bounds = item.tile.getBoundingClientRect();
  const inViewport = bounds.bottom > 0 && bounds.top < innerHeight;

  sky.setOrbitTarget(item.col, item.row, !previewOpen);
  if (spark && inViewport) {
    sky.emitSparks(
      (bounds.left + bounds.right) * 0.5,
      (bounds.top + bounds.bottom) * 0.5,
      6,
      {
        speedMin: 14,
        speedMax: 52,
        cyanChance: 0.32,
        lifeMin: 0.32,
        lifeMax: 0.68,
        sizeMin: 3,
        sizeMax: 8
      }
    );
    sound.playOrbit(item.slot);
  }

  if (keyboardPreview.matches && inViewport) {
    // Hold the orbital comet on this waypoint until the preview content finishes loading,
    // then dwell for ORBIT_DWELL_SECONDS so visitors can actually take in the product.
    clearTimeout(orbitLoadTimer);
    const token = ++previewLoadToken;
    sky.setOrbitHolding(true);
    const finishHold = () => {
      if (token !== previewLoadToken) return;
      clearTimeout(orbitLoadTimer);
      sky.setOrbitHolding(false);
    };
    orbitLoadTimer = setTimeout(finishHold, ORBIT_LOAD_TIMEOUT_MS);
    void openPreview(item.tile, item.product, item.address, "auto").finally(finishHold);
  } else {
    releaseOrbitLoadHold();
    if (previewOpen) closePreview();
    if (activeLink !== item.tile) {
      activeLink?.classList.remove("is-active");
      activeLink = item.tile;
      activeLink.classList.add("is-active");
      previewSource = "auto";
    }
  }
}

function syncOrbitLoop({ delay = 900 } = {}) {
  clearTimeout(orbitResumeTimer);
  if (isOrbitPausedState()) {
    if (!orbitPaused) {
      orbitPaused = true;
      sky.setOrbitPaused(true);
      sky.clearOrbitTarget();
    }
    return;
  }
  if (!orbitPaused) return;

  const resume = () => {
    if (isOrbitPausedState()) return;
    orbitPaused = false;
    sky.setOrbitPaused(false);
    const state = sky.getOrbitState();
    if (state.index < 0) return;

    const currentItem = orbitItems[state.index];
    if (previewSource === "auto" && activeLink === currentItem?.tile) {
      sky.setOrbitTarget(currentItem.col, currentItem.row, true);
      return;
    }
    if (state.hasReported && !previewOpen && state.remainingSeconds >= 0.6) {
      activateOrbitStop(state.index, { spark: false });
    }
  };

  if (delay <= 0) {
    resume();
  } else {
    orbitResumeTimer = setTimeout(resume, delay);
  }
}

const initialOrbitIndex = orbitItems.length ? Math.floor(orbitItems.length * 0.22) : 0;
sky.configureOrbit({
  count: orbitItems.length,
  stepSeconds: ORBIT_DWELL_SECONDS,
  initialPhase: stopIndexToPhase(initialOrbitIndex, orbitItems.length),
  paused: true,
  onStop(index) {
    activateOrbitStop(index, { spark: true });
  }
});

function showProgress(count, ratio = count / TOTAL_SLOTS) {
  const text = String(count);
  if (counter.textContent !== text) counter.textContent = text;
  progress.style.setProperty("--progress", String(Math.max(0, Math.min(1, ratio))));
}

function finishReveal() {
  cancelAnimationFrame(countFrame);
  revealing = false;
  sky.clearMeteors();
  for (const animation of entrance) animation.cancel();
  entrance = [];
  progress.classList.remove("is-complete");
  showProgress(assigned.size);
}

// Choreographed reveal: orbital meteors arc in and ignite each portrait slice on impact.
function reveal(replaying = false) {
  finishReveal();
  if (!playing || !filled.length) {
    syncOrbitLoop({ delay: 0 });
    return;
  }
  revealing = true;
  if (previewSource === "auto") closePreview();
  syncOrbitLoop();

  const bounds = wall.getBoundingClientRect();
  const cellSize = bounds.width / GRID_SIZE;
  const staggerSpan = Math.min(replaying ? 2500 : 820, filled.length * (replaying ? 84 : 32));
  const meteorFlight = 370;
  const order = shuffled(filled);

  for (const [index, tile] of order.entries()) {
    const launchDelay = index / filled.length * staggerSpan;
    const hitDelay = launchDelay + (replaying || bounds.width > 0 ? meteorFlight : 0);
    const slot = Number(tile.dataset.slot);
    const cx = bounds.left + (slot % GRID_SIZE + 0.5) * cellSize;
    const cy = bounds.top + (Math.floor(slot / GRID_SIZE) + 0.5) * cellSize;

    if (bounds.width > 0) {
      sky.launchMeteor(cx, cy, launchDelay, () => {
        sound.playIgnite(index, order.length);
      });
    }

    entrance.push(tile.animate([
      { opacity: 0, transform: "translateY(7%) scale(.84)" },
      { opacity: 1, transform: "translateY(0) scale(1)" }
    ], {
      pseudoElement: "::before",
      delay: hitDelay,
      duration: 500,
      easing: "cubic-bezier(.23, 1, .32, 1)",
      fill: "backwards"
    }));
    entrance.push(tile.querySelector(".mark").animate([
      { scale: ".62", opacity: 0 },
      { scale: "1.14", opacity: 1, offset: .58 },
      { scale: "1", opacity: 1 }
    ], {
      delay: hitDelay + 85,
      duration: 440,
      easing: "cubic-bezier(.23, 1, .32, 1)",
      fill: "backwards"
    }));
    entrance.push(tile.animate([
      { opacity: 0 },
      { opacity: 1, offset: .18 },
      { opacity: 0 }
    ], {
      pseudoElement: "::after",
      delay: hitDelay,
      duration: replaying ? 760 : 540,
      easing: "ease-out"
    }));
  }

  const start = performance.now() + meteorFlight * 0.85;
  const totalDuration = Math.max(250, staggerSpan + 160);
  showProgress(0, 0);

  function count(now) {
    const raw = Math.min(1, Math.max(0, (now - start) / totalDuration));
    const eased = 1 - (1 - raw) ** 1.45;
    const exact = eased * filled.length;
    showProgress(Math.round(exact), exact / TOTAL_SLOTS);
    if (raw < 1) {
      countFrame = requestAnimationFrame(count);
    } else {
      showProgress(assigned.size);
      progress.classList.remove("is-complete");
      void progress.offsetWidth;
      progress.classList.add("is-complete");
      if (replaying) sound.playComplete();
      revealing = false;
      syncOrbitLoop({ delay: 380 });
    }
  }
  countFrame = requestAnimationFrame(count);
}

function syncSky() {
  sky.setRunning(playing && !document.hidden && !catalog.open && !detail.open);
  syncOrbitLoop({ delay: 700 });
}

function setPlaying(enabled) {
  playing = enabled;
  root.classList.toggle("paused", !playing);
  sky.setReducedMotion(!playing);
  replay.hidden = !playing || !assigned.size;
  if (!playing) {
    root.classList.remove("arriving");
    finishReveal();
    if (previewSource === "auto") closePreview();
    for (const wave of activeRipples) wave.cancel();
    activeRipples.clear();
  }
  syncSky();
}

function setArtwork(show) {
  closePreview();
  finishReveal();
  wall.inert = show;
  root.classList.toggle("art-only", show);
  artwork.querySelector("span").textContent = show ? t().showIcons : t().hideIcons;
  syncOrbitLoop({ delay: 500 });
}

// --- Magnetic star-dots & drag-through-fog wave physics ---
function clearMagneticDots() {
  for (const item of unlitTiles) {
    if (!item.hot) continue;
    item.hot = false;
    item.el.style.removeProperty("--mx");
    item.el.style.removeProperty("--my");
    item.el.style.removeProperty("--mrot");
    item.el.style.removeProperty("--mscale");
    item.el.style.removeProperty("--mglow");
  }
}

function updateMagneticDots(clientX, clientY) {
  if (!playing || root.classList.contains("art-only")) return;
  const bounds = wall.getBoundingClientRect();
  if (!bounds.width) return;
  const gx = (clientX - bounds.left) / bounds.width * GRID_SIZE;
  const gy = (clientY - bounds.top) / bounds.height * GRID_SIZE;
  const radius = 2.35;

  for (const item of unlitTiles) {
    const dx = gx - item.col;
    const dy = gy - item.row;
    const dist = Math.hypot(dx, dy);
    if (dist < radius) {
      const p = (1 - dist / radius) ** 2;
      item.hot = true;
      item.el.style.setProperty("--mx", (dx * 3.6 * p).toFixed(2) + "px");
      item.el.style.setProperty("--my", (dy * 3.6 * p).toFixed(2) + "px");
      item.el.style.setProperty("--mrot", (p * 90).toFixed(1) + "deg");
      item.el.style.setProperty("--mscale", (1 + p * 0.95).toFixed(2));
      item.el.style.setProperty("--mglow", (p * 0.88).toFixed(2));
    } else if (item.hot) {
      item.hot = false;
      item.el.style.removeProperty("--mx");
      item.el.style.removeProperty("--my");
      item.el.style.removeProperty("--mrot");
      item.el.style.removeProperty("--mscale");
      item.el.style.removeProperty("--mglow");
    }
  }
}

function pulseCell(tile, delay = 0, peak = 1) {
  const anim = tile.animate([
    { opacity: 0, transform: "scale(.62)" },
    { opacity: peak, transform: "scale(1.04)", offset: .26 },
    { opacity: 0, transform: "scale(.84)" }
  ], { pseudoElement: "::after", duration: 640, delay });
  activeRipples.add(anim);
  anim.addEventListener("finish", () => activeRipples.delete(anim), { once: true });
  anim.addEventListener("cancel", () => activeRipples.delete(anim), { once: true });
}

function triggerFogRipple(clientX, clientY, subtle = false) {
  const bounds = wall.getBoundingClientRect();
  if (!bounds.width) return;
  const localX = (clientX - bounds.left) / bounds.width;
  const localY = (clientY - bounds.top) / bounds.height;
  const gx = localX * GRID_SIZE;
  const gy = localY * GRID_SIZE;

  sky.triggerWave(localX, localY, {
    strength: subtle ? 0.48 : 0.9,
    maxScale: subtle ? 0.3 : 0.58,
    cool: subtle
  });
  sky.emitSparks(clientX, clientY, subtle ? 4 : 13, {
    speedMin: subtle ? 16 : 26,
    speedMax: subtle ? 62 : 108,
    cyanChance: subtle ? 0.45 : 0.3
  });
  sound.playRipple(localX, localY, subtle);

  if (subtle) {
    // Only illuminate the immediate neighboring fog cells during drag to keep it crisp
    for (const item of unlitTiles) {
      const d = Math.hypot(item.col - gx, item.row - gy);
      if (d < 2.2) pulseCell(item.el, d * 45, (1 - d / 2.2) * 0.72);
    }
    return;
  }

  // Cap overlapping full-grid waves cleanly without killing the previous wave's tail
  if (activeRipples.size > 220) {
    let dropped = 0;
    for (const anim of activeRipples) {
      anim.cancel();
      if (++dropped > 80) break;
    }
  }
  for (const item of unlitTiles) {
    const d = Math.hypot(item.col - gx, item.row - gy);
    pulseCell(item.el, d * 58, 1);
  }
}

let lastSparkX = 0;
let lastSparkY = 0;
let lastWaveX = 0;
let lastWaveY = 0;

wall.addEventListener("pointerdown", event => {
  if (!playing || !event.isPrimary || event.button !== 0 || event.target.closest("a")) return;
  triggerFogRipple(event.clientX, event.clientY, false);
  if (event.pointerType !== "touch") {
    draggingFog = true;
    syncOrbitLoop();
    lastSparkX = lastWaveX = event.clientX;
    lastSparkY = lastWaveY = event.clientY;
    try { wall.setPointerCapture(event.pointerId); } catch {}
  }
});

wall.addEventListener("pointermove", event => {
  if (event.pointerType === "touch") return;
  updateMagneticDots(event.clientX, event.clientY);
  if (!draggingFog) return;

  const sparkDist = Math.hypot(event.clientX - lastSparkX, event.clientY - lastSparkY);
  if (sparkDist >= 22) {
    sky.emitSparks(event.clientX, event.clientY, 3, {
      speedMin: 10,
      speedMax: 44,
      inheritVx: (event.clientX - lastSparkX) * 5,
      inheritVy: (event.clientY - lastSparkY) * 5,
      cyanChance: 0.42,
      lifeMin: 0.35,
      lifeMax: 0.75,
      sizeMin: 3,
      sizeMax: 8
    });
    lastSparkX = event.clientX;
    lastSparkY = event.clientY;
  }

  const waveDist = Math.hypot(event.clientX - lastWaveX, event.clientY - lastWaveY);
  if (waveDist >= 76) {
    triggerFogRipple(event.clientX, event.clientY, true);
    lastWaveX = event.clientX;
    lastWaveY = event.clientY;
  }
}, { passive: true });

function stopFogDrag(event) {
  if (!draggingFog) return;
  draggingFog = false;
  if (event && wall.hasPointerCapture?.(event.pointerId)) {
    try { wall.releasePointerCapture(event.pointerId); } catch {}
  }
  syncOrbitLoop({ delay: 900 });
}

wall.addEventListener("pointerup", stopFogDrag);
wall.addEventListener("pointercancel", stopFogDrag);
wall.addEventListener("pointerleave", () => {
  clearMagneticDots();
});

function updateSoundButton(on = soundToggle?.getAttribute("aria-pressed") === "true") {
  if (!soundToggle) return;
  const label = on ? t().soundOn : t().soundOff;
  soundToggle.setAttribute("aria-label", label);
  soundToggle.title = label;
}

function applyLanguage(nextLang, { persist = false } = {}) {
  lang = nextLang === "en" ? "en" : "zh";
  const copy = t();
  root.lang = copy.htmlLang;
  document.title = isStarterDemo ? copy.starterTitle : copy.title;
  metaDescription?.setAttribute("content", copy.metaDescription);

  if (persist) {
    writeStoredLang(lang);
    const params = new URLSearchParams(location.search);
    if (params.has("lang")) {
      params.set("lang", lang);
      const query = params.toString();
      history.replaceState(null, "", location.pathname + (query ? "?" + query : "") + location.hash);
    }
  }

  brandLink?.setAttribute("aria-label", copy.brandAria);
  if (langToggle) {
    langToggle.textContent = copy.langSwitchText;
    langToggle.setAttribute("aria-label", copy.langSwitchLabel);
    langToggle.title = copy.langSwitchLabel;
  }
  updateSoundButton();
  lettersLink.querySelector(".label").textContent = copy.lettersLink;
  lettersLink.setAttribute("aria-label", copy.lettersLinkLabel);
  lettersLink.title = copy.lettersLinkLabel;
  catalogOpenButton.querySelector(".label").textContent = copy.catalogButton;
  catalogOpenButton.setAttribute("aria-label", copy.catalogButton);
  headingText.textContent = copy.headingTitle;
  headingSubtitle.textContent = copy.headingSubtitle;
  wall.setAttribute("aria-label", copy.wallAria);
  replay.querySelector(".label").textContent = copy.replay;
  progress.setAttribute("aria-label", copy.progressAria);
  artwork.querySelector("span").textContent = wall.inert ? copy.showIcons : copy.hideIcons;

  catalog.querySelector("#catalog-title").textContent = copy.catalogTitle;
  catalog.querySelector("button").setAttribute("aria-label", copy.closeCatalog);
  catalog.querySelector(".empty-catalog").textContent = copy.emptyCatalog;
  detail.querySelector("button").setAttribute("aria-label", copy.closePreview);

  for (const [slot, { product }] of assigned.entries()) {
    wall.children[slot].setAttribute("aria-label", productName(product, lang));
  }

  catalog.querySelector("ol").replaceChildren();
  if (catalog.open) populateCatalog();

  if (previewOpen && activePreviewData) {
    const { product, address } = activePreviewData;
    updatePreviewHeader(product, address);
    updateOpenLink(preview, product, address);
    updateMiniProgramText(media, product);
    const img = media.querySelector("img");
    if (img) img.alt = copy.previewAlt(productName(product, lang));
    const iframe = media.querySelector("iframe");
    if (iframe) iframe.title = copy.homepageTitle(productName(product, lang));
    positionPreview(false);
  }

  if (detail.open && activeDetailData) {
    const { product, address } = activeDetailData;
    updateDetailText(product, address);
    updateOpenLink(detail, product, address);
    const detailMedia = detail.querySelector(".detail-media");
    updateMiniProgramText(detailMedia, product);
    const img = detailMedia.querySelector("img");
    if (img) img.alt = copy.previewAlt(productName(product, lang));
    const iframe = detailMedia.querySelector("iframe");
    if (iframe) iframe.title = copy.homepageTitle(productName(product, lang));
  }
}

langToggle?.addEventListener("click", () => {
  sound.playUi("tap");
  applyLanguage(lang === "zh" ? "en" : "zh", { persist: true });
});

// Sound toggle button
soundToggle?.addEventListener("click", () => {
  const on = sound.toggle();
  soundToggle.setAttribute("aria-pressed", String(on));
  updateSoundButton(on);
  soundToggle.querySelector("use").setAttribute("href", on ? "#sound-on" : "#sound-off");
});

document.addEventListener("visibilitychange", syncSky);
reduced.addEventListener("change", () => setPlaying(!reduced.matches));
artwork.hidden = !assigned.size;
artwork.addEventListener("click", () => {
  sound.playUi("tap");
  setArtwork(!wall.inert);
});
replay.addEventListener("click", () => {
  sound.playUi("tap");
  replay.classList.remove("is-spinning");
  void replay.offsetWidth;
  replay.classList.add("is-spinning");
  setTimeout(() => replay.classList.remove("is-spinning"), 520);
  setArtwork(false);
  reveal(true);
});

setPlaying(!reduced.matches);
applyLanguage(lang);
if (playing) root.classList.add("arriving");
reveal();

function populateCatalog() {
  const list = catalog.querySelector("ol");
  const badge = catalog.querySelector(".catalog-count");
  if (badge) badge.textContent = assigned.size + " / " + TOTAL_SLOTS;
  if (list.childElementCount) return;
  catalog.querySelector(".empty-catalog").hidden = assigned.size > 0;
  let rowIndex = 0;
  for (const { product, address, position } of assigned.values()) {
    const item = document.createElement("li");
    item.style.setProperty("--stagger", Math.min(rowIndex++, 8) * 18 + "ms");
    const link = productLink(product, address);
    link.dataset.number = String(position + 1).padStart(2, "0");
    const title = document.createElement("span");
    title.className = "name";
    title.textContent = productName(product, lang);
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
  sound.playUi("open");
  syncSky();
});

for (const dialog of [catalog, detail]) {
  dialog.querySelector("button").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    if (dialog === detail && !detail.open) {
      activeDetailData = null;
      detail.querySelector(".detail-media").replaceChildren();
    }
    sound.playUi("close");
    syncSky();
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}

preview.addEventListener("pointerenter", event => {
  if (event.pointerType === "touch") return;
  manualPreviewHover = true;
  clearTimeout(openTimer);
  clearTimeout(closeTimer);
  syncOrbitLoop();
});
preview.addEventListener("pointerleave", event => {
  if (event.pointerType === "touch") return;
  manualPreviewHover = false;
  const wasManual = previewSource === "manual";
  if (wasManual && !activeLink?.matches(":focus-visible")) closeSoon();
  syncOrbitLoop({ delay: wasManual ? 1100 : 500 });
});
document.addEventListener("pointerleave", () => {
  if (!manualTileHover && !manualPreviewHover) return;
  manualTileHover = false;
  manualPreviewHover = false;
  const wasManual = previewSource === "manual";
  if (wasManual && !activeLink?.matches(":focus-visible")) closeSoon();
  syncOrbitLoop({ delay: wasManual ? 1100 : 500 });
});
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  const wasAuto = previewSource === "auto";
  closePreview();
  if (wasAuto && !orbitPaused) {
    orbitPaused = true;
    sky.setOrbitPaused(true);
    sky.clearOrbitTarget();
    syncOrbitLoop({ delay: 3200 });
  }
});
window.addEventListener("scroll", () => positionPreview(false), { passive: true });
window.addEventListener("resize", () => positionPreview(false));
