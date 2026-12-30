import assert from "node:assert/strict";
import { test } from "node:test";
import {
  messages,
  normalizeLocale,
  platformLabel,
  productDescription,
  productName,
  resolveLocale
} from "../public/i18n.js";
import { products } from "../public/products.js";

test("normalizes Chinese and English language tags and ignores unknown ones", () => {
  assert.equal(normalizeLocale("zh"), "zh");
  assert.equal(normalizeLocale("zh-CN"), "zh");
  assert.equal(normalizeLocale("ZH-hant"), "zh");
  assert.equal(normalizeLocale("en"), "en");
  assert.equal(normalizeLocale("en-US"), "en");
  assert.equal(normalizeLocale("fr-FR"), undefined);
  assert.equal(normalizeLocale(""), undefined);
  assert.equal(normalizeLocale(null), undefined);
});

test("resolves locale with query > storage > browser languages > fallback priority", () => {
  assert.equal(resolveLocale({ search: "?lang=en", stored: "zh", languages: ["zh-CN"] }), "en");
  assert.equal(resolveLocale({ search: "?lang=zh-CN", stored: "en", languages: ["en-US"] }), "zh");
  assert.equal(resolveLocale({ search: "?lang=fr", stored: "en", languages: ["zh-CN"] }), "en");
  assert.equal(resolveLocale({ search: "", stored: "zh", languages: ["en-US"] }), "zh");
  assert.equal(resolveLocale({ search: "", stored: "", languages: ["en-GB", "zh-CN"] }), "en");
  assert.equal(resolveLocale({ search: "", stored: "", languages: ["zh-TW", "en-US"] }), "zh");
  assert.equal(resolveLocale({ search: "", stored: "", languages: ["ja-JP"] }), "en");
  assert.equal(resolveLocale({ search: "", stored: "", languages: [] }), "zh");
});

test("returns localized product names, descriptions, and platform labels", () => {
  const sample = {
    name: "纯钧 · Chunjun",
    nameEn: "Chunjun",
    type: "app",
    platform: "桌面应用",
    description: "中文说明",
    descriptionEn: "English description"
  };
  assert.equal(productName(sample, "zh"), "纯钧 · Chunjun");
  assert.equal(productName(sample, "en"), "Chunjun");
  assert.equal(productDescription(sample, "zh"), "中文说明");
  assert.equal(productDescription(sample, "en"), "English description");
  assert.equal(platformLabel(sample, "zh"), "桌面应用");
  assert.equal(platformLabel(sample, "en"), "Desktop");
  assert.equal(platformLabel({ type: "app", platform: "微信小程序" }, "en"), "WeChat Mini Program");
  assert.equal(platformLabel({ type: "app", platform: "微信小游戏" }, "en"), "WeChat Mini Game");
  assert.equal(platformLabel({ type: "app", miniProgramCode: "./code.jpg" }, "en"), "WeChat Mini Program");
  assert.equal(platformLabel({ type: "web" }, "en"), "Web");
});

test("ensures every published product with a Chinese description also has descriptionEn", () => {
  for (const product of products) {
    if (!product || product.published === false) continue;
    if (product.description) {
      assert.ok(product.descriptionEn && product.descriptionEn.trim(), `missing descriptionEn for ${product.name}`);
    }
    if (/[\u4e00-\u9fff]/.test(product.name)) {
      assert.ok(product.nameEn && product.nameEn.trim(), `missing nameEn for ${product.name}`);
    }
  }
});

test("defines matching keys across zh and en UI message dictionaries", () => {
  assert.deepEqual(Object.keys(messages.zh).sort(), Object.keys(messages.en).sort());
});
