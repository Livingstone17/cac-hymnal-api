import fs from "node:fs/promises";
import path from "node:path";
import { PATHS } from "../config.js";

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

const token = required("GITHUB_TOKEN");
const owner = required("GITHUB_OWNER");
const repo = required("GITHUB_REPO");
const branch = process.env.GITHUB_BRANCH || "main";
const commitMessage =
  process.env.GITHUB_COMMIT_MESSAGE || "chore: update hymn data";

const api = `https://api.github.com/repos/${owner}/${repo}`;
const headers = {
  accept: "application/vnd.github+json",
  authorization: `Bearer ${token}`,
  "x-github-api-version": "2022-11-28",
  "content-type": "application/json"
};

async function github(pathname, options = {}) {
  const response = await fetch(`${api}${pathname}`, {
    ...options,
    headers: { ...headers, ...(options.headers ?? {}) }
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      `GitHub API ${response.status}: ${body.message || response.statusText}`
    );
  }

  return body;
}

async function listFiles(dir, prefix = "") {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const relative = path.posix.join(prefix, entry.name);
    const absolute = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      files.push(...await listFiles(absolute, relative));
    } else if (entry.isFile()) {
      files.push({ absolute, relative });
    }
  }

  return files;
}

export async function publishData() {
  const ref = await github(`/git/ref/heads/${branch}`);
  const baseCommitSha = ref.object.sha;

  const baseCommit = await github(`/git/commits/${baseCommitSha}`);
  const baseTreeSha = baseCommit.tree.sha;

  const files = await listFiles(PATHS.data);
  const tree = [];

  for (const file of files) {
    const content = await fs.readFile(file.absolute, "utf8");

    tree.push({
      path: file.relative.replaceAll(path.sep, "/"),
      mode: "100644",
      type: "blob",
      content
    });
  }

  const createdTree = await github("/git/trees", {
    method: "POST",
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree
    })
  });

  const commit = await github("/git/commits", {
    method: "POST",
    body: JSON.stringify({
      message: commitMessage,
      tree: createdTree.sha,
      parents: [baseCommitSha]
    })
  });

  await github(`/git/refs/heads/${branch}`, {
    method: "PATCH",
    body: JSON.stringify({
      sha: commit.sha,
      force: false
    })
  });

  return {
    commitSha: commit.sha,
    branch,
    files: files.length,
    url: `https://github.com/${owner}/${repo}/commit/${commit.sha}`
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  publishData()
    .then(result => console.log(JSON.stringify(result, null, 2)))
    .catch(error => {
      console.error("Publish failed:", error.message);
      process.exit(1);
    });
}
