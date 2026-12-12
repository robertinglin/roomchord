import { afterEach, describe, expect, it, vi } from "vitest";
import { GIF_RATE_LIMITED, gifsSoResults, searchGifs, trendingGifs } from "./gifSearch";

const hash = (char: string) => char.repeat(64);
const items = [
  { id: "1", title: "Clap GIF", width: 498, height: 354, gifUrl: `https://media.gifs.so/assets/${hash("a")}.gif`, thumbnailUrl: `https://media.gifs.so/assets/${hash("b")}.png`, sourceUrl: "https://tenor.com/view/clap" },
  { id: "2", gifUrl: "https://evil.example/x.gif" }
];

describe("gif search", () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it("keeps only gifs.so media and previews animated", () => {
    expect(gifsSoResults({ items })).toEqual([expect.objectContaining({
      id: "gs:1",
      url: `https://media.gifs.so/assets/${hash("a")}.gif`,
      previewUrl: `https://media.gifs.so/assets/${hash("a")}.gif`,
      attributionUrl: "https://tenor.com/view/clap"
    })]);
  });

  it("searches gifs.so without cookies and ignores sponsor cards", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ items, sponsors: [{ id: "ad" }] })));
    vi.stubGlobal("fetch", fetchMock);
    expect(await searchGifs("Applause Search")).toHaveLength(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/^https:\/\/gifs\.so\/api\/rest\/gifs\?/);
    expect(url).toContain("query=applause+search");
    expect(init.credentials).toBe("omit");
    expect(init.referrerPolicy).toBe("no-referrer");
  });

  it("loads trending with no query", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ items })));
    vi.stubGlobal("fetch", fetchMock);
    expect(await trendingGifs()).toHaveLength(1);
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).not.toContain("query=");
  });

  it("reports rate limiting plainly", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 429 })));
    await expect(searchGifs("rate limited term")).rejects.toThrow(GIF_RATE_LIMITED);
  });
});
