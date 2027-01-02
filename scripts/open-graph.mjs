import { lookup } from "node:dns";
import { get as getHttp } from "node:http";
import { get as getHttps } from "node:https";
import { BlockList, isIP } from "node:net";

const MAX_HTML_BYTES = 256 * 1024;
const MAX_REDIRECTS = 3;
const REQUEST_TIMEOUT = 3000;
const HTML_CONTENT = /^(?:text\/html|application\/xhtml\+xml)(?:\s*;|$)/i;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

const nonPublic = new BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 3]
]) nonPublic.addSubnet(address, prefix, "ipv4");
for (const [address, prefix] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]]) {
  nonPublic.addSubnet(address, prefix, "ipv6");
}
const ipv6Unicast = new BlockList();
ipv6Unicast.addSubnet("2000::", 3, "ipv6");
const proxyAddresses = new BlockList();
proxyAddresses.addSubnet("198.18.0.0", 15, "ipv4");
proxyAddresses.addSubnet("2001:2::", 48, "ipv6");

function isPublicAddress(address, family) {
  if (family === 4) return !nonPublic.check(address, "ipv4");
  return ipv6Unicast.check(address, "ipv6") && !nonPublic.check(address, "ipv6");
}

function publicUrl(value, base) {
  if (typeof value !== "string" || !value.trim()) return;
  const url = URL.parse(value.trim(), base);
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port) return;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const family = isIP(host);
  if (family) return isPublicAddress(host, family) ? url : undefined;
  const domain = host.replace(/\.$/, "");
  if (domain.includes(".") && !/\.(?:localhost|local|internal|home|lan|test|example|invalid|onion)$/i.test(domain)) return url;
}

function lookupPublicHost(host, options, callback, localProxy) {
  // Give Node the validated addresses directly so the connection never repeats DNS resolution.
  lookup(host, { all: true, family: options.family }, (error, addresses) => {
    if (error) return callback(error);
    let allowed = addresses.filter(({ address, family }) => isPublicAddress(address, family));
    // Local DNS proxies can represent public HTTPS hosts with synthetic benchmarking addresses.
    if (!allowed.length && localProxy) {
      allowed = addresses.filter(({ address, family }) => proxyAddresses.check(address, "ipv" + family));
    }
    if (!allowed.length) return callback(new Error("Open Graph host has no public address"));
    if (options.all) return callback(null, allowed);
    callback(null, allowed[0].address, allowed[0].family);
  });
}

const entities = new Map(Object.entries({
  amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", copy: "©", reg: "®",
  trade: "™", middot: "·", ndash: "–", mdash: "—", hellip: "…", lsquo: "‘", rsquo: "’",
  ldquo: "“", rdquo: "”"
}));

function decodeEntities(value) {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z][a-z\d]+);/gi, (match, entity) => {
    if (entity[0] !== "#") return entities.get(entity) ?? entities.get(entity.toLowerCase()) ?? match;
    const hex = entity[1].toLowerCase() === "x";
    const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
      ? String.fromCodePoint(code) : "\ufffd";
  });
}

