#!/usr/bin/env node
/**
 * Social AIO (fbaio) CLI — fetch Facebook group posts / post info / comments.
 *
 * Prerequisites:
 *   1. Chrome + Social AIO extension
 *   2. Logged into Facebook in that browser
 *   3. https://fbaio.org/#/apis → Connect → copy Client ID
 *   4. Put Client ID in tools/fbaio/.env as FBAIO_CLIENT_ID=...
 *
 * Examples:
 *   node tools/fbaio/cli.mjs group-posts "https://www.facebook.com/groups/reviewtrungquocc" --max 100
 *   node tools/fbaio/cli.mjs search "https://www.facebook.com/groups/reviewtrungquocc" "Disney" --max 20
 *   node tools/fbaio/cli.mjs filter-trip
 *   node tools/fbaio/cli.mjs post "https://www.facebook.com/groups/reviewtrungquocc/permalink/1769512135184400/"
 *   node tools/fbaio/cli.mjs comments "https://www.facebook.com/groups/reviewtrungquocc/permalink/1769512135184400/" --replies
 */

import path from "node:path";
import {
  parseArgs,
  callApi,
  fetchAll,
  writeJson,
  defaultOutDir,
  slugFromUrl,
  sleep,
} from "./client.mjs";
import { runSearchPosts } from "./search-posts.mjs";
import { runFilterTrip } from "./filter-trip.mjs";

function usage(exitCode = 0) {
  console.log(`Usage:
  node tools/fbaio/cli.mjs <command> [args] [options]

Commands:
  group-posts <group-url>              List posts in a Facebook group (paginated)
  search <fb-url> "<keyword>"          Search posts by keyword (search_all_posts_on_fb)
  post <post-url>                      Fetch one post's info (get_fb_post_info)
  comments <post-url>                  Fetch level-1 comments (optional --replies)
  filter-trip                          Filter local JSON by Shanghai trip keywords
  ping                                 Call get_ext_version to verify Client ID / connection

Options:
  --client-id <id>          Override FBAIO_CLIENT_ID
  --out <path>              Output JSON path
  --max <n>                 Max items (default: group-posts 200, comments 500, search 30)
  --delay <ms>              Delay between pages (default 2000)
  --sorting <value>         group-posts sorting (default CHRONOLOGICAL)
  --type <value>            comments sort type (default RECENT_ACTIVITY_INTENT_V1)
  --replies                 Also fetch replies for each comment (slower)
  --max-replies <n>         Max replies per comment when --replies (default 50)
  --help                    Show this help

Env / files:
  FBAIO_CLIENT_ID           Client ID from https://fbaio.org/#/apis
  tools/fbaio/.env          Preferred local config (gitignored via .env)
  tools/fbaio/client-id.txt Alternate place for the Client ID (gitignored)
`);
  process.exit(exitCode);
}

async function cmdPing(flags) {
  const result = await callApi("get_ext_version", {}, { clientId: flags["client-id"] });
  console.log("Connected. Extension version:", result);
  return result;
}

