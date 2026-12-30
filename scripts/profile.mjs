import { readFile, writeFile } from "node:fs/promises";
import { platformLabel, productDescription, productName } from "../public/i18n.js";
import { products } from "../public/products.js";
import { GRID_SIZE, TOTAL_SLOTS, revealOrder } from "../public/reveal-order.js";
import { randomStream } from "../public/random.js";

const docs = new URL("../docs/", import.meta.url);
const active = products.flatMap((product, index) =>
  product && product.published !== false ? [{ ...product, slot: revealOrder[index] }] : []
);
const round = Math.round;

// Group the small stars and reflections into paths to keep the SVG light.
function sky(random, density, size) {
  let path = "";
  for (let i = 0; i < density; i++) {
    path += `M${round(random() * 1200)} ${round(random() * 285)}h${size}`;
  }
  return path;
}

function ridge(random, anchors, roughness) {
  const points = [];
  function slope(x, y, x2, y2) {
    if (x2 - x < 5) {
      points.push(`${x},${y}`);
      return;
    }
    const middle = round((x + x2) / 2);
    const level = round((y + y2) / 2 + (random() - .5) * roughness * Math.sqrt(x2 - x));
    slope(x, y, middle, level);
    slope(middle, level, x2, y2);
  }
  for (let i = 1; i < anchors.length; i++) slope(...anchors[i - 1], ...anchors[i]);
  return "M0 292L" + points.join(" ") + " 1200," + anchors.at(-1)[1] + "V292Z";
}

function reflection(random) {
  let d = "";
  for (let i = 0; i < 110; i++) {
    const y = random() * 48;
    const x = 583 + (random() - .5) * (110 + y * 6);
    d += `M${round(x)} ${round(292 + y)}h${round(4 + random() * 44)}`;
  }
  return d;
}

const mark = await readFile(new URL("../public/assets/codingendless.svg", import.meta.url), "utf8");
const logo = mark.slice(mark.indexOf("<defs>"), mark.indexOf("</svg>")).trim().replaceAll("\r\n", "\n");
const lights = active.map(({ slot }, i) => {
  const x = 12 + slot % GRID_SIZE * 24;
  const y = 12 + Math.floor(slot / GRID_SIZE) * 24;
  return `      <use href="#lit" x="${x}" y="${y}" style="animation-delay:-${(i * 1.7 % 5).toFixed(1)}s"/>`;
}).join("\n");

