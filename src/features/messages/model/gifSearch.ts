// GIF search with gifs.so, straight from the browser with no relay proxy.
// Requests go without cookies or a referrer. gifs.so needs no key (about 30
// requests/min and 300/day per IP). Its sponsor cards are never shown.

export type GifResult = {
  id: string;
  url: string;
  previewUrl: string;
  title: string;
  width?: number;
  height?: number;
  attributionUrl?: string;
};

type GifsSoItem = { id?: string; title?: string; width?: number; height?: number; gifUrl?: string; thumbnailUrl?: string; sourceUrl?: string };
type GifsSoResponse = { items?: GifsSoItem[] };

export const GIF_RATE_LIMITED = "GIF search is busy. Try again in a minute.";

const REQUEST: RequestInit = { credentials: "omit", referrerPolicy: "no-referrer", cache: "default" };
const GIFS_SO_MEDIA = /^https:\/\/media\.gifs\.so\/assets\/[0-9a-f]{64}\.(gif|webp|png|jpg)$/;
const TRENDING = "\0trending";
const cache = new Map<string, GifResult[]>();

export function gifsSoResults(body: GifsSoResponse): GifResult[] {
  return (body.items || []).flatMap((item) => {
    if (!item.id || !item.gifUrl || !GIFS_SO_MEDIA.test(item.gifUrl)) return [];
    // Some thumbnails are static PNG frames; only animated ones are used as previews.
    const preview = item.thumbnailUrl && GIFS_SO_MEDIA.test(item.thumbnailUrl) && item.thumbnailUrl.endsWith(".gif") ? item.thumbnailUrl : item.gifUrl;
    return [{
      id: `gs:${item.id}`,
      url: item.gifUrl,
      previewUrl: preview,
      title: item.title || "GIF",
      width: item.width,
      height: item.height,
      attributionUrl: item.sourceUrl?.startsWith("https://") ? item.sourceUrl : undefined
    }];
  });
}

async function request(cacheKey: string, query: string, limit: number, signal?: AbortSignal) {
  const cached = cache.get(cacheKey);
  if (cached) return cached;
  const params = new URLSearchParams({ limit: String(Math.min(50, Math.max(8, limit))) });
  if (query) params.set("query", query);
  const response = await fetch(`https://gifs.so/api/rest/gifs?${params}`, { ...REQUEST, signal });
  if (response.status === 429) throw new Error(GIF_RATE_LIMITED);
  if (!response.ok) throw new Error(`gifs.so ${response.status}`);
  const results = gifsSoResults(await response.json() as GifsSoResponse);
  if (cache.size > 50) cache.delete(cache.keys().next().value as string);
  cache.set(cacheKey, results);
  return results;
}

export function searchGifs(query: string, options: { limit?: number; signal?: AbortSignal } = {}): Promise<GifResult[]> {
  const term = query.trim().toLowerCase();
  if (!term) return Promise.resolve([]);
  return request(term, term, options.limit ?? 24, options.signal);
}

export function trendingGifs(options: { limit?: number; signal?: AbortSignal } = {}): Promise<GifResult[]> {
  return request(TRENDING, "", options.limit ?? 24, options.signal);
}

export const GIF_SUGGESTIONS = ["happy", "cat", "dance", "wow", "thumbs up", "laugh", "party", "facepalm"];
