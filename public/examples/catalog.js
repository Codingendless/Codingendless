
export const exampleNames = [
  "折页","像素尺","回声","随记","光点","云栈","小岛","分镜","字匣","墨径",
  "橙钟","立方","碎片","日格","林间","片刻","像本","寻路","纸风","轻邮",
  "序列","栖台","胶卷","向量","拾音","漂流","知屋","短句","候鸟","间隔",
  "风标","目次","落款","长弧","观星","时差","岩层","星图","手札","叠影",
  "青果","调色","针脚","云迹","北窗","纸舟","微光","月相","留白","稻田",
  "映格","弦外","折线","梧桐","像素集","晴雨","糯米","浅读"
];

const colors = [
  ["#d7bd83","#263732"], ["#a3b997","#243b34"], ["#36383a","#efd9b5"], ["#c38162","#fbebcf"],
  ["#eed2a3","#453f2f"], ["#506375","#f2e2c3"], ["#ab9982","#283d32"], ["#843f35","#ffe0aa"],
  ["#bac4c3","#293b42"], ["#334c42","#ead39d"], ["#cd955d","#302927"], ["#8f9dad","#182e3a"],
  ["#413e4b","#e6d8c6"], ["#d5ddab","#304936"], ["#768767","#f3e6bc"], ["#c09c94","#402b36"],
  ["#ddc6a4","#383f34"], ["#4e5966","#ead3ae"], ["#dcb491","#504034"], ["#303c50","#e8d6c0"],
  ["#b1a1b3","#403242"], ["#497065","#eedea5"], ["#e0bb74","#3f352a"], ["#48627a","#f2dfc4"],
  ["#b88162","#2c2c27"], ["#a7af8e","#293932"], ["#3d4538","#f4d7a0"], ["#cdc7b6","#263e37"],
  ["#a96352","#fff0d2"], ["#6a7e87","#f0e1c7"], ["#383b39","#f2ce80"], ["#899975","#273d33"],
  ["#dbbb9c","#40302b"], ["#a6b4bb","#273743"], ["#66586d","#f7dbc4"], ["#c09969","#2d3228"],
  ["#62544a","#eed2ae"], ["#79989a","#213a3d"], ["#dfd0af","#354037"], ["#a86a51","#f9e2bc"]
];

