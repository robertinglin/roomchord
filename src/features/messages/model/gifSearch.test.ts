import { afterEach, describe, expect, it, vi } from "vitest";
import { gifsSoResults, klipyResults, searchGifs } from "./gifSearch";

const gifItem = (slug: string) => ({
  slug,
  title: `${slug} title`,
  type: "gif",
  file: {
    md: { gif: { url: `https://static.klipy.com/${slug}/md.gif`, width: 320, height: 240 } },
    sm: { webp: { url: `https://static.klipy.com/${slug}/sm.webp`, width: 160, height: 120 } }
  }
});

describe("gif search", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("maps KLIPY items to sendable .gif URLs and skips ads", () => {
    const results = klipyResults({ data: { data: [gifItem("wave"), { type: "ad", width: 300, height: 50 }, { slug: "bad", file: { md: { gif: { url: "http://insecure/x.gif" } } } }] } });
    expect(results).toEqual([expect.objectContaining({ id: "kl:wave", url: "https://static.klipy.com/wave/md.gif", previewUrl: "https://static.klipy.com/wave/sm.webp", source: "klipy", width: 320, height: 240 })]);
  });

  it("uses KLIPY when a key is configured", async () => {
    vi.stubEnv("VITE_KLIPY_API_KEY", "test_key_123456");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ result: true, data: { data: [gifItem("party")] } })));
    vi.stubGlobal("fetch", fetchMock);
    const results = await searchGifs("party time klipy");
    expect(results[0].url).toBe("https://static.klipy.com/party/md.gif");
    const url = String((fetchMock.mock.calls[0] as unknown[])[0]);
    expect(url).toMatch(/^https:\/\/api\.klipy\.com\/api\/v1\/test_key_123456\/gifs\/search\?/);
    expect(url).toContain("q=party+time+klipy");
    expect(url).toContain("customer_id=");
  });

  it("falls back to open sources when KLIPY fails", async () => {
    vi.stubEnv("VITE_KLIPY_API_KEY", "test_key_123456");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => String(input).includes("klipy")
      ? new Response("{}", { status: 404 })
      : String(input).includes("gifs.so") ? new Response("{}", { status: 429 })
      : new Response(JSON.stringify({ results: Array.from({ length: 6 }, (_, index) => ({ id: `o${index}`, url: `https://upload.wikimedia.org/${index}.gif`, title: "cat" })) })));
    vi.stubGlobal("fetch", fetchMock);
    const results = await searchGifs("fallback cat");
    expect(results).toHaveLength(6);
    expect(results[0].source).toBe("openverse");
  });

  it("uses gifs.so without a key and ignores sponsor cards and foreign media", async () => {
    const hash = "a".repeat(64);
    const items = [
      { id: "1", title: "Clap GIF", width: 498, height: 354, gifUrl: `https://media.gifs.so/assets/${hash}.gif`, thumbnailUrl: `https://media.gifs.so/assets/${"b".repeat(64)}.png`, sourceUrl: "https://tenor.com/view/clap" },
      { id: "2", gifUrl: "https://evil.example/x.gif" }
    ];
    expect(gifsSoResults({ items })).toEqual([expect.objectContaining({ id: "gs:1", url: `https://media.gifs.so/assets/${hash}.gif`, previewUrl: `https://media.gifs.so/assets/${hash}.gif`, source: "gifsso" })]);
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ items, sponsors: [{ id: "ad" }] })));
    vi.stubGlobal("fetch", fetchMock);
    const results = await searchGifs("applause gifsso");
    expect(results).toHaveLength(1);
    const url = String((fetchMock.mock.calls[0] as unknown[])[0]);
    expect(url).toMatch(/^https:\/\/gifs\.so\/api\/rest\/gifs\?/);
    expect(url).toContain("query=applause+gifsso");
  });
});
