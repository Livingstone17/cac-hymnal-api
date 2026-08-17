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
import crypto from "node:crypto";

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

const DATA_DIR = path.resolve("data");

function hashContent(content) {
  return crypto
    .createHash("sha256")
    .update(content)
    .digest("hex")
    .slice(0, 16);
}

async function hashFile(filePath) {
  const content = await fs.readFile(filePath);
  return hashContent(content);
}

async function buildDatasetManifest() {
  const hymns = {};

  const types = ["regular", "various"];

  for (const type of types) {
    const dir = path.join(DATA_DIR, "merged", type);

    let files = [];

    try {
      files = await fs.readdir(dir);
    } catch {
      continue;
    }

    for (const file of files) {
      if (!file.endsWith(".json")) continue;

      const number = Number(
        path.basename(file, ".json"),
      );

      if (!Number.isInteger(number)) continue;

      const filePath = path.join(dir, file);

      const hash = await hashFile(filePath);

      hymns[`${type}:${number}`] = hash;
    }
  }

  const counts = {};

  for (const language of ["english", "yoruba"]) {
    counts[language] = {};

    for (const type of types) {
      const indexPath = path.join(
        DATA_DIR,
        language,
        type,
        "index.json",
      );

      try {
        const index = JSON.parse(
          await fs.readFile(indexPath, "utf8"),
        );

        counts[language][type] =
          Array.isArray(index.hymns)
            ? index.hymns.length
            : 0;
      } catch {
        counts[language][type] = 0;
      }
    }
  }

  /**
   * Build a deterministic representation of the dataset.
   *
   * Do not hash generatedAt because that would cause the dataset
   * version to change every time build.js runs.
   */

  const fingerprint = hashContent(
    JSON.stringify({
      schemaVersion: 1,
      hymns,
    }),
  );

  const manifest = {
    version: fingerprint,

    generatedAt:
      new Date().toISOString(),

    schemaVersion: 1,

    counts,

    hymns,
  };

  await fs.writeFile(
    path.join(DATA_DIR, "index.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8",
  );

  console.log(
    `Dataset manifest generated: ${fingerprint}`,
  );

  console.log(
    `Hymns tracked: ${Object.keys(hymns).length}`,
  );

  return manifest;
}

await buildDatasetManifest();