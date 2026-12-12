import React, { useEffect, useRef, useState } from "react";
import { GIF_SUGGESTIONS, gifSearchProvider, searchGifs, trendingGifs, type GifResult } from "@features/messages/model/gifSearch";

type Props = {
  initialQuery?: string;
  onSelect: (gif: GifResult) => void;
  onClose: () => void;
};

export function GifPicker({ initialQuery = "", onSelect, onClose }: Props) {
  const provider = gifSearchProvider();
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<GifResult[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "done">("idle");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  useEffect(() => {
    const term = query.trim();
    const controller = new AbortController();
    if (!term) {
      setResults([]);
      setStatus("loading");
      trendingGifs({ signal: controller.signal })
        .then((items) => { setResults(items); setStatus("idle"); })
        .catch(() => { if (!controller.signal.aborted) setStatus("idle"); });
      return () => controller.abort();
    }
    setStatus("loading");
    const timer = window.setTimeout(() => {
      searchGifs(term, { signal: controller.signal })
        .then((items) => { setResults(items); setStatus("done"); })
        .catch(() => { if (!controller.signal.aborted) setStatus("error"); });
    }, 300);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [query, provider]);

  const sources = new Set(results.map((gif) => gif.source));
  return (
    <div className="composer-emoji-popover composer-gif-popover" role="dialog" aria-label="GIF search" onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } }}>
      <div className="composer-popover-head">
        <strong>{!query.trim() && results.length ? "Trending GIFs" : "GIFs"}</strong>
        <button type="button" aria-label="Close GIF search" onClick={onClose}>×</button>
      </div>
      <input
        ref={inputRef}
        className="gif-search-input"
        type="search"
        aria-label="Search GIFs"
        placeholder={provider === "klipy" ? "Search KLIPY" : "Search gifs.so"}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {!query.trim() ? (
        <div className="gif-suggestions">
          {GIF_SUGGESTIONS.map((term) => <button key={term} type="button" onClick={() => setQuery(term)}>{term}</button>)}
        </div>
      ) : null}
      <div className="gif-grid" aria-live="polite" aria-busy={status === "loading"}>
        {status === "loading" && !results.length ? <p className="gif-status">Searching…</p> : null}
        {status === "error" ? <p className="gif-status">GIF search isn't reachable right now. Try again in a moment.</p> : null}
        {status === "done" && !results.length ? <p className="gif-status">No GIFs found for “{query.trim()}”.</p> : null}
        {results.map((gif) => (
          <button key={gif.id} type="button" className="gif-tile" aria-label={`Send GIF: ${gif.title}`} title={gif.title} onClick={() => onSelect(gif)}>
            <img src={gif.previewUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
          </button>
        ))}
      </div>
      <p className="gif-footnote">
        {sources.has("klipy") || (provider === "klipy" && !results.length)
          ? <>Powered by <a href="https://klipy.com" target="_blank" rel="noreferrer noopener">KLIPY</a>. Searches go straight to KLIPY with no account or cookies.</>
          : sources.has("openverse") || sources.has("commons")
            ? "Openly licensed GIFs from Openverse and Wikimedia Commons. Searches go straight to them, with no account or cookies."
            : <>GIFs from <a href="https://gifs.so" target="_blank" rel="noreferrer noopener">gifs.so</a>. Searches go straight to gifs.so with no account or cookies.</>}
      </p>
    </div>
  );
}
