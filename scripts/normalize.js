import fs from "node:fs/promises";
import path from "node:path";
import { LANGUAGES, TYPES, PATHS } from "../config.js";
import { ensureDir, readJson, writeJson } from "./lib.js";

function normalizeLine(line) {
  return {
    dynamic: line?.dynamic ?? null,
    text: String(line?.text ?? "").trim()
  };
}

function normalizeStanza(stanza) {
  return {
    no: Number(stanza?.no),
    lines: Array.isArray(stanza?.lines)
      ? stanza.lines.map(normalizeLine).filter(line => line.text)
      : []
  };
}

function normalizeHymn(raw, language, type) {
  return {
    id: Number(raw.id),
    language,
    type,
    category: raw.category ?? null,
    meter: raw.meter ?? null,
    title: raw.title ?? "",
    scripture: raw.scripture ?? null,
    stanzas: Array.isArray(raw.stanzas)
      ? raw.stanzas.map(normalizeStanza)
      : [],
    chorus: Array.isArray(raw.chorus)
      ? raw.chorus.map(normalizeLine).filter(line => line.text)
      : raw.chorus ?? null
  };
}

async function main() {
  await ensureDir(PATHS.normalized);

  for (const language of LANGUAGES) {
    for (const type of TYPES) {
      const input = path.join(PATHS.raw, `${language}-${type}.json`);
      const output = path.join(PATHS.normalized, `${language}-${type}.json`);
      const raw = await readJson(input);

      const normalized = raw.map(hymn => normalizeHymn(hymn, language, type));

      await writeJson(output, normalized);
      console.log(`✓ normalized ${language}/${type}: ${normalized.length}`);
    }
  }

  console.log("Normalization complete.");
}

main().catch(error => {
  console.error("Normalization failed:", error.message);
  process.exit(1);
});
