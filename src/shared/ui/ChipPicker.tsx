import React, { useId, useMemo, useState } from "react";

export type ChipOption = { id: string; name: string; hint?: string };

type Props = {
  label: string;
  options: ChipOption[];
  value: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  /** Ids that are always included and can't be removed (shown as locked). */
  locked?: string[];
  emptyText?: string;
};

/**
 * Pick roles or members by name. Selected items show as removable chips; the
 * search box filters the remaining options. Ids never appear in the UI.
 */
export function ChipPicker({ label, options, value, onChange, placeholder = "Search", locked = [], emptyText = "Nothing matches." }: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const byId = useMemo(() => new Map(options.map((option) => [option.id, option])), [options]);
  const selected = new Set([...locked, ...value]);
  const matches = options
    .filter((option) => !selected.has(option.id))
    .filter((option) => !query.trim() || option.name.toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, 8);

  function add(id: string) {
    onChange([...new Set([...value, id])]);
    setQuery("");
    setActive(0);
  }

  return (
    <div className="chip-picker">
      <div className="chip-picker-chips" aria-label={`${label}: selected`} role="list">
        {locked.map((id) => (
          <span key={id} role="listitem" className="chip chip-locked" title="Always has access">{byId.get(id)?.name || id}</span>
        ))}
        {value.filter((id) => !locked.includes(id)).map((id) => (
          <span key={id} role="listitem" className="chip">
            {byId.get(id)?.name || "Unknown"}
            <button type="button" aria-label={`Remove ${byId.get(id)?.name || "item"}`} onClick={() => onChange(value.filter((item) => item !== id))}>×</button>
          </span>
        ))}
      </div>
      <input
        type="search"
        aria-label={label}
        role="combobox"
        aria-expanded={open && matches.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        className="chip-picker-input"
        placeholder={placeholder}
        value={query}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(0); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") { event.preventDefault(); setActive((index) => Math.min(index + 1, matches.length - 1)); }
          else if (event.key === "ArrowUp") { event.preventDefault(); setActive((index) => Math.max(index - 1, 0)); }
          else if (event.key === "Enter" && matches[active]) { event.preventDefault(); add(matches[active].id); }
          else if (event.key === "Backspace" && !query && value.length) onChange(value.slice(0, -1));
          else if (event.key === "Escape") setOpen(false);
        }}
      />
      {open ? (
        <ul id={listId} role="listbox" className="chip-picker-list">
          {matches.length ? matches.map((option, index) => (
            <li key={option.id} role="option" aria-selected={index === active}
              onMouseDown={(event) => event.preventDefault()} onClick={() => add(option.id)}
              className={index === active ? "active" : undefined}>
              <span>{option.name}</span>{option.hint ? <small>{option.hint}</small> : null}
            </li>
          )) : <li className="chip-picker-empty" aria-disabled="true">{emptyText}</li>}
        </ul>
      ) : null}
    </div>
  );
}
