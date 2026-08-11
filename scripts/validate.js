import path from "node:path";
import { LANGUAGES, TYPES, PATHS } from "../config.js";
import { readJson, datasetId } from "./lib.js";

const errors = [];
const warnings = [];

function error(message) {
  errors.push(message);
}

function warning(message) {
  warnings.push(message);
}

function validateHymn(hymn, language, type, index) {
  if (!Number.isInteger(hymn.id)) {
    error(`${language}/${type}[${index}]: invalid id`);
  }

  if (!hymn.title?.trim()) {
    error(`${datasetId(language, type, hymn.id)}: missing title`);
  }

  if (!Array.isArray(hymn.stanzas)) {
    error(`${datasetId(language, type, hymn.id)}: stanzas must be an array`);
  }

  if (Array.isArray(hymn.stanzas)) {
    for (const stanza of hymn.stanzas) {
      if (!Number.isInteger(stanza.no)) {
        error(`${datasetId(language, type, hymn.id)}: invalid stanza number`);
      }
      if (!Array.isArray(stanza.lines) || stanza.lines.length === 0) {
        warning(`${datasetId(language, type, hymn.id)}: empty stanza ${stanza.no}`);
      }
    }
  }
}

async function main() {
  const seen = new Set();

  for (const language of LANGUAGES) {
    for (const type of TYPES) {
      const file = path.join(PATHS.normalized, `${language}-${type}.json`);
      const hymns = await readJson(file);

      for (let i = 0; i < hymns.length; i++) {
        const hymn = hymns[i];
        const key = datasetId(language, type, hymn.id);

        if (seen.has(key)) {
          error(`duplicate hymn: ${key}`);
        }

        seen.add(key);
        validateHymn(hymn, language, type, i);
      }
    }
  }

  console.log(`Validation: ${seen.size} records checked`);

  for (const message of warnings) {
    console.warn(`⚠ ${message}`);
  }

  if (errors.length) {
    for (const message of errors) {
      console.error(`✗ ${message}`);
    }
    process.exit(1);
  }

  console.log("✓ validation passed");
}

main().catch(error => {
  console.error("Validation failed:", error.message);
  process.exit(1);
});
