import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const API_URL = "https://api.fbaio.org/call";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Load KEY=VALUE from a .env file into process.env (does not override existing). */
export function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const text = fs.readFileSync(filePath, "utf8");
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i <= 0) continue;
    const key = line.slice(0, i).trim();
    let val = line.slice(i + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] == null || process.env[key] === "") {
      process.env[key] = val;
    }
  }
}

export function loadClientConfig() {
  loadEnvFile(path.join(ROOT, ".env"));
  loadEnvFile(path.join(__dirname, ".env"));

  const idFile = path.join(__dirname, "client-id.txt");
  if (fs.existsSync(idFile)) {
    const fromFile = fs.readFileSync(idFile, "utf8").trim();
    if (fromFile && !process.env.FBAIO_CLIENT_ID) {
      process.env.FBAIO_CLIENT_ID = fromFile;
    }
  }
}

export function resolveClientId(cliId) {
  loadClientConfig();
  const id = (cliId || process.env.FBAIO_CLIENT_ID || "").trim();
  if (!id) {
    throw new Error(
      "Missing Client ID. Set FBAIO_CLIENT_ID in .env, tools/fbaio/.env, or tools/fbaio/client-id.txt — or pass --client-id. Open https://fbaio.org/#/apis → Connect to get it."
    );
  }
  return id;
}

export function parseArgs(argv = process.argv.slice(2)) {
  const flags = {};
  const positionals = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      if (eq !== -1) {
        flags[a.slice(2, eq)] = a.slice(eq + 1);
        continue;
      }
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next != null && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positionals.push(a);
    }
  }
  return { flags, positionals };
}

export async function callApi(apiname, apiparams = {}, { clientId, timeoutMs = 120_000 } = {}) {
  const id = resolveClientId(clientId);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, apiname, apiparams }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === "AbortError") {
      throw new Error(`Timeout calling ${apiname} (>${Math.round(timeoutMs / 1000)}s)`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let body;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`HTTP ${res.status} non-JSON from fbaio: ${text.slice(0, 300)}`);
  }

  if (res.status === 404) {
    throw new Error(
      `Client not connected (HTTP 404). Open https://fbaio.org/#/apis, click Connect, keep the tab open. Detail: ${body.error || text}`
    );
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${body.error || text.slice(0, 300)}`);
  }
  if (body.error) {
    throw new Error(String(body.error));
  }
  return body.result;
}

function asArray(value) {
  if (Array.isArray(value)) return value;
  return [];
}

/** Pull the list array from a typical fbaio list response. */
export function extractList(result, preferredKeys = []) {
  if (Array.isArray(result)) return result;
  if (!result || typeof result !== "object") return [];
  for (const key of preferredKeys) {
    if (Array.isArray(result[key])) return result[key];
  }
  for (const key of ["posts", "comments", "replies", "items", "data", "list"]) {
    if (Array.isArray(result[key])) return result[key];
  }
  for (const value of Object.values(result)) {
    if (Array.isArray(value) && value.length && typeof value[0] === "object") {
      return value;
    }
  }
  return [];
}

/** Find next-page cursor from page result or last item. */
export function extractCursor(result, items = []) {
  if (!result) return "";
  if (typeof result === "object") {
    for (const key of ["cursor", "nextCursor", "next_cursor", "end_cursor"]) {
      const v = result[key];
      if (typeof v === "string" && v) return v;
    }
    if (result.page_info?.end_cursor) return String(result.page_info.end_cursor);
  }
  const last = items[items.length - 1];
  if (last && typeof last === "object") {
    for (const key of ["cursor", "nextCursor", "next_cursor"]) {
      const v = last[key];
      if (typeof v === "string" && v) return v;
    }
  }
  return "";
}

function itemKey(item) {
  return (
    item?.id ??
    item?.post_id ??
    item?.legacy_fbid ??
    item?.uid ??
    item?.url ??
    JSON.stringify(item)
  );
}

/**
 * Paginate a list API until max items or no more cursor.
 * @returns {{ items: any[], pages: number }}
 */
export async function fetchAll(apiname, baseParams, {
  clientId,
  listKeys = [],
  max = 200,
  maxPages = 50,
  delayMs = 2000,
  onPage,
} = {}) {
  const items = [];
  const seen = new Set();
  let cursor = baseParams.cursor || "";
  let pages = 0;

  while (items.length < max && pages < maxPages) {
    const params = { ...baseParams };
    if (cursor) params.cursor = cursor;
    else delete params.cursor;

    const result = await callApi(apiname, params, { clientId });
    pages += 1;
    const pageItems = extractList(result, listKeys);
    let added = 0;
    for (const item of pageItems) {
      const key = String(itemKey(item));
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(item);
      added += 1;
      if (items.length >= max) break;
    }

    if (typeof onPage === "function") {
      onPage({ pages, added, total: items.length, pageSize: pageItems.length });
    }

    const next = extractCursor(result, pageItems);
    if (!pageItems.length || !next || next === cursor) break;
    cursor = next;
    if (items.length < max) await sleep(delayMs);
  }

  return { items, pages };
}

export function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

export function writeJson(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
  return filePath;
}

export function defaultOutDir() {
  return path.join(ROOT, "data", "fbaio");
}

export function slugFromUrl(url, fallback = "item") {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1] || fallback;
    return last.replace(/[^\w.-]+/g, "_").slice(0, 80) || fallback;
  } catch {
    return String(url || fallback)
      .replace(/[^\w.-]+/g, "_")
      .slice(0, 80);
  }
}

export { sleep, ROOT, API_URL, asArray };
