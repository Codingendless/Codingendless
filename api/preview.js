import { products } from "../public/products.js";
import { servePreview } from "../scripts/preview-api.mjs";

export default function handler(request, response) {
  return servePreview(request, response, products);
}
