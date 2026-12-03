#!/usr/bin/env node
/**
 * Search posts by keyword via search_all_posts_on_fb (Social AIO API).
 * Usage:
 *   node tools/fbaio/search-posts.mjs <url> "<keyword>" [--max 30] [--out path]
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseArgs,
  fetchAll,
  writeJson,
  defaultOutDir,
  slugFromUrl,
} from "./client.mjs";

export async function runSearchPosts(url, text, flags = {}) {
  const keyword = String(text || "").trim();
  if (!url || !keyword) {
    throw new Error('Need <fb-url> and "<keyword>"');
  }

  const max = Number(flags.max ?? 30);
  const delayMs = Number(flags.delay ?? 2000);
  const out =
    flags.out ||
    path.join(
      defaultOutDir(),
      `search-${slugFromUrl(url, "fb")}-${slugFromUrl(keyword, "kw")}.json`
    );

  console.log(`Searching… url=${url} text=${JSON.stringify(keyword)} max=${max}`);
  const { items, pages } = await fetchAll(
    "search_all_posts_on_fb",
    { url, text: keyword },
    {
      clientId: flags["client-id"],
      listKeys: ["posts"],
      max,
      delayMs,
      onPage: ({ pages: p, added, total, pageSize }) => {
        console.log(`  page ${p}: +${added}/${pageSize} → total ${total}`);
      },
    }
  );

  writeJson(out, {
    source: "fbaio",
    api: "search_all_posts_on_fb",
    url,
    text: keyword,
    fetched_at: new Date().toISOString(),
    pages,
    count: items.length,
    posts: items,
  });
  console.log(`Saved ${items.length} posts → ${out}`);
  return out;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const { flags, positionals } = parseArgs();
  const [url, ...kwParts] = positionals;
  const text = (flags.keyword || kwParts.join(" ") || "").trim();
  if (!url || !text) {
    console.error(
      'Usage: node tools/fbaio/search-posts.mjs <fb-url> "<keyword>" [--max 30]'
    );
    process.exit(1);
  }
  try {
    await runSearchPosts(url, text, flags);
  } catch (err) {
    console.error(`Error: ${err.message || err}`);
    process.exit(1);
  }
}
