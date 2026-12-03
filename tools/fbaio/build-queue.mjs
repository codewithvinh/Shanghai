#!/usr/bin/env node
/**
 * Build download queue from trip-keyword-filter + Disney search hits.
 * Usage: node tools/fbaio/build-queue.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dataDir = path.join(ROOT, "data", "fbaio");
const filt = JSON.parse(
  fs.readFileSync(path.join(dataDir, "trip-keyword-filter.json"), "utf8")
);

const have = new Set();
for (const f of fs.readdirSync(dataDir)) {
  const m = f.match(/(?:post|comments)-(\d{10,})/);
  if (m) have.add(m[1]);
}

const seen = new Set();
const queue = [];

function pushRow(r, tag = "") {
  if (!r?.url) return;
  const id =
    (r.url.match(/permalink\/(\d+)/) ||
      r.url.match(/posts\/(\d+)/) ||
      r.url.match(/multi_permalinks=(\d+)/) ||
      [])[1];
  if (!id || have.has(id) || seen.has(id)) return;
  seen.add(id);
  queue.push({
    id,
    url: r.url.split("?")[0],
    comments: r.comments || 0,
    preview: (r.preview || tag || "").slice(0, 100),
    tag,
  });
}

const disneySearch = path.join(dataDir, "search-reviewtrungquocc-Disneyland_Th_ng_H_i.json");
if (fs.existsSync(disneySearch)) {
  const d = JSON.parse(fs.readFileSync(disneySearch, "utf8"));
  for (const p of (d.posts || []).slice(0, 4)) {
    pushRow(
      {
        url: p.url,
        comments: p.comments?.total || 0,
        preview: (p.message || p.text || "Disney").slice(0, 100),
      },
      "disney"
    );
  }
}

for (const r of [
  ...(filt.top_route_posts || []),
  ...(filt.top_disney || []),
  ...(filt.top_hangzhou || []).slice(0, 8),
  ...(filt.top_wuzhen || []).slice(0, 5),
]) {
  pushRow(r);
}

fs.writeFileSync(path.join(dataDir, "_download-queue.json"), JSON.stringify(queue, null, 2));
console.log(`queued ${queue.length} posts (already have ${have.size} ids)`);
for (const q of queue.slice(0, 12)) {
  console.log(`${q.id} | ${q.comments}cmt | ${q.preview}`);
}
