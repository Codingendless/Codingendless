import { products as configuredProducts } from "./products.js";
import { exampleLogo, exampleProducts, starterProducts } from "./examples/catalog.js";

const demo = new URLSearchParams(location.search).get("demo");
export const products = demo === "starter" ? starterProducts
  : demo === "1" || configuredProducts.length === 0 ? exampleProducts : configuredProducts;

if (demo === "starter") {
  document.querySelector(".brand").href = "./?demo=starter";
  document.title = "六款示例 · Codingendless 百大计划";
}
export { exampleLogo };
