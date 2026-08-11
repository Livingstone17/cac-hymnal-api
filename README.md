# CAC Hymnal Data

A static CAC hymnal dataset generated from the public Hymnize API.

## Architecture

The four Hymnize collections are fetched in parallel:

- English Regular
- English Various
- Yoruba Regular
- Yoruba Various

The canonical data remains separated by language and collection. A generated `merged/` dataset provides bilingual hymn files for applications that need an English/Yoruba language toggle.

## Pipeline

```text
Hymnize API
    ↓
fetch.js
    ↓
.cache/raw
    ↓
normalize.js
    ↓
.cache/normalized
    ↓
validate.js
    ↓
compare.js
    ↓
build.js
    ↓
data/{language}/{type}
    ↓
merge.js
    ↓
data/merged
    ↓
GitHub
    ↓
jsDelivr
    ↓
PWA
```

## Run

Requirements: Node.js 20+.

```bash
npm install
npm run sync
```

`sync` performs:

1. Fetch all four collections.
2. Normalize the API response.
3. Validate the dataset.
4. Compare it with the current committed dataset.
5. Generate language-specific files and indexes.
6. Generate bilingual merged files.

Individual commands:

```bash
npm run fetch
npm run normalize
npm run validate
npm run compare
npm run build
npm run merge
```

## Repository structure

```text
cac-hymnal-data/
├── data/
│   ├── index.json
│   ├── metadata.json
│   ├── english/
│   │   ├── regular/
│   │   │   ├── index.json
│   │   │   ├── 1.json
│   │   │   └── ...
│   │   └── various/
│   │       ├── index.json
│   │       ├── 1.json
│   │       └── ...
│   ├── yoruba/
│   │   ├── regular/
│   │   │   ├── index.json
│   │   │   ├── 1.json
│   │   │   └── ...
│   │   └── various/
│   │       ├── index.json
│   │       ├── 1.json
│   │       └── ...
│   └── merged/
│       ├── regular/
│       │   ├── index.json
│       │   ├── 1.json
│       │   └── ...
│       └── various/
│           ├── index.json
│           ├── 1.json
│           └── ...
├── frontend/
│   ├── hymnizeApiLayer.ts
│   └── README.md
├── scripts/
│   ├── fetch.js
│   ├── normalize.js
│   ├── validate.js
│   ├── compare.js
│   ├── merge.js
│   ├── build.js
│   └── lib.js
├── config.js
├── package.json
└── .github/
    └── workflows/
        └── validate.yml
```

## Canonical vs generated data

The language-specific files are the canonical dataset:

```text
data/english/...
data/yoruba/...
```

The merged files are generated convenience artifacts:

```text
data/merged/...
```

Do not manually edit generated files.

## jsDelivr

After pushing the repository to GitHub, a frontend can consume:

```text
https://cdn.jsdelivr.net/gh/YOUR_USERNAME/cac-hymnal-data@main/data/index.json
```

For production, prefer a version/tag instead of `main`:

```text
https://cdn.jsdelivr.net/gh/YOUR_USERNAME/cac-hymnal-data@v1.0.0/data/index.json
```

## Security

Do not put GitHub tokens in the frontend. If an admin UI will trigger a sync or publish operation, it should call an authenticated backend that performs the Git operation.


## Admin control server

Start the local admin server:

```bash
cp .env.example .env
# edit .env
npm run server
```

Endpoints:

```text
GET  /health
GET  /admin/changes
POST /admin/sync
POST /admin/publish
```

Admin endpoints require:

```text
x-admin-key: YOUR_ADMIN_KEY
```

`POST /admin/sync` runs the complete scraper/build pipeline and returns the change report.

`POST /admin/publish` publishes the current `data/` directory to the configured GitHub repository using the Git Trees API.

For production, do not expose a reusable static admin key directly in a public browser application. Put this server behind your application's authentication or use a server-side session.

## GitHub configuration

Create a GitHub token with access only to the target repository and put it in the server environment:

```env
GITHUB_TOKEN=...
GITHUB_OWNER=...
GITHUB_REPO=...
GITHUB_BRANCH=main
```

The publisher does not require Git to be installed on the server. It uses GitHub's REST API to create a commit containing the generated `data/` tree.

## Frontend integration

Use `frontend/hymnizeApiLayer.ts` in the PWA instead of calling Hymnize directly.

Use `frontend/adminClient.ts` only from an authenticated admin interface.

For the language toggle:

```ts
const hymn = await api.getHymn(397, {
  type: "regular",
  bilingual: true
});

const content =
  selectedLanguage === "yoruba"
    ? hymn.yoruba
    : hymn.english;
```
