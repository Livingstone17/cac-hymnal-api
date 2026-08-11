import path from "node:path";
import { LANGUAGES, TYPES, PATHS } from "../config.js";
import { readJson, sha256, writeJson, nowIso } from "./lib.js";

async function readPreviousHymn(language, type, id) {
  try {
    return await readJson(
      path.join(PATHS.data, language, type, `${id}.json`)
    );
  } catch {
    return null;
  }
}

function mapById(hymns) {
  return new Map(hymns.map(hymn => [hymn.id, hymn]));
}

async function compareCollection(language, type, current) {
  const currentMap = mapById(current);

  let previousIndex = { hymns: [] };
  try {
    previousIndex = await readJson(
      path.join(PATHS.data, language, type, "index.json")
    );
  } catch {}

  const previousMap = mapById(previousIndex.hymns ?? []);

  const added = [];
  const modified = [];
  const removed = [];

  for (const [id, hymn] of currentMap) {
    if (!previousMap.has(id)) {
      added.push(id);
      continue;
    }

    const previous = await readPreviousHymn(language, type, id);

    if (!previous || sha256(previous) !== sha256(hymn)) {
      modified.push(id);
    }
  }

  for (const id of previousMap.keys()) {
    if (!currentMap.has(id)) {
      removed.push(id);
    }
  }

  return { added, modified, removed };
}

export async function runComparison() {
  const report = {
    generatedAt: nowIso(),
    collections: {},
    totals: {
      added: 0,
      modified: 0,
      removed: 0
    }
  };

  for (const language of LANGUAGES) {
    for (const type of TYPES) {
      const file = path.join(PATHS.normalized, `${language}-${type}.json`);
      const current = await readJson(file);

      const result = await compareCollection(language, type, current);
      report.collections[`${language}/${type}`] = result;

      report.totals.added += result.added.length;
      report.totals.modified += result.modified.length;
      report.totals.removed += result.removed.length;

      console.log(
        `${language}/${type}: +${result.added.length} ` +
        `~${result.modified.length} -${result.removed.length}`
      );
    }
  }

  await writeJson(
    path.join(PATHS.data, "change-report.json"),
    report
  );

  console.log(
    `\nTotal: +${report.totals.added} ` +
    `~${report.totals.modified} -${report.totals.removed}`
  );

  return report;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runComparison().catch(error => {
    console.error("Compare failed:", error.message);
    process.exit(1);
  });
}
