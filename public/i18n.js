export const LANG_STORAGE_KEY = "codingendless.lang";

export function normalizeLocale(value) {
  if (typeof value !== "string") return undefined;
  const tag = value.trim().toLowerCase();
  if (!tag) return undefined;
  if (tag.startsWith("zh")) return "zh";
  if (tag.startsWith("en")) return "en";
  return undefined;
}

export function resolveLocale({ search = "", stored = "", languages = [] } = {}) {
  const fromQuery = normalizeLocale(new URLSearchParams(search).get("lang"));
  if (fromQuery) return fromQuery;

  const fromStorage = normalizeLocale(stored);
  if (fromStorage) return fromStorage;

  const list = Array.isArray(languages) ? languages : languages ? [languages] : [];
  if (list.length === 0) return "zh";

  for (const entry of list) {
    const match = normalizeLocale(entry);
    if (match) return match;
  }
  return "en";
}

export const messages = {
  zh: {
    htmlLang: "zh-CN",
    title: "Codingendless · 百大计划",
    starterTitle: "六款示例 · Codingendless 百大计划",
    metaDescription: "Codingendless 的百大计划。每上线一个产品，就揭开头像的一格迷雾。",
    brandAria: "Codingendless 首页",
    langSwitchText: "EN",
    langSwitchLabel: "Switch to English",
    soundOn: "关闭星铃音效",
    soundOff: "开启星铃音效",
    lettersLink: "两封来信",
    lettersLinkLabel: "两封来信（中文）",
    catalogButton: "产品目录",
    headingTitle: "百大计划",
    headingSubtitle: "每上线一个产品，就点亮一格头像",
    wallAria: "由产品逐格点亮的头像",
    replay: "重播点亮",
    progressAria: "头像点亮进度",
    hideIcons: "隐藏图标",
    showIcons: "显示图标",
    catalogTitle: "产品目录",
    closeCatalog: "关闭目录",
    emptyCatalog: "第一个产品上线后，会在这里点亮第一格。",
    closePreview: "关闭预览",
    previewAlt: name => `${name}预览`,
    homepageTitle: name => `${name}首页`,
    previewLoadFailed: "预览图暂时无法加载",
    previewMissing: "首页截图待补充",
    miniProgramTitle: "查看小程序码原图",
    miniProgramAlt: name => `${name}小程序码`,
    miniProgramCaption: "微信扫一扫",
    openInNewTab: name => `在新标签页打开${name}`,
    clickToViewFull: "点击查看大图",
    platformPreview: platform => `${platform} 预览`
  },
  en: {
    htmlLang: "en",
    title: "Codingendless · Project 100",
    starterTitle: "6 Starter Demos · Codingendless Project 100",
    metaDescription: "Codingendless's Project 100. Each shipped product clears one tile of mist to reveal a self-portrait.",
    brandAria: "Codingendless Home",
    langSwitchText: "中文",
    langSwitchLabel: "切换到中文",
    soundOn: "Mute chime sound",
    soundOff: "Enable chime sound",
    lettersLink: "Letters",
    lettersLinkLabel: "Letters (in Chinese)",
    catalogButton: "Catalog",
    headingTitle: "Project 100",
    headingSubtitle: "Each shipped product reveals one tile of my portrait",
    wallAria: "Self-portrait revealed tile by tile by shipped products",
    replay: "Replay",
    progressAria: "Portrait reveal progress",
    hideIcons: "Hide icons",
    showIcons: "Show icons",
    catalogTitle: "Product Catalog",
    closeCatalog: "Close catalog",
    emptyCatalog: "Once the first product ships, the first tile will light up here.",
    closePreview: "Close preview",
    previewAlt: name => `${name} preview`,
    homepageTitle: name => `${name} homepage`,
    previewLoadFailed: "Preview image failed to load",
    previewMissing: "Screenshot coming soon",
    miniProgramTitle: "Open full-size Mini Program QR code",
    miniProgramAlt: name => `${name} Mini Program QR code`,
    miniProgramCaption: "Scan in WeChat",
    openInNewTab: name => `Open ${name} in a new tab`,
    clickToViewFull: "Click to view full preview",
    platformPreview: platform => `${platform} preview`
  }
};

const platformEnMap = new Map([
  ["桌面应用", "Desktop"],
  ["微信小程序", "WeChat Mini Program"],
  ["微信小游戏", "WeChat Mini Game"]
]);

export function productName(product, lang = "zh") {
  if (!product) return "";
  return lang === "en" && product.nameEn ? product.nameEn : product.name;
}

export function productDescription(product, lang = "zh") {
  if (!product) return undefined;
  return lang === "en" && product.descriptionEn ? product.descriptionEn : product.description;
}

export function platformLabel(product, lang = "zh") {
  if (!product) return lang === "en" ? "Web" : "Web";
  if (product.platform) {
    return lang === "en" ? (platformEnMap.get(product.platform) ?? product.platform) : product.platform;
  }
  if (product.type === "app" && product.miniProgramCode) {
    return lang === "en" ? "WeChat Mini Program" : "微信小程序";
  }
  return product.type === "app" ? "App" : "Web";
}
