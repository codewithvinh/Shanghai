#!/usr/bin/env node
/**
 * Download post info + comments for related trip posts from the filter queue.
 *
 * Usage:
 *   node tools/fbaio/download-related.mjs
 *   node tools/fbaio/download-related.mjs --limit 8 --max-comments 120 --replies
 */
import fs from "node:fs";
import path from "node:path";
import { parseArgs, sleep, defaultOutDir } from "./client.mjs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const DATA = path.join(ROOT, "data", "fbaio");
const CLI = path.join(__dirname, "cli.mjs");

function runCli(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI, ...args], {
      cwd: ROOT,
      stdio: "inherit",
      env: process.env,
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`cli exited ${code}: ${args.join(" ")}`));
    });
  });
}

function alreadyHave(id, kind) {
  if (kind === "post") return fs.existsSync(path.join(DATA, `post-${id}.json`));
  return (
    fs.existsSync(path.join(DATA, `comments-${id}-with-replies.json`)) ||
    fs.existsSync(path.join(DATA, `comments-${id}.json`))
  );
}

function loadQueue(limit) {
  const queuePath = path.join(DATA, "_download-queue.json");
  if (!fs.existsSync(queuePath)) {
    throw new Error("Missing data/fbaio/_download-queue.json — run _queue.mjs first");
  }
  const all = JSON.parse(fs.readFileSync(queuePath, "utf8"));
  // Prefer high-engagement / trip-relevant first (queue already roughly sorted)
  return all.slice(0, limit);
}

async function main() {
  const { flags } = parseArgs();
  const limit = Number(flags.limit ?? 8);
  const maxComments = Number(flags["max-comments"] ?? 120);
  const withReplies = flags.replies !== false && flags["no-replies"] !== true;
  const pauseMs = Number(flags.delay ?? 2500);

  const queue = loadQueue(limit);
  const report = [];

  console.log(
    `Downloading ${queue.length} related posts (max-comments=${maxComments}, replies=${withReplies})`
  );

  for (let i = 0; i < queue.length; i++) {
    const item = queue[i];
    console.log(`\n======= [${i + 1}/${queue.length}] ${item.id} (${item.comments}cmt) =======`);
    console.log(item.preview);

    try {
      if (!alreadyHave(item.id, "post")) {
        await runCli(["post", item.url]);
        await sleep(pauseMs);
      } else {
        console.log(`skip post (exists): post-${item.id}.json`);
      }

      if (!alreadyHave(item.id, "comments")) {
        const args = ["comments", item.url, "--max", String(maxComments)];
        if (withReplies) args.push("--replies");
        await runCli(args);
        await sleep(pauseMs);
      } else {
        console.log(`skip comments (exists) for ${item.id}`);
      }

      report.push({ id: item.id, url: item.url, ok: true });
    } catch (err) {
      console.error(`FAILED ${item.id}: ${err.message}`);
      report.push({ id: item.id, url: item.url, ok: false, error: err.message });
      await sleep(pauseMs);
    }
  }

  const out = path.join(defaultOutDir(), "_download-related-report.json");
  fs.writeFileSync(
    out,
    JSON.stringify(
      {
        fetched_at: new Date().toISOString(),
        limit,
        maxComments,
        withReplies,
        report,
      },
      null,
      2
    )
  );
  const ok = report.filter((r) => r.ok).length;
  console.log(`\nDone: ${ok}/${report.length} ok → ${out}`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
