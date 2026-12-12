// GIF search straight from the browser, with no relay proxy. Requests go
// without cookies or a referrer.
//
// Sources, in order:
// 1. KLIPY, when an app key is set at build time as VITE_KLIPY_API_KEY (free
//    from partner.klipy.com, unlimited production requests).
// 2. gifs.so, a keyless reaction-GIF library (30 requests/min, 300/day per IP
//    without a key). Its sponsor cards are never shown.
// 3. Openverse and Wikimedia Commons, if both of the above fail or are rate
//    limited, so the picker never comes up empty.

export type GifResult = {
  id: string;
  url: string;
  previewUrl: string;
  title: string;
  width?: number;
  height?: number;
  source: "klipy" | "gifsso" | "openverse" | "commons";
  attributionUrl?: string;
};

const cache = new Map<string, GifResult[]>();

const REQUEST: RequestInit = { credentials: "omit", referrerPolicy: "no-referrer", cache: "default" };

export function klipyApiKey(): string {
  const key = (import.meta.env?.VITE_KLIPY_API_KEY as string | undefined)?.trim();
  return key && /^[A-Za-z0-9_-]{8,128}$/.test(key) ? key : "";
}

export function gifSearchProvider(): "klipy" | "gifsso" {
  return klipyApiKey() ? "klipy" : "gifsso";
}

type GifsSoItem = { id?: string; title?: string; width?: number; height?: number; gifUrl?: string; thumbnailUrl?: string; sourceUrl?: string };
type GifsSoResponse = { items?: GifsSoItem[] };

const GIFS_SO_MEDIA = /^https:\/\/media\.gifs\.so\/assets\/[0-9a-f]{64}\.(gif|webp|png|jpg)$/;

export function gifsSoResults(body: GifsSoResponse): GifResult[] {
  return (body.items || []).flatMap((item) => {
    if (!item.id || !item.gifUrl || !GIFS_SO_MEDIA.test(item.gifUrl)) return [];
    return [{
      id: `gs:${item.id}`,
      url: item.gifUrl,
      previewUrl: item.thumbnailUrl && GIFS_SO_MEDIA.test(item.thumbnailUrl) && item.thumbnailUrl.endsWith(".gif") ? item.thumbnailUrl : item.gifUrl,
      title: item.title || "GIF",
      width: item.width,
      height: item.height,
      source: "gifsso" as const,
      attributionUrl: safeHttps(item.sourceUrl)
    }];
  });
}

async function gifsSoRequest(query: string, limit: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ limit: String(Math.min(50, Math.max(8, limit))) });
  if (query) params.set("query", query);
  const response = await fetch(`https://gifs.so/api/rest/gifs?${params}`, { ...REQUEST, signal });
  if (!response.ok) throw new Error(`gifs.so ${response.status}`);
  return gifsSoResults(await response.json() as GifsSoResponse);
}

// KLIPY asks for a stable per-user id. Use a random id kept on this device,
// never the member id, so searches can't be tied to a room identity.
function klipyCustomerId(): string {
  const storageKey = "mosh.gif.customer";
  try {
    const existing = window.localStorage.getItem(storageKey);
    if (existing) return existing;
    const created = crypto.randomUUID();
    window.localStorage.setItem(storageKey, created);
    return created;
  } catch {
    return "anonymous";
  }
}

type KlipyFile = { url?: string; width?: number; height?: number; size?: number };
type KlipyFormats = { gif?: KlipyFile; webp?: KlipyFile; mp4?: KlipyFile };
type KlipyItem = { id?: number | string; slug?: string; title?: string; type?: string; file?: { hd?: KlipyFormats; md?: KlipyFormats; sm?: KlipyFormats; xs?: KlipyFormats } };
type KlipyResponse = { result?: boolean; data?: { data?: KlipyItem[]; has_next?: boolean } };

function safeHttps(url?: string) {
  return url && url.startsWith("https://") ? url : undefined;
}

export function klipyResults(body: KlipyResponse): GifResult[] {
  return (body.data?.data || [])
    .filter((item) => item.type !== "ad" && item.file)
    .flatMap((item) => {
      const file = item.file!;
      // Send a .gif so every client renders it inline as an image; md keeps
      // it sharp without multi-megabyte hd files.
      const full = file.md?.gif || file.sm?.gif || file.hd?.gif;
      const preview = file.sm?.webp || file.sm?.gif || file.xs?.gif || full;
      const url = safeHttps(full?.url);
      if (!url) return [];
      return [{
        id: `kl:${item.slug || item.id}`,
        url,
        previewUrl: safeHttps(preview?.url) || url,
        title: item.title || "GIF",
        width: full?.width,
        height: full?.height,
        source: "klipy" as const,
        attributionUrl: item.slug ? `https://klipy.com/gifs/${item.slug}` : undefined
      }];
    });
}

async function klipyRequest(path: "search" | "trending", key: string, params: Record<string, string>, signal?: AbortSignal) {
  const query = new URLSearchParams({ ...params, customer_id: klipyCustomerId(), content_filter: "medium", format_filter: "gif,webp" });
  const response = await fetch(`https://api.klipy.com/api/v1/${encodeURIComponent(key)}/gifs/${path}?${query}`, { ...REQUEST, signal });
  if (!response.ok) throw new Error(`klipy ${response.status}`);
  const body = await response.json() as KlipyResponse;
  if (body.result === false) throw new Error("klipy rejected the request");
  return klipyResults(body);
}

