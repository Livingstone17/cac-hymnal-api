export type Language = "english" | "yoruba";
export type HymnType = "regular" | "various";

export interface CacheAdapter {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  delete?(key: string): Promise<void>;
}

export interface HymnLine {
  dynamic: string | null;
  text: string;
}

export interface HymnStanza {
  no: number;
  lines: HymnLine[];
}

export interface HymnContent {
  id: number;
  language: Language;
  type: HymnType;
  category: string | null;
  meter: string | null;
  title: string;
  scripture: string | null;
  stanzas: HymnStanza[];
  chorus: HymnLine[] | null;
}

export interface MergedHymn {
  id: number;
  type: HymnType;
  english: HymnContent | null;
  yoruba: HymnContent | null;
}

export interface CatalogItem {
  id: number;
  title: string;
  category: string | null;
  meter: string | null;
  scripture: string | null;
}

export interface Catalog {
  language: Language;
  type: HymnType;
  count: number;
  hymns: CatalogItem[];
}

const DEFAULT_CDN_BASE =
  "https://cdn.jsdelivr.net/gh/YOUR_GITHUB_USERNAME/cac-hymnal-data@main/data";

export function createHymnalApi(options: {
  baseUrl?: string;
  cache?: CacheAdapter;
  fetchImpl?: typeof fetch;
} = {}) {
  const baseUrl = (
    options.baseUrl ?? DEFAULT_CDN_BASE
  ).replace(/\/$/, "");

  const fetchImpl = options.fetchImpl ?? fetch;

  async function request<T>(relativePath: string): Promise<T> {
    const response = await fetchImpl(
      `${baseUrl}/${relativePath}`,
      {
        headers: {
          accept: "application/json"
        }
      }
    );

    if (!response.ok) {
      throw new Error(
        `Hymnal data request failed: ${response.status} ${relativePath}`
      );
    }

    return response.json() as Promise<T>;
  }

  async function getCatalog(
    language: Language = "english",
    type: HymnType = "regular"
  ): Promise<Catalog> {
    const key = `cac-hymnal:catalog:${language}:${type}`;

    const cached = await options.cache?.get<Catalog>(key);
    if (cached) return cached;

    const data = await request<Catalog>(
      `${language}/${type}/index.json`
    );

    await options.cache?.set(key, data);

    return data;
  }

  async function getHymn(
    id: number,
    options_: {
      type?: HymnType;
      language?: Language;
      bilingual?: boolean;
    } = {}
  ): Promise<MergedHymn | HymnContent> {
    const type = options_.type ?? "regular";
    const bilingual = options_.bilingual ?? true;

    if (bilingual) {
      const key = `cac-hymnal:merged:${type}:${id}`;

      const cached = await options.cache?.get<MergedHymn>(key);
      if (cached) return cached;

      const data = await request<MergedHymn>(
        `merged/${type}/${id}.json`
      );

      await options.cache?.set(key, data);

      return data;
    }

    const language = options_.language ?? "english";
    const key = `cac-hymnal:${language}:${type}:${id}`;

    const cached = await options.cache?.get<HymnContent>(key);
    if (cached) return cached;

    const data = await request<HymnContent>(
      `${language}/${type}/${id}.json`
    );

    await options.cache?.set(key, data);

    return data;
  }

  async function search(
    query: string,
    language: Language = "english",
    type: HymnType = "regular"
  ): Promise<CatalogItem[]> {
    const catalog = await getCatalog(language, type);
    const q = query.trim().toLowerCase();

    if (!q) return catalog.hymns;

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
          String(value).toLowerCase().includes(q)
        )
    );
  }

  return {
    getCatalog,
    getHymn,
    search
  };
}
