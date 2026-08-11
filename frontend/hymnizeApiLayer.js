const DEFAULT_CDN_BASE =
  "https://cdn.jsdelivr.net/gh/YOUR_GITHUB_USERNAME/cac-hymnal-data@main/data";

export function createHymnalApi({
  baseUrl = DEFAULT_CDN_BASE,
  cache,
  fetchImpl = fetch
} = {}) {
  const normalizeLanguage = language =>
    language === "yoruba" ? "yoruba" : "english";

  const normalizeType = type =>
    type === "various" ? "various" : "regular";

  async function request(path) {
    const response = await fetchImpl(`${baseUrl}/${path}`, {
      headers: { accept: "application/json" }
    });

    if (!response.ok) {
      throw new Error(
        `Hymnal data request failed: ${response.status} ${path}`
      );
    }

    return response.json();
  }

  async function getDatasetIndex() {
    const key = "cac-hymnal:index";

    if (cache) {
      const cached = await cache.get(key);
      if (cached) return cached;
    }

    const data = await request("index.json");

    if (cache) await cache.set(key, data);

    return data;
  }

  async function getCatalog(language = "english", type = "regular") {
    language = normalizeLanguage(language);
    type = normalizeType(type);

    const key = `cac-hymnal:catalog:${language}:${type}`;

    if (cache) {
      const cached = await cache.get(key);
      if (cached) return cached;
    }

    const data = await request(`${language}/${type}/index.json`);

    if (cache) await cache.set(key, data);

    return data;
  }

  async function getHymn(
    id,
    {
      type = "regular",
      language = null,
      bilingual = true
    } = {}
  ) {
    type = normalizeType(type);

    if (bilingual) {
      const key = `cac-hymnal:merged:${type}:${id}`;

      if (cache) {
        const cached = await cache.get(key);
        if (cached) return cached;
      }

      const data = await request(`merged/${type}/${id}.json`);

      if (cache) await cache.set(key, data);

      return data;
    }

    language = normalizeLanguage(language);

    const key = `cac-hymnal:${language}:${type}:${id}`;

    if (cache) {
      const cached = await cache.get(key);
      if (cached) return cached;
    }

    const data = await request(`${language}/${type}/${id}.json`);

    if (cache) await cache.set(key, data);

    return data;
  }

  async function search(query, language = "english", type = "regular") {
    const catalog = await getCatalog(language, type);
    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) return catalog.hymns;

    return catalog.hymns.filter(hymn =>
      [
        hymn.id,
        hymn.title,
        hymn.category,
        hymn.meter,
        hymn.scripture
      ]
        .filter(Boolean)
        .some(value =>
          String(value).toLowerCase().includes(normalizedQuery)
        )
    );
  }

  return {
    getDatasetIndex,
    getCatalog,
    getHymn,
    search
  };
}