function readHead(html) {
  const elements = /<!--[\s\S]*?(?:-->|$)|<(script|style|title|textarea|noscript|template)(?=[\s/>])(?:"[^"]*"|'[^']*'|[^"'<>])*>[\s\S]*?(?:<\/\1\s*>|$)|<(\/?)([a-z][\w:-]*)(?=[\s/>])((?:"[^"]*"|'[^']*'|[^"'<>])*)>/gi;
  const metadata = new Map();
  let base;
  for (const [, ignored, closing, element, attributes] of html.matchAll(elements)) {
    if (ignored || !element) continue;
    const tag = element.toLowerCase();
    if ((closing && tag === "head") || (!closing && tag === "body")) return { metadata, base, complete: true };
    if (closing || (tag !== "meta" && tag !== "base")) continue;
    const values = new Map();
    const fields = /([^\s=/<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    for (const [, name, doubleQuoted, singleQuoted, unquoted] of attributes.matchAll(fields)) {
      const key = name.toLowerCase();
      if (!values.has(key)) values.set(key, decodeEntities(doubleQuoted ?? singleQuoted ?? unquoted ?? "").trim());
    }
    if (tag === "base") {
      base ??= values.get("href");
      continue;
    }
    const name = (values.get("property") || values.get("name"))?.toLowerCase();
    const content = values.get("content");
    if (content && name?.startsWith("og:image")) {
      if (!metadata.has(name)) metadata.set(name, []);
      metadata.get(name).push(content);
    }
  }
  return { metadata, base, complete: false };
}

function previewFields({ metadata, base }, pageUrl) {
  const imageBase = publicUrl(base, pageUrl) ?? pageUrl;
  for (const key of ["og:image:secure_url", "og:image", "og:image:url"]) {
    for (const candidate of metadata.get(key) ?? []) {
      const image = publicUrl(candidate, imageBase);
      if (image && image.href.length <= 2048) return { image: image.href };
    }
  }
  return {};
}

export function parseOpenGraph(html, pageUrl) {
  return previewFields(readHead(html), pageUrl);
}

function request(url, signal, localProxy) {
  const get = url.protocol === "https:" ? getHttps : getHttp;
  return new Promise((resolve, reject) => {
    get(url, {
      agent: false,
      lookup: (host, options, callback) => lookupPublicHost(host, options, callback, localProxy),
      signal,
      headers: {
        "Accept": "text/html, application/xhtml+xml",
        "Accept-Encoding": "identity",
        "User-Agent": "CodingendlessPreview/1.0"
      }
    }, resolve).once("error", reject);
  });
}

async function readPreview(chunks, contentType, pageUrl) {
  const charset = contentType.match(/charset\s*=\s*["']?([^\s;"']+)/i)?.[1];
  let decoder;
  try {
    decoder = new TextDecoder(charset);
  } catch {
    decoder = new TextDecoder();
  }

  let html = "";
  let size = 0;
  for await (const chunk of chunks) {
    const slice = chunk.subarray(0, MAX_HTML_BYTES - size);
    const offset = Math.max(0, html.length - 32);
    html += decoder.decode(slice, { stream: true });
    size += slice.length;
    if (/<\/head\s*>|<body(?=[\s/>])/i.test(html.slice(offset))) {
      const head = readHead(html);
      if (head.complete) return previewFields(head, pageUrl);
    }
    if (size >= MAX_HTML_BYTES) break;
  }
  return parseOpenGraph(html + decoder.decode(), pageUrl);
}

function hasHtml(status, contentType) {
  return status >= 200 && status < 300 && status !== 204 && status !== 205 && HTML_CONTENT.test(contentType);
}

export async function fetchOpenGraph(value, { localProxy = false } = {}) {
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT);
  let url = publicUrl(value);
  const trustedOrigin = localProxy && url?.protocol === "https:" ? url.origin : null;
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
    if (!url) throw new Error("Open Graph requires a public HTTP(S) URL");
    const response = await request(url, signal, url.origin === trustedOrigin);
    try {
      if (REDIRECT_STATUSES.has(response.statusCode) && response.headers.location) {
        url = publicUrl(response.headers.location, url);
        continue;
      }
      const contentType = response.headers["content-type"] ?? "";
      if (!hasHtml(response.statusCode, contentType)) break;
      if (response.headers["content-encoding"] && response.headers["content-encoding"] !== "identity") break;
      return await readPreview(response, contentType, url);
    } finally {
      response.destroy();
    }
  }
  return {};
}

function siteHostname(url) {
  return url.hostname.replace(/\.$/, "").replace(/^www\./, "");
}

export async function fetchOpenGraphOnPages(value, { fetchUrl = fetch } = {}) {
  const firstUrl = publicUrl(value);
  if (!firstUrl || isIP(firstUrl.hostname.replace(/^\[|\]$/g, ""))) {
    throw new Error("Open Graph requires a public HTTP(S) hostname");
  }
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT);
  let url = firstUrl;
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
    // Workers fetch blocks private DNS destinations. Restrict redirect hosts to the catalog site and its www variant.
    const response = await fetchUrl(url, {
      redirect: "manual",
      signal,
      headers: {
        "Accept": "text/html, application/xhtml+xml",
        "User-Agent": "CodingendlessPreview/1.0"
      }
    });
    try {
      const location = response.headers.get("location");
      if (REDIRECT_STATUSES.has(response.status) && location) {
        const target = publicUrl(location, url);
        if (!target || siteHostname(target) !== siteHostname(firstUrl)) break;
        if (url.protocol === "https:" && target.protocol !== "https:") break;
        url = target;
        continue;
      }
      const contentType = response.headers.get("content-type") ?? "";
      if (!response.body || !hasHtml(response.status, contentType)) break;
      return await readPreview(response.body, contentType, url);
    } finally {
      // Iteration cancels the stream when it exits early. Also close unread redirect and error bodies.
      void response.body?.cancel().catch(() => {});
    }
  }
  return {};
}