async function searchKlipy(query: string, limit: number, signal?: AbortSignal) {
  const key = klipyApiKey();
  if (!key) throw new Error("no klipy key");
  return klipyRequest("search", key, { q: query, per_page: String(Math.min(50, Math.max(8, limit))), page: "1", locale: navigatorLocale() }, signal);
}

export async function trendingGifs(options: { limit?: number; signal?: AbortSignal } = {}): Promise<GifResult[]> {
  const cached = cache.get("\0trending");
  if (cached) return cached;
  const limit = options.limit ?? 24;
  const key = klipyApiKey();
  let results: GifResult[] = [];
  if (key) {
    try {
      results = await klipyRequest("trending", key, { per_page: String(Math.min(50, Math.max(8, limit))), page: "1", locale: navigatorLocale() }, options.signal);
    } catch (error) {
      if (options.signal?.aborted) throw error;
      console.warn("[mosh.gif] KLIPY trending failed; using gifs.so", error);
    }
  }
  if (!results.length) results = await gifsSoRequest("", limit, options.signal);
  cache.set("\0trending", results);
  return results;
}

function navigatorLocale() {
  const region = (typeof navigator !== "undefined" ? navigator.language : "").split("-")[1];
  return region && /^[A-Za-z]{2}$/.test(region) ? region.toLowerCase() : "us";
}

type OpenverseResponse = { results?: Array<{ id: string; url?: string; thumbnail?: string; title?: string; width?: number; height?: number; foreign_landing_url?: string; filetype?: string }> };

async function searchOpenverse(query: string, limit: number, signal?: AbortSignal): Promise<GifResult[]> {
  const params = new URLSearchParams({ q: query, extension: "gif", page_size: String(limit), mature: "false" });
  const response = await fetch(`https://api.openverse.org/v1/images/?${params}`, { ...REQUEST, signal });
  if (!response.ok) throw new Error(`openverse ${response.status}`);
  const body = await response.json() as OpenverseResponse;
  return (body.results || [])
    .filter((item) => item.url?.startsWith("https://"))
    .map((item) => ({
      id: `ov:${item.id}`,
      url: item.url as string,
      // Thumbnails are static frames; the original animates in the grid.
      previewUrl: item.url as string,
      title: item.title || query,
      width: item.width,
      height: item.height,
      source: "openverse" as const,
      attributionUrl: item.foreign_landing_url
    }));
}

type CommonsResponse = { query?: { pages?: Record<string, { pageid: number; title?: string; imageinfo?: Array<{ url?: string; thumburl?: string; width?: number; height?: number; mime?: string; descriptionurl?: string }> }> } };

async function searchCommons(query: string, limit: number, signal?: AbortSignal): Promise<GifResult[]> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    origin: "*",
    generator: "search",
    gsrnamespace: "6",
    gsrsearch: `${query} filemime:image/gif`,
    gsrlimit: String(limit),
    prop: "imageinfo",
    iiprop: "url|size|mime",
    iiurlwidth: "240"
  });
  const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { ...REQUEST, signal });
  if (!response.ok) throw new Error(`commons ${response.status}`);
  const body = await response.json() as CommonsResponse;
  return Object.values(body.query?.pages || {})
    .map((page) => ({ page, info: page.imageinfo?.[0] }))
    .filter(({ info }) => info?.url?.startsWith("https://") && info.mime === "image/gif")
    .map(({ page, info }) => ({
      id: `wc:${page.pageid}`,
      url: info!.url as string,
      previewUrl: info!.thumburl || (info!.url as string),
      title: (page.title || query).replace(/^File:/, "").replace(/\.gif$/i, ""),
      width: info!.width,
      height: info!.height,
      source: "commons" as const,
      attributionUrl: info!.descriptionurl
    }));
}

export async function searchGifs(query: string, options: { limit?: number; signal?: AbortSignal } = {}): Promise<GifResult[]> {
  const term = query.trim().toLowerCase();
  if (!term) return [];
  const limit = options.limit ?? 24;
  const cached = cache.get(term);
  if (cached) return cached;
  let results: GifResult[] = [];
  if (klipyApiKey()) {
    try {
      results = await searchKlipy(term, limit, options.signal);
      if (results.length) {
        rememberResults(term, results);
        return results;
      }
    } catch (error) {
      if (options.signal?.aborted) throw error;
      console.warn("[mosh.gif] KLIPY search failed; using open GIF sources", error);
    }
  }
  try {
    results = await gifsSoRequest(term, limit, options.signal);
    if (results.length) {
      rememberResults(term, results);
      return results;
    }
  } catch (error) {
    if (options.signal?.aborted) throw error;
    console.warn("[mosh.gif] gifs.so search failed; using open GIF sources", error);
  }
  try {
    results = await searchOpenverse(term, limit, options.signal);
  } catch (error) {
    if (options.signal?.aborted) throw error;
  }
  if (results.length < 6) {
    try {
      const extra = await searchCommons(term, limit, options.signal);
      const seen = new Set(results.map((item) => item.url));
      results = [...results, ...extra.filter((item) => !seen.has(item.url))];
    } catch (error) {
      if (options.signal?.aborted || !results.length) throw error;
    }
  }
  rememberResults(term, results);
  return results;
}

function rememberResults(term: string, results: GifResult[]) {
  if (cache.size > 50) cache.delete(cache.keys().next().value as string);
  cache.set(term, results);
}

export const GIF_SUGGESTIONS = ["happy", "cat", "dance", "wow", "thumbs up", "laugh", "party", "facepalm"];
