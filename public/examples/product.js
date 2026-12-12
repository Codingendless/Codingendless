import { exampleNames, exampleLogo } from "./catalog.js";

const index = Number(new URLSearchParams(location.search).get("id") ?? 13);
if (index !== 13 && exampleNames[index]) {
  document.title = exampleNames[index];
  const content = document.querySelector("#main");
  content.className = "other";
  const heading = document.createElement("h1");
  heading.textContent = exampleNames[index];
  content.replaceChildren(exampleLogo(index), heading);
}
