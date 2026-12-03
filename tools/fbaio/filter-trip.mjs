#!/usr/bin/env node
/**
 * Filter Facebook group posts by Shanghai trip keywords (local JSON only).
 *
 * Usage:
 *   node tools/fbaio/filter-trip.mjs
 *   node tools/fbaio/filter-trip.mjs --out data/fbaio/trip-keyword-filter.json
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, writeJson, defaultOutDir, ROOT } from "./client.mjs";

const DATA = path.join(ROOT, "data", "fbaio");
const PERSONAL = path.resolve(ROOT, "..");

const KEYWORD_GROUPS = {
  hangzhou: [
    "hàng châu",
    "hangzhou",
    "hồ tây",
    "tây hồ",
    "thanh hà",
    "vũ lâm",
    "河坊",
    "西湖",
    "外婆家",
    "绿茶",
    "long tỉnh",
    "longjing",
  ],
  wuzhen: ["ô trấn", "ô chấn", "wuzhen", "tây sách", "西栅", "乌镇"],
  shanghai: [
    "thượng hải",
    "shanghai",
    "bến thượng hải",
    "外滩",
    "dự viên",
    "豫园",
    "nam kinh lộ",
    "vũ khang",
    "wukang",
    "lục gia",
    "pudong",
    "phố đông",
    "hồng kiều",
    "hongqiao",
    "虹桥",
  ],
  disney: ["disney", "disneyland", "迪士尼", "zootopia", "illuminate"],
  jan_weather: ["tháng 1", "tháng 01", "rét", "lạnh", "thời tiết", "giữ nhiệt"],
  transport: [
    "tàu cao tốc",
    "hồng kiều",
    "phố đông",
    "xe khách",
    "metro",
    "didi",
    "alipay",
    "esim",
    "visa l",
    "visa 240",
  ],
  food: ["đông pha", "sinh tiễn", "tiểu long", "cơm cua", "外婆家", "绿茶", "小杨生煎"],
};

function listSearchFiles() {
  if (!fs.existsSync(DATA)) return [];
  return fs
    .readdirSync(DATA)
    .filter((name) => name.startsWith("search-") && name.endsWith(".json"))
    .map((name) => path.join(DATA, name))
    .sort();
}

function sourceFiles() {
  return [
    path.join(DATA, "group-posts-reviewtrungquocc.json"),
    path.join(PERSONAL, "posts.json"),
    ...listSearchFiles(),
  ];
}

function postText(p) {
  const contentText =
    p.content && typeof p.content === "object" ? p.content.text || "" : "";
  return [p.message, p.title, p.summary, contentText, p.text]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function normalizeTime(t) {
  if (t == null || t === "") return null;
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return n < 1e12 ? n * 1000 : n;
}

function matches(text, keywords) {
  const hits = [];
  for (const k of keywords) {
    const key = k.toLowerCase();
    if (text.includes(key)) hits.push(key);
  }
  return hits;
}

function loadPosts() {
  const seen = new Set();
  const posts = [];
  for (const filePath of sourceFiles()) {
    if (!fs.existsSync(filePath)) continue;
    let raw;
    try {
      raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch (err) {
      console.warn(`Skip ${filePath}: ${err.message}`);
      continue;
    }
    const items = Array.isArray(raw) ? raw : raw.posts;
    if (!Array.isArray(items)) continue;
    for (const p of items) {
      const pid = String(p.post_id || p.id || p.url || "");
      if (!pid || seen.has(pid)) continue;
      seen.add(pid);
      posts.push({ ...p, _source_file: path.basename(filePath) });
    }
  }
  return posts;
}

function previewOf(p) {
  const raw =
    p.message ||
    (p.content && typeof p.content === "object" ? p.content.text : "") ||
    p.text ||
    "";
  return String(raw).replace(/\s+/g, " ").trim().slice(0, 220);
}

function authorOf(p) {
  if (p.actor?.name) return p.actor.name;
  if (Array.isArray(p.actors) && p.actors[0]?.name) return p.actors[0].name;
  return null;
}

function commentCount(p) {
  if (p.comments && typeof p.comments === "object") return p.comments.total ?? null;
  return p.comments ?? null;
}

function reactionCount(p) {
  if (p.reactions && typeof p.reactions === "object") return p.reactions.total ?? null;
  return null;
}

export function runFilterTrip(flags = {}) {
  const posts = loadPosts();
  const byTopic = Object.fromEntries(
    [...Object.keys(KEYWORD_GROUPS), "route_combo"].map((k) => [k, []])
  );

  for (const p of posts) {
    const text = postText(p);
    if (!text.trim()) continue;

    const topicsHit = [];
    const allHits = [];
    for (const [topic, kws] of Object.entries(KEYWORD_GROUPS)) {
      const hits = matches(text, kws);
      if (hits.length) {
        topicsHit.push(topic);
        allHits.push(...hits);
      }
    }

    const routeParts = ["hangzhou", "wuzhen", "shanghai"].filter((t) =>
      topicsHit.includes(t)
    );
    if (routeParts.length >= 2) topicsHit.push("route_combo");
    if (!topicsHit.length) continue;

    const row = {
      topics: topicsHit,
      hits: [...new Set(allHits)].sort(),
      author: authorOf(p),
      url: p.url || null,
      comments: commentCount(p),
      reactions: reactionCount(p),
      creation_time: normalizeTime(p.creation_time),
      preview: previewOf(p),
      source: p._source_file,
    };
    for (const t of topicsHit) byTopic[t].push(row);
  }

  for (const t of Object.keys(byTopic)) {
    const seenU = new Set();
    const uniq = [];
    for (const r of byTopic[t]) {
      const u = r.url || r.preview;
      if (seenU.has(u)) continue;
      seenU.add(u);
      uniq.push(r);
    }
    uniq.sort(
      (a, b) => (b.comments || 0) - (a.comments || 0) || (b.reactions || 0) - (a.reactions || 0)
    );
    byTopic[t] = uniq;
  }

  const counts = Object.fromEntries(
    Object.entries(byTopic)
      .filter(([, rows]) => rows.length)
      .sort((a, b) => b[1].length - a[1].length)
      .map(([k, rows]) => [k, rows.length])
  );

  const payload = {
    trip_focus:
      "Hà Nội → Phố Đông → Hàng Châu → Ô Trấn Tây Sách → Thượng Hải (Disney, Dự Viên) 07–14/01",
    scanned_posts: posts.length,
    sources: sourceFiles()
      .filter((p) => fs.existsSync(p))
      .map((p) => path.basename(p)),
    counts,
    by_topic: Object.fromEntries(
      Object.entries(byTopic).map(([k, rows]) => [k, rows.slice(0, 25)])
    ),
    top_route_posts: (byTopic.route_combo || []).slice(0, 20),
    top_disney: (byTopic.disney || []).slice(0, 15),
    top_hangzhou: (byTopic.hangzhou || []).slice(0, 15),
    top_wuzhen: (byTopic.wuzhen || []).slice(0, 15),
    top_shanghai: (byTopic.shanghai || []).slice(0, 15),
  };

  const out =
    flags.out ||
    path.join(defaultOutDir(), "trip-keyword-filter.json");
  writeJson(out, payload);
  console.log(`scanned=${posts.length}`);
  console.log("counts:", counts);
  console.log(`wrote ${out}`);
  return out;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const { flags } = parseArgs();
  runFilterTrip(flags);
}
