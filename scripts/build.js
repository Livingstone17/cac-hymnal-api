import fs from "node:fs/promises";
import path from "node:path";
import { LANGUAGES, TYPES, PATHS } from "../config.js";
import {
  ensureDir,
  readJson,
  writeJson,
  sha256,
  datasetId,
  nowIso
} from "./lib.js";

async function loadNormalized(language, type) {
  return readJson(path.join(PATHS.normalized, `${language}-${type}.json`));
}

function metadata(hymn) {
  return {
    id: hymn.id,
    title: hymn.title,
    category: hymn.category,
    meter: hymn.meter,
    scripture: hymn.scripture
  };
}

async function buildLanguageCollection(language, type, hymns) {
  const dir = path.join(PATHS.data, language, type);
  await ensureDir(dir);

  const index = [];

  for (const hymn of hymns) {
    const fileData = {
      id: hymn.id,
      language: hymn.language,
      type: hymn.type,
      category: hymn.category,
      meter: hymn.meter,
      title: hymn.title,
      scripture: hymn.scripture,
      stanzas: hymn.stanzas,
      chorus: hymn.chorus
    };

    await writeJson(path.join(dir, `${hymn.id}.json`), fileData);

    index.push(metadata(hymn));
  }

  index.sort((a, b) => a.id - b.id);

  await writeJson(path.join(dir, "index.json"), {
    language,
    type,
    count: index.length,
    hymns: index
  });

  return index;
}

async function main() {
  await ensureDir(PATHS.data);

  const topIndex = {
    name: "CAC Hymnal Data",
    version: "1.0.0",
    updatedAt: nowIso(),
    source: "https://hymnize.com",
    denomination: "cac",
    languages: LANGUAGES,
    collections: {}
  };

  for (const language of LANGUAGES) {
    topIndex.collections[language] = {};

    for (const type of TYPES) {
      const hymns = await loadNormalized(language, type);
      const index = await buildLanguageCollection(language, type, hymns);

      topIndex.collections[language][type] = {
        count: index.length,
        path: `${language}/${type}/index.json`,
        hash: sha256(hymns)
      };
    }
  }

  const merged = {
    regular: "merged/regular/index.json",
    various: "merged/various/index.json"
  };

  topIndex.merged = merged;

  await writeJson(path.join(PATHS.data, "index.json"), topIndex);

  await writeJson(path.join(PATHS.data, "metadata.json"), {
    generatedAt: topIndex.updatedAt,
    source: topIndex.source,
    languages: LANGUAGES,
    types: TYPES
  });

  console.log("✓ dataset indexes generated");
}

main().catch(error => {
  console.error("Build failed:", error.message);
  process.exit(1);
});