function renderBanner(lang) {
  const random = randomStream(7801);
  const en = lang === "en";
  const title = en ? "Codingendless · Project 100" : "Codingendless · 百大计划";
  const desc = en
    ? `${active.length} of ${TOTAL_SLOTS} stars are lit on a 10×10 grid under the night sky, each representing one shipped product.`
    : `星空下的十乘十方格中，已有 ${active.length} 颗星亮起，每一颗代表一款产品。`;
  const subtitle = en
    ? `    <text x="91" y="216" font-size="23" letter-spacing="3.5" fill="#ebd9b5" font-family="Georgia, 'Times New Roman', serif">PROJECT 100</text>
    <path d="M306 206h46m24 0h46" stroke="#fdcc81" opacity=".72"/>
    <use href="#lit" transform="translate(364 206) scale(.9)"/>`
    : `    <text x="91" y="218" font-size="32" letter-spacing="9" fill="#ebd9b5" font-family="STSong, SimSun, 'Noto Serif CJK SC', serif">百大计划</text>
    <path d="M280 206h58m24 0h58" stroke="#fdcc81" opacity=".72"/>
    <use href="#lit" transform="translate(350 206) scale(.9)"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 340" width="1200" height="340" role="img" aria-labelledby="title desc">
  <title id="title">${title}</title>
  <desc id="desc">${desc}</desc>
  <style>
    .serif { font-family: Georgia, "Times New Roman", serif; fill: #fff0ce }
    @media (prefers-reduced-motion: no-preference) {
      .light { animation: drift 13s linear infinite }
      .light.back { animation-duration: 19s; animation-direction: reverse }
      #chart use { animation: shimmer 5s ease-in-out infinite }
      @keyframes drift { to { stroke-dashoffset: -1000 } }
      @keyframes shimmer { 0%, 100% { opacity: 1 } 45% { opacity: .56 } }
    }
  </style>
  <defs>
    <linearGradient id="night" x2="0" y2="1">
      <stop stop-color="#030b16"/><stop offset=".56" stop-color="#082135"/><stop offset="1" stop-color="#196073"/>
    </linearGradient>
    <radialGradient id="horizon">
      <stop stop-color="#fdd18a"/><stop offset=".13" stop-color="#f3af73" stop-opacity=".75"/>
      <stop offset=".48" stop-color="#417d89" stop-opacity=".66"/><stop offset="1" stop-color="#106683" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="orbit" x2=".2" y2="1">
      <stop stop-color="#42828e"/><stop offset=".23" stop-color="#f8be6c"/><stop offset=".5" stop-color="#ffdc93"/>
      <stop offset=".75" stop-color="#6ddfee"/><stop offset="1" stop-color="#227695"/>
    </linearGradient>
    <linearGradient id="water" x2="0" y2="1">
      <stop stop-color="#205764"/><stop offset="1" stop-color="#041222"/>
    </linearGradient>
    <radialGradient id="halo">
      <stop stop-color="#fff8cd"/><stop offset=".16" stop-color="#fdcb77" stop-opacity=".76"/>
      <stop offset="1" stop-color="#ef862d" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glass">
      <stop stop-color="#153a4d"/><stop offset="1" stop-color="#071b2c"/>
    </radialGradient>
    <filter id="glow" x="-35%" y="-35%" width="170%" height="170%"><feGaussianBlur stdDeviation="5"/></filter>
    <pattern id="cells" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M0 24V0H24" fill="none" stroke="#9bcdca" stroke-opacity=".26"/>
      <path d="M12 10.6 13.4 12 12 13.4 10.6 12Z" fill="#7e9ea4"/>
    </pattern>
    <g id="lit">
      <circle r="14" fill="url(#halo)"/>
      <path fill="#fff0b6" d="M0-10Q.9-.9 8 0Q.9.9 0 10Q-.9.9-8 0Q-.9-.9 0-10"/>
      <circle r="2.5" fill="#fffbe4"/>
    </g>
    <path id="ring" pathLength="1000" d="M-330 0a330 78 0 1 0 660 0a330 78 0 1 0-660 0"/>
    <clipPath id="frame"><rect width="1200" height="340" rx="19"/></clipPath>
  </defs>
  <g clip-path="url(#frame)">
    <rect width="1200" height="340" fill="url(#night)"/>
    <ellipse cx="597" cy="299" rx="720" ry="183" fill="url(#horizon)"/>
    <g stroke-linecap="round" fill="none">
      <path stroke="#accce4" opacity=".46" d="${sky(random, 335, .4)}"/>
      <path stroke="#efdfb3" opacity=".72" stroke-width="1.5" d="${sky(random, 98, .6)}"/>
    </g>
    <g opacity=".78">
      <use href="#lit" transform="translate(86 56) scale(.7)"/>
      <use href="#lit" transform="translate(529 42) scale(.46)"/>
      <use href="#lit" transform="translate(719 88) scale(.9)"/>
      <use href="#lit" transform="translate(1137 54) scale(.58)"/>
      <use href="#lit" transform="translate(298 230) scale(.58)"/>
    </g>
    <path fill="#1a4054" opacity=".78" d="${ridge(random, [[0,184],[104,231],[201,217],[306,239],[405,233],[486,263],[554,255],[637,277],[768,218],[880,241],[1050,202],[1200,144]], 2.7)}"/>
    <path fill="#0c293d" d="${ridge(random, [[0,173],[124,266],[236,250],[344,281],[389,270],[501,289],[644,282],[753,253],[855,277],[961,246],[1100,259],[1200,187]], 2.3)}"/>
    <path fill="#061927" d="${ridge(random, [[0,217],[99,268],[146,260],[244,291],[426,285],[509,292],[610,291],[702,279],[788,288],[919,262],[1041,283],[1200,221]], 1.5)}"/>
    <rect y="292" width="1200" height="48" fill="url(#water)"/>
    <path fill="none" stroke="#fbc371" opacity=".25" d="${reflection(random)}"/>
    <path fill="#051321" d="M0 273Q104 283 263 297L128 303 367 316 276 330 450 340H0ZM1200 263 1002 302 1128 307 916 329 796 340H1200Z"/>
    <g transform="translate(927 168) rotate(-14)" fill="none" stroke="url(#orbit)">
      <use href="#ring" stroke-width="10" opacity=".33" filter="url(#glow)"/>
      <use href="#ring" opacity=".76" stroke-width="1.6"/>
      <use href="#ring" transform="scale(1.04 .94)" opacity=".58"/>
      <use href="#ring" transform="scale(.99 1.13)" opacity=".42"/>
      <use href="#ring" transform="scale(.97 1.04)" opacity=".24"/>
      <use href="#ring" class="light" stroke="#ffedbc" stroke-linecap="round" stroke-dasharray="42 958" stroke-width="2"/>
      <use href="#ring" class="light back" stroke="#84eeff" stroke-dasharray="3 24 1 72" stroke-width="1.6"/>
    </g>
    <use href="#lit" transform="translate(607 248) scale(1.55)"/>
    <g id="chart" transform="translate(807 48)">
      <rect x="-6" y="-6" width="252" height="252" fill="#04131f" stroke="#c9ab6b" stroke-opacity=".7"/>
      <rect width="240" height="240" fill="url(#glass)"/>
      <rect width="240" height="240" fill="url(#cells)" stroke="#a4b398" stroke-width=".7"/>
      <path fill="#ffde99" d="M-6-12l6 6-6 6-6-6zM246-12l6 6-6 6-6-6zM-6 240l6 6-6 6-6-6zM246 240l6 6-6 6-6-6z"/>
${lights}
    </g>
    <g transform="translate(77 87) scale(1.25)">${logo}</g>
    <text class="serif" x="177" y="151" font-size="84" letter-spacing="-3">Codingendless</text>
${subtitle}
    <text class="serif" x="453" y="220" font-size="44">${active.length}<tspan fill="#a4b6bc" font-size="29"> / ${TOTAL_SLOTS}</tspan></text>
  </g>
</svg>
`;
}

