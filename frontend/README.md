# Frontend client

This client replaces runtime calls to Hymnize with your generated jsDelivr dataset.

```ts
import { createHymnalApi } from "./hymnizeApiLayer";

const api = createHymnalApi({
  baseUrl:
    "https://cdn.jsdelivr.net/gh/YOUR_USERNAME/cac-hymnal-data@main/data"
});

const catalog = await api.getCatalog("english", "regular");

const hymn = await api.getHymn(397, {
  type: "regular",
  bilingual: true
});

const content =
  selectedLanguage === "yoruba"
    ? hymn.yoruba
    : hymn.english;
```

For IndexedDB, adapt your existing database layer to:

```ts
const api = createHymnalApi({
  cache: {
    get: key => db.get(key),
    set: (key, value) => db.set(key, value)
  }
});
```

The bilingual endpoint is useful for your language toggle because one request returns both language versions.

If you prefer maximum payload efficiency, use:

```ts
api.getHymn(397, {
  type: "regular",
  language: "english",
  bilingual: false
});
```

That downloads only one language.
