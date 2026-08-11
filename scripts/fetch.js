import fs from "node:fs/promises";
import path from "node:path";
import { COLLECTIONS, PATHS } from "../config.js";
import { ensureDir, writeJson, nowIso } from "./lib.js";

const timeoutMs = 30_000;

async function fetchJson(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      headers: {
        accept: "application/json",
        "user-agent": "cac-hymnal-data/1.0"
      },
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`${response.status} ${response.statusText}`);
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error("Expected the collection response to be an array");
    }

    return data;
  } finally {
    clearTimeout(timeout);
  }
}

async function main() {
  await ensureDir(PATHS.raw);

  const entries = Object.entries(COLLECTIONS)
    .flatMap(([language, types]) =>
      Object.entries(types).map(([type, url]) => ({
        language,
        type,
        url
      }))
    );

  console.log(`Fetching ${entries.length} Hymnize collections...`);

  const results = await Promise.all(
    entries.map(async ({ language, type, url }) => {
      const started = Date.now();
      const data = await fetchJson(url);
      const file = path.join(PATHS.raw, `${language}-${type}.json`);

      await writeJson(file, data);

      console.log(
        `✓ ${language}/${type}: ${data.length} hymns (${Date.now() - started}ms)`
      );

      return { language, type, count: data.length };
    })
  );

  await writeJson(path.join(PATHS.raw, "manifest.json"), {
    fetchedAt: nowIso(),
    source: "https://hymnize.com",
    collections: results
  });

  console.log("Raw fetch complete.");
}

main().catch(error => {
  console.error("Fetch failed:", error.message);
  process.exit(1);
});