// Render a browsable index without requiring a deployed site.
const summary = new Map([
  ["内容标检 · LabelCheck", "在浏览器里检查图片、视频和文本中的 AI 内容标识。"],
  ["幻镜 · Auremuse", "挑一张喜欢的效果图，用自己的照片试试同样的风格。"],
  ["烧词 · BurnToken", "为独立开发者提供可独家买断的产品需求和开发方案。"],
  ["纯钧 · Chunjun", "在本地批量压缩、裁剪图片，转换图片格式。"],
  ["赢赛", "查找创业赛事和扶持政策，核对申请条件和材料。"],
  ["姓氏拼图", "和同姓的人一起，用头像拼出自己的姓。"],
  ["知行 · Foreday", "把人、事和时间串起来，跟进工作和生活里的下一步。"],
  ["ItsMe.now", "用 AI 制作限时展示的互动网页。"],
  ["拾刻家书 · KinLetter", "把家人的声音、照片和回忆编成数字家书。"],
  ["拾刻听劝 · Lavish", "记下冲动花掉的钱，也记下克制住没花的钱。"],
  ["字灵大陆 · Literal Atlas", "从地名的字面翻译出发，探索各省的地理和文化。"],
  ["一枚成就 · PinGrown", "把今天做成的一件小事铸成一枚徽章。"],
  ["龙盾 · Loongdun", "在本地管理账号和密钥，追踪它们的使用关系。"],
  ["领鸡蛋 · VibeBoon", "发现模型额度、云服务和开发工具的限时优惠。"],
  ["星火场 · VibeEmber", "发布新产品，找第一批试用者，交流使用反馈。"],
  ["VibeTrash.lol", "展示、点评用 AI 做出来的翻车作品。"],
  ["xHot", "从热点收集到选题、写稿、审稿和发布。"],
  ["湛卢 · Zhanlu", "在 Windows 上读 PDF、整理页面、识别扫描件。"]
]);

