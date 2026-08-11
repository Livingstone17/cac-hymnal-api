import path from "node:path";
import { TYPES, PATHS } from "../config.js";
import { ensureDir, readJson, writeJson } from "./lib.js";

async function load(language, type) {
  return readJson(path.join(PATHS.normalized, `${language}-${type}.json`));
}

function createMap(hymns) {
  return new Map(hymns.map(hymn => [hymn.id, hymn]));
}

function mergeCollection(english, yoruba, type) {
  const englishMap = createMap(english);
  const yorubaMap = createMap(yoruba);

  const ids = [...new Set([...englishMap.keys(), ...yorubaMap.keys()])]
    .sort((a, b) => a - b);

  return ids.map(id => ({
    id,
    type,
    english: englishMap.get(id) ?? null,
    yoruba: yorubaMap.get(id) ?? null
  }));
}

async function main() {
  const mergedRoot = path.join(PATHS.data, "merged");
  await ensureDir(mergedRoot);

  for (const type of TYPES) {
    const [english, yoruba] = await Promise.all([
      load("english", type),
      load("yoruba", type)
    ]);

    const merged = mergeCollection(english, yoruba, type);
    const typeDir = path.join(mergedRoot, type);

    await ensureDir(typeDir);

    for (const hymn of merged) {
      await writeJson(
        path.join(typeDir, `${hymn.id}.json`),
        hymn
      );
    }

    await writeJson(
      path.join(typeDir, "index.json"),
      {
        type,
        count: merged.length,
        hymns: merged.map(({ id, english, yoruba }) => ({
          id,
          english: english
            ? {
                title: english.title,
                category: english.category,
                meter: english.meter
              }
            : null,
          yoruba: yoruba
            ? {
                title: yoruba.title,
                category: yoruba.category,
                meter: yoruba.meter
              }
            : null
        }))
      }
    );

    console.log(`✓ merged ${type}: ${merged.length}`);
  }
}

main().catch(error => {
  console.error("Merge failed:", error.message);
  process.exit(1);
});