const symbols = [
  "M16 9h14l7 7v22H16z M30 9v9h7 M22 25h9 M22 31h9",
  "M9 33 32 10l8 8-23 23z M24 19l4 4 M18 25l4 4 M30 13l4 4",
  "M9 24h5l4-8 5 16 5-22 5 20 4-6h3",
  "M12 13h20v22H12z M18 10v27 M23 19h5 M23 25h5 M34 31l7-7",
  "M24 8v32 M8 24h32 M13 13l22 22 M35 13 13 35",
  "M24 9 40 18 24 27 8 18z M8 25l16 9 16-9 M8 32l16 9 16-9",
  "M9 33c4-1 6-4 9-4s5 3 8 3 8-3 13-3 M12 26l10-13 9 13 M26 16l10 10",
  "M10 13h28v22H10z M18 13v22 M30 13v22 M10 19h8 M30 19h8 M10 29h8 M30 29h8",
  "M11 35 22 12h5l10 23 M16 27h16 M23 12h3",
  "M14 36c0-19 13-29 21-23 6 5-3 13-12 13h-5 M18 26l12 10",
  "M24 12a12 12 0 1 0 0 24 12 12 0 1 0 0-24 M24 17v7l5 3",
  "M24 10 36 17v14l-12 7-12-7V17z M12 17l12 7 12-7 M24 24v14",
  "M11 12h11v11H11z M27 26h11v11H27z M27 12h11 M11 32h11",
  "M14 13h20v22H14z M14 20h20 M20 10v7 M28 10v7 M19 26h3 M26 26h3 M19 30h3 M26 30h3",
  "M24 10 14 26h5l-8 9h26l-8-9h5z M24 35v5",
  "M13 32h22 M18 27a6 6 0 0 1 12 0 M24 11v5 M12 17l3 3 M36 17l-3 3",
  "M11 13h26v22H11z M13 31l8-8 5 4 4-6 6 6 M30 19h.05",
  "M9 33c11 4 11-13 19-11s4 12 11 11 M15 16l4-5 4 5 M19 12v8",
  "M12 34 36 12 29 36l-6-8-11-3 24-13 M23 28l-2 8",
  "M10 16h28v17H10z M10 16l14 11 14-11",
  "M11 33h25 M15 28h21 M20 23h16 M25 18h11 M30 13h6",
  "M12 35h24 M17 35V17l7-5 7 5v18 M21 35V24h6v11",
  "M24 10a14 14 0 1 0 0 28 14 14 0 1 0 0-28 M24 10v28 M11 24h26 M14 15l20 18",
  "M14 34 34 14 M23 14h11v11 M14 23v11h11",
  "M11 19v10 M17 14v20 M24 9v30 M31 14v20 M37 19v10",
  "M10 18c9-9 18 9 28 0 M10 25c9-9 18 9 28 0 M10 32c9-9 18 9 28 0",
  "M9 25 24 12l15 13 M14 23v13h20V23 M21 36v-8h6v8",
  "M13 17h22v13H24l-7 6v-6h-4z M19 23h10",
  "M8 24c6-8 13-6 16 2 3-8 10-10 16-2",
  "M12 12h24 M12 36h24 M16 12v5l8 7-8 7v5 M32 12v5l-8 7 8 7v5",
  "M13 36V12 M13 13l23 4-23 8 M20 36h-7",
  "M15 12h19v25H15z M20 17h9 M20 23h9 M20 29h6",
  "M14 29h20l3 8H11z M18 29v-6l3-2v-6a3 3 0 0 1 6 0v6l3 2v6",
  "M10 35c8 0 9-20 18-20h10 M31 9l7 6-7 6",
  "M24 10v12 M18 16h12 M34 23v10 M29 28h10 M13 25v9 M9 29h8",
  "M24 12a12 12 0 1 0 0 24 12 12 0 0 0 12-12 M24 18v7l6 3 M32 15l4 4 4-4",
  "M9 24 24 12l15 12-15 12z M15 24l9-7 9 7-9 7z",
  "M11 30 18 14l10 5 8 15-25-4z M18 14l18 20 M11 30l17-11",
  "M14 12h17l4 4v20H14z M19 19h11 M19 25h11 M19 31h7",
  "M11 13h18v18H11z M19 19h18v17H19z",
  "M12 27c0-8 6-14 13-14s11 5 11 12c0 9-6 13-11 13-6 0-13-4-13-11z M25 18l6-8",
  "M24 11a13 13 0 1 0 0 26c4 0 3-5 5-7 3-2 8-1 8-6 0-7-6-13-13-13z M17 24h.1 M22 18h.1 M29 20h.1",
  "M12 33c6 3 7-6 9-11s8-9 15-8 M31 11l5 3-2 5 M20 26l7 7",
  "M11 27a7 7 0 0 1 6-7 8 8 0 0 1 15-1 6 6 0 0 1-1 12H16a5 5 0 0 1-5-4z M18 36h12",
  "M13 12h22v24H13z M24 12v24 M13 24h22",
  "M8 24h32L29 35H18z M24 11v13 M24 11l10 12H14z",
  "M24 11v26 M11 24h26 M15 15l18 18 M15 33l18-18 M24 7h.1 M24 41h.1",
  "M27 12a12 12 0 1 0 9 18c-12 3-18-6-9-18z",
  "M12 20v-8h8 M28 12h8v8 M36 28v8h-8 M20 36h-8v-8",
  "M24 39V13 M24 19c-6-1-9-4-10-8 M24 25c7-1 10-4 11-8 M24 32c-7-1-11-4-12-8",
  "M11 14h26v20H11z M12 26l8-6 7 7 5-3 5 4",
  "M13 18c5-8 17-8 22 0 4 7-3 12-11 20-8-8-15-13-11-20z",
  "M11 33l11-15 7 8 8-12 M11 33h.1 M37 14h.1",
  "M24 11v25 M12 18l12 10 12-10 M16 13l8 6 8-6 M18 37h12",
  "M13 13h9v9h-9z M26 13h9v9h-9z M13 26h9v9h-9z M26 26h9v9h-9z",
  "M18 23a7 7 0 1 1 11-6 M12 27c2-5 9-7 15-2 6-4 12 1 9 6H13z M20 35l-2 4 M29 35l-2 4",
  "M11 23c0-7 7-11 13-11s13 4 13 11c0 10-8 14-13 14s-13-4-13-14z M19 22h.1 M29 22h.1 M21 27c2 2 4 2 6 0",
  "M12 16c5-3 9-3 12 0 3-3 7-3 12 0v19c-5-3-9-3-12 0-3-3-7-3-12 0z M24 16v19"
];

const featured = [
  { index: 13, page: "product.html?id=13", host: "rige", colors: ["#cbe2a6", "#213b2c"] },
  { index: 3, page: "notes.html", host: "suiji", colors: ["#c88158", "#fff6da"], screenshot: "notes-home.png" },
  { index: 41, page: "palette.html", host: "tiao-se", colors: ["#f5b5cd", "#602548"] },
  { index: 24, page: "sound.html", host: "shiyin", colors: ["#183547", "#88f3dd"] },
  { index: 10, page: "timer.html", host: "orange", colors: ["#ff7138", "#fff8e9"], screenshot: "timer-home.png" },
  { index: 54, page: "pixels.html", host: "pixels", colors: ["#5751cc", "#fff9df"] }
];

export function exampleLogo(index) {
  const el = document.createElement("span");
  el.className = "mark";
  el.setAttribute("aria-hidden", "true");
  const colorIndex = index + Math.floor(index / colors.length) * 7;
  const [background, ink] = featured.find(item => item.index === index)?.colors ?? colors[colorIndex % colors.length];
  el.style.setProperty("--tile", background);
  el.style.setProperty("--glyph", ink);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 108;
  el.append(canvas);
  const g = canvas.getContext("2d");
  g.scale(108 / 61, 108 / 61);
  g.translate(6.5, 6.5);
  g.strokeStyle = ink;
  g.lineWidth = index % 6 === 1 ? 3.6 : 3.1;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.stroke(new Path2D(symbols[index]));
  return el;
}


function makeExample(index) {
  const feature = featured.find(item => item.index === index);
  return {
    name: exampleNames[index],
    exampleIndex: index,
    type: feature?.screenshot ? "app" : "web",
    url: "./examples/" + (feature?.page ?? "product.html?id=" + index),
    exampleAddress: (feature?.host ?? "product-" + (index + 1)) + ".example",
    ...(feature?.screenshot && { previewImage: "./assets/examples/" + feature.screenshot })
  };
}

export const starterProducts = featured.map(item => makeExample(item.index));
export const exampleProducts = [...new Set([13, 3, ...exampleNames.keys()])].map(makeExample);