const summaryEn = new Map([
  ["内容标检 · LabelCheck", "Inspect AI-generated content labels in images, videos, and text right in your browser."],
  ["幻镜 · Auremuse", "Pick a visual style you like and try the same look on your own photos."],
  ["烧词 · BurnToken", "Exclusive buyout product ideas and technical blueprints for indie developers."],
  ["纯钧 · Chunjun", "Batch compress, crop, and convert images locally with before-export previews."],
  ["赢赛", "Discover startup competitions and grants, and check eligibility and application materials."],
  ["姓氏拼图", "Team up with people who share your surname to form it together out of avatars."],
  ["知行 · Foreday", "Connect people, tasks, and timelines to track the next step in work and life."],
  ["ItsMe.now", "Create time-limited interactive web pages powered by AI."],
  ["拾刻家书 · KinLetter", "Turn family voices, photos, and memories into digital keepsake letters."],
  ["拾刻听劝 · Lavish", "Track both impulse purchases and the moments you resisted spending."],
  ["字灵大陆 · Literal Atlas", "Explore provincial geography and culture through literal translations of place names."],
  ["一枚成就 · PinGrown", "Mint one small win from today into a collectible badge."],
  ["龙盾 · Loongdun", "Store passwords and API keys locally while tracking where each key is used."],
  ["领鸡蛋 · VibeBoon", "Find limited-time deals on model credits, cloud services, and dev tools."],
  ["星火场 · VibeEmber", "Launch your new product, find early testers, and gather real feedback."],
  ["VibeTrash.lol", "Showcase and roast funny AI-built flops and misfires."],
  ["xHot", "Go from trend monitoring to topic selection, drafting, review, and publishing."],
  ["湛卢 · Zhanlu", "Read PDFs, organize pages, and OCR scanned documents on Windows."]
]);

function link(target) {
  if (/^https?:\/\//i.test(target)) return target;
  return "../public/" + target.replace(/^\.?\//, "");
}

function escape(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replace(/[\r\n]+/g, " ");
}

function row(product, lang) {
  const en = lang === "en";
  const { logo, url, previewImage, miniProgramCode } = product;
  const name = productName(product, lang);
  const icon = `<img src="${escape(link(logo))}" align="center" width="24" alt="">`;
  const title = url ? `<a href="${escape(link(url))}">${escape(name)}</a>` : escape(name);
  const previewText = en ? "Preview" : "预览";
  const codeText = en ? "Mini Program QR" : "小程序码";
  const sep = en ? " · " : "　";
  const preview = previewImage ? `${sep}<a href="${escape(link(previewImage))}">${previewText}</a>` : "";
  const code = miniProgramCode ? `${sep}<a href="${escape(link(miniProgramCode))}">${codeText}</a>` : "";
  const fallbackMap = en ? summaryEn : summary;
  const description = productDescription(product, lang) || fallbackMap.get(product.name) || platformLabel(product, lang);
  return `<p>${icon}　<strong>${title}</strong>${preview}${code}<br>${escape(description)}</p>`;
}

function renderGallery(lang) {
  const en = lang === "en";
  const sections = [
    [en ? "Web" : "网页", active.filter(p => p.type === "web")],
    [en ? "Desktop Apps" : "桌面应用", active.filter(p => p.type === "app" && p.platform === "桌面应用")],
    [en ? "Mini Programs & Other Apps" : "小程序与其他应用", active.filter(p => p.type === "app" && p.platform !== "桌面应用")]
  ];
  const header = en
    ? [
        "# Project 100 · Product Index",
        `**${active.length} / ${TOTAL_SLOTS}** · [中文](products.md) · **English** · [Back to Codingendless](../README.en.md) · [Interactive Wall ↗](https://codingendless.com/?lang=en)`,
        "Click any linked product name to open its website or repository, or view the preview image directly."
      ]
    : [
        "# 百大计划 · 作品目录",
        `**${active.length} / ${TOTAL_SLOTS}** · **中文** · [English](products.en.md) · [返回 Codingendless](../README.md) · [互动产品墙 ↗](https://codingendless.com/?lang=zh)`,
        "点击带链接的作品名打开网站或代码仓库，也可以直接看预览图。"
      ];

  return [
    ...header,
    ...sections.filter(([, items]) => items.length).map(([title, items]) =>
      ["## " + title, ...items.map(item => row(item, lang))].join("\n\n")
    )
  ].join("\n\n") + "\n";
}

await writeFile(new URL("profile.svg", docs), renderBanner("zh"));
await writeFile(new URL("profile.en.svg", docs), renderBanner("en"));
await writeFile(new URL("products.md", docs), renderGallery("zh"));
await writeFile(new URL("products.en.md", docs), renderGallery("en"));
console.log(`Updated bilingual GitHub profile and product index (${active.length}/${TOTAL_SLOTS}).`);