async function cmdGroupPosts(url, flags) {
  const max = Number(flags.max ?? 200);
  const delayMs = Number(flags.delay ?? 2000);
  const sorting = flags.sorting || "CHRONOLOGICAL";
  const out =
    flags.out ||
    path.join(defaultOutDir(), `group-posts-${slugFromUrl(url, "group")}.json`);

  console.log(`Fetching group posts… url=${url} max=${max} sorting=${sorting}`);
  const { items, pages } = await fetchAll(
    "get_list_fb_group_posts",
    { url, sorting },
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

  const payload = {
    source: "fbaio",
    api: "get_list_fb_group_posts",
    url,
    sorting,
    fetched_at: new Date().toISOString(),
    pages,
    count: items.length,
    posts: items,
  };
  writeJson(out, payload);
  console.log(`Saved ${items.length} posts → ${out}`);
  return out;
}

async function cmdPost(url, flags) {
  const out =
    flags.out ||
    path.join(defaultOutDir(), `post-${slugFromUrl(url, "post")}.json`);

  console.log(`Fetching post info… ${url}`);
  const info = await callApi(
    "get_fb_post_info",
    { url },
    { clientId: flags["client-id"] }
  );
  const payload = {
    source: "fbaio",
    api: "get_fb_post_info",
    url,
    fetched_at: new Date().toISOString(),
    info,
  };
  writeJson(out, payload);
  console.log(`Saved post info → ${out}`);
  return out;
}

async function fetchRepliesForComment(comment, flags, delayMs) {
  const commentId = comment.id;
  const expansion =
    comment.reply?.expansion_token ||
    comment.expansion_token ||
    comment.reply?.expansionToken;
  if (!commentId || !expansion) return [];

  const maxReplies = Number(flags["max-replies"] ?? 50);
  const { items } = await fetchAll(
    "get_list_fb_comment_reply",
    { comment_id: commentId, expansion_token: expansion },
    {
      clientId: flags["client-id"],
      listKeys: ["replies"],
      max: maxReplies,
      delayMs,
      maxPages: 20,
    }
  );
  await sleep(delayMs);
  return items;
}

async function cmdComments(url, flags) {
  const max = Number(flags.max ?? 500);
  const delayMs = Number(flags.delay ?? 2000);
  const type = flags.type || "RECENT_ACTIVITY_INTENT_V1";
  const wantReplies = Boolean(flags.replies);
  const out =
    flags.out ||
    path.join(
      defaultOutDir(),
      `comments-${slugFromUrl(url, "post")}${wantReplies ? "-with-replies" : ""}.json`
    );

  console.log(`Fetching comments… url=${url} max=${max} type=${type}`);
  const { items, pages } = await fetchAll(
    "get_list_fb_comment",
    { url, type },
    {
      clientId: flags["client-id"],
      listKeys: ["comments"],
      max,
      delayMs,
      onPage: ({ pages: p, added, total, pageSize }) => {
        console.log(`  page ${p}: +${added}/${pageSize} → total ${total}`);
      },
    }
  );

  let comments = items;
  if (wantReplies) {
    console.log(`Fetching replies for ${comments.length} comments…`);
    const enriched = [];
    for (let i = 0; i < comments.length; i++) {
      const c = comments[i];
      const replyCount = c.reply?.total_count ?? c.reply?.count ?? 0;
      let replies = [];
      if (replyCount > 0 || c.reply?.expansion_token || c.expansion_token) {
        try {
          replies = await fetchRepliesForComment(c, flags, delayMs);
          console.log(`  [${i + 1}/${comments.length}] replies=${replies.length}`);
        } catch (err) {
          console.warn(`  [${i + 1}/${comments.length}] replies failed: ${err.message}`);
        }
      }
      enriched.push({
        ...c,
        reply: {
          ...(c.reply || {}),
          comments: replies,
        },
      });
    }
    comments = enriched;
  }

  const payload = {
    source: "fbaio",
    api: "get_list_fb_comment",
    url,
    type,
    with_replies: wantReplies,
    fetched_at: new Date().toISOString(),
    pages,
    count: comments.length,
    comments,
  };
  writeJson(out, payload);
  console.log(`Saved ${comments.length} comments → ${out}`);
  return out;
}

async function main() {
  const { flags, positionals } = parseArgs();
  if (flags.help || flags.h || positionals.length === 0) usage(0);

  const [command, url, ...rest] = positionals;

  try {
    switch (command) {
      case "ping":
        await cmdPing(flags);
        break;
      case "group-posts":
        if (!url) usage(1);
        await cmdGroupPosts(url, flags);
        break;
      case "search": {
        if (!url) usage(1);
        const text = (flags.keyword || rest.join(" ") || "").trim();
        if (!text) usage(1);
        await runSearchPosts(url, text, flags);
        break;
      }
      case "post":
        if (!url) usage(1);
        await cmdPost(url, flags);
        break;
      case "comments":
        if (!url) usage(1);
        await cmdComments(url, flags);
        break;
      case "filter-trip":
        runFilterTrip(flags);
        break;
      default:
        console.error(`Unknown command: ${command}`);
        usage(1);
    }
  } catch (err) {
    console.error(`Error: ${err.message || err}`);
    process.exit(1);
  }
}

main();
