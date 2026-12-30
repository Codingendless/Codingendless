async function openGraphImage(slot) {
  try {
    const response = await fetch("./api/preview?slot=" + slot, { signal: AbortSignal.timeout(3600) });
    if (!response.ok) return;
    const { image } = await response.json();
    if (typeof image === "string" && /^https?:\/\//i.test(image)) return image;
  } catch {
    // Static hosts and unreachable sites still have the uploaded screenshot and the page itself.
  }
}

function loadImage(src, altText) {
  return new Promise(resolve => {
    const image = new Image();
    image.alt = altText;
    image.referrerPolicy = "no-referrer";
    const timeout = setTimeout(() => {
      image.removeAttribute("src");
      resolve();
    }, 3500);
    image.onload = image.onerror = event => {
      clearTimeout(timeout);
      resolve(event.type === "load" ? image : undefined);
    };
    image.src = src;
  });
}

// Card width is computed after media selection and can also change during a resize.
const frameSizes = new ResizeObserver(entries => {
  for (const { target, contentRect } of entries) {
    const frame = target.querySelector("iframe");
    if (frame) frame.style.transform = "scale(" + contentRect.width / frame.width + ")";
  }
});

export async function showWebsitePreview(container, name, slot, screenshot, destination, labels = {}) {
  const previewAlt = labels.previewAlt ?? name + "预览";
  const homepageTitle = labels.homepageTitle ?? name + "首页";
  // Each preview owns its own element. A late response cannot overwrite a newer card.
  frameSizes.unobserve(container);
  const view = document.createElement("div");
  view.className = "website-preview";
  view.setAttribute("aria-busy", "true");
  container.replaceChildren(view);

  const shared = slot ? await openGraphImage(slot) : undefined;
  for (const src of [shared, screenshot]) {
    if (!view.isConnected) return false;
    if (!src) continue;
    const image = await loadImage(src, previewAlt);
    if (image) {
      if (!view.isConnected) return false;
      view.replaceChildren(image);
      view.removeAttribute("aria-busy");
      return true;
    }
  }

  if (!view.isConnected) return false;
  const frame = document.createElement("iframe");
  frame.src = destination.href;
  frame.title = homepageTitle;
  frame.width = 720;
  frame.height = 440;
  frame.tabIndex = -1;
  frame.referrerPolicy = "no-referrer";
  if (destination.origin !== location.origin) {
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
  }
  const frameReady = new Promise(resolve => {
    const timeout = setTimeout(() => resolve(true), 4000);
    const done = () => {
      clearTimeout(timeout);
      resolve(view.isConnected);
    };
    frame.addEventListener("load", done, { once: true });
    frame.addEventListener("error", done, { once: true });
  });
  view.replaceChildren(frame);
  view.removeAttribute("aria-busy");
  frameSizes.observe(container);
  return frameReady;
}
