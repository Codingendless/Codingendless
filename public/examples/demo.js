import { exampleLogo, starterProducts } from "./catalog.js";

const current = starterProducts.find(product => product.name === document.title);
document.querySelector("header strong").prepend(exampleLogo(current.exampleIndex));

const back = document.querySelector("header a");
if (window.self !== window.top) {
  back.hidden = true;
} else if (document.referrer) {
  const from = new URL(document.referrer);
  if (from.origin === location.origin && from.pathname === new URL("../", location.href).pathname) {
    back.href = from.href;
  }
}
