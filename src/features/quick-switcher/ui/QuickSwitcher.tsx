import React, { useMemo, useState } from "react";
import { Modal } from "@shared/ui/Modal";
import { SearchGlyph } from "@shared/ui/design/icons";

export type QuickSwitchItem = {
  id: string;
  kind: "channel" | "dm" | "member";
  label: string;
  hint?: string;
  unread?: number;
};

function score(label: string, query: string) {
  const name = label.toLowerCase();
  if (!query) return 1;
  if (name.startsWith(query)) return 3;
  if (name.split(/[\s\-_]+/).some((word) => word.startsWith(query))) return 2;
  if (name.includes(query)) return 1;
  // Loose subsequence match ("gnrl" → "general").
  let at = 0;
  for (const char of query) {
    at = name.indexOf(char, at);
    if (at < 0) return 0;
    at += 1;
  }
  return 0.5;
}

export function rankQuickSwitch(items: QuickSwitchItem[], query: string, limit = 12) {
  const term = query.trim().toLowerCase().replace(/^[#@]/, "");
  const kind = query.trim().startsWith("#") ? "channel" : query.trim().startsWith("@") ? "person" : undefined;
  return items
    .filter((item) => !kind || (kind === "channel" ? item.kind === "channel" : item.kind !== "channel"))
    .map((item, index) => ({ item, index, rank: score(item.label, term) + (item.unread ? 0.25 : 0) }))
    .filter((entry) => entry.rank > (entry.item.unread ? 0.25 : 0))
    .sort((a, b) => b.rank - a.rank || a.index - b.index)
    .slice(0, limit)
    .map((entry) => entry.item);
}

const KIND_LABEL: Record<QuickSwitchItem["kind"], string> = { channel: "Channel", dm: "Conversation", member: "Message" };

export function QuickSwitcher({ items, onSelect, onClose }: {
  items: QuickSwitchItem[];
  onSelect: (item: QuickSwitchItem) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const results = useMemo(() => rankQuickSwitch(items, query), [items, query]);
  const selected = results[Math.min(active, results.length - 1)];

  function choose(item?: QuickSwitchItem) {
    if (!item) return;
    onSelect(item);
    onClose();
  }

  return (
    <Modal open onClose={onClose} icon={<SearchGlyph size={18} />} title="Jump to" description="Type a channel or person. Start with # for channels or @ for people." closeLabel="Close quick switcher">
      <div className="quick-switcher">
        <input
          autoFocus
          className="quick-switcher-input"
          type="search"
          role="combobox"
          aria-label="Jump to a channel or conversation"
          aria-expanded="true"
          aria-controls="quick-switcher-results"
          aria-activedescendant={selected ? `quick-switch-${selected.kind}-${selected.id}` : undefined}
          placeholder="Where would you like to go?"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setActive(0); }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              if (!results.length) return;
              const step = event.key === "ArrowDown" ? 1 : -1;
              setActive((current) => (Math.min(current, results.length - 1) + step + results.length) % results.length);
            } else if (event.key === "Enter") {
              event.preventDefault();
              choose(selected);
            }
          }}
        />
        <ul id="quick-switcher-results" className="quick-switcher-results" role="listbox" aria-label="Matches">
          {results.map((item) => (
            <li
              key={`${item.kind}-${item.id}`}
              id={`quick-switch-${item.kind}-${item.id}`}
              role="option"
              aria-selected={item === selected}
              className={item === selected ? "active" : undefined}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(results.indexOf(item))}
              onClick={() => choose(item)}
            >
              <span className="quick-switcher-label">{item.kind === "channel" ? "#" : "@"}{item.label}</span>
              {item.unread ? <span className="quick-switcher-unread" aria-label={`${item.unread} unread`}>{item.unread > 99 ? "99+" : item.unread}</span> : null}
              <small>{item.hint || KIND_LABEL[item.kind]}</small>
            </li>
          ))}
          {!results.length ? <li className="quick-switcher-empty" role="presentation">Nothing matches “{query.trim()}”.</li> : null}
        </ul>
        <p className="quick-switcher-help"><kbd>↑</kbd><kbd>↓</kbd> to move, <kbd>Enter</kbd> to open, <kbd>Esc</kbd> to close</p>
      </div>
    </Modal>
  );
}
