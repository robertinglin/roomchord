import React, { useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { Button, NavRow } from "@shared/ui/design";
import { BellGlyph, BookmarkGlyph, CloseGlyph } from "@shared/ui/design/icons";
import { Modal } from "@shared/ui/Modal";
import { tokens } from "../../../shared/ui/theme.stylex";
import type { PersonalProductivityController, PersonalProductivityInput } from "../model/usePersonalProductivity";

const styles = stylex.create({
  panel: { display: "grid", gap: "18px" },
  head: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", margin: "0 0 6px" },
  heading: { margin: 0, fontSize: "11.5px", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: tokens.quiet },
  list: { display: "grid", gap: "2px" },
  item: { display: "grid", gridTemplateColumns: "28px minmax(0, 1fr) auto", alignItems: "center", gap: "10px", padding: "6px 8px", borderRadius: tokens.radiusItem, ":hover": { backgroundColor: tokens.panelHover } },
  icon: { width: "28px", height: "28px", display: "grid", placeItems: "center", borderRadius: "8px", backgroundColor: tokens.accentSoft, color: tokens.accent },
  open: { minWidth: 0, padding: 0, border: 0, background: "none", color: tokens.fg, fontSize: "14px", textAlign: "left", cursor: "pointer", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", ":hover": { textDecoration: "underline" } },
  label: { minWidth: 0, fontSize: "14px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  actions: { display: "flex", alignItems: "center", gap: "2px" },
  textAction: { border: 0, padding: "4px 8px", borderRadius: "6px", fontSize: "12px", fontWeight: 600, color: tokens.muted, backgroundColor: "transparent", cursor: "pointer", ":hover": { color: tokens.fg, backgroundColor: tokens.panelActive } },
  empty: { margin: 0, padding: "10px 8px", fontSize: "13px", color: tokens.muted },
  emptyHint: { display: "block", color: tokens.quiet, fontSize: "12px" },
  status: { margin: 0, fontSize: "12.5px", color: tokens.quiet },
  error: { margin: 0, fontSize: "13px", color: tokens.danger },
});

function reminderDueLabel(dueAt: number): string {
  const due = new Date(dueAt);
  const label = due.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return dueAt <= Date.now() ? `Due ${label}` : label;
}

export function PersonalProductivityPanel({ productivity, onOpen }: { productivity: PersonalProductivityController; onOpen?(target: PersonalProductivityInput): void }) {
  const openReminders = productivity.reminders.filter((reminder) => !reminder.completedAt && !reminder.removedAt);
  const [open, setOpen] = useState(false);
  const total = productivity.bookmarks.length + openReminders.length;
  const show = () => { setOpen(true); void productivity.refresh(); };
  const openTarget = (target: PersonalProductivityInput) => { setOpen(false); onOpen?.(target); };

  return <>
    <NavRow icon={<BookmarkGlyph size={18} />} label="Saved" hint={total ? String(total) : undefined} aria-haspopup="dialog" aria-expanded={open} onClick={show} />
    <Modal open={open} onClose={() => setOpen(false)} wide icon={<BookmarkGlyph size={20} />} title="Bookmarks & reminders" description="Messages you saved or asked to be reminded about. Only you can see these.">
      <section aria-label="Bookmarks and reminders" {...stylex.props(styles.panel)}>
        {productivity.loading ? <p role="status" {...stylex.props(styles.status)}>Loading personal items…</p> : null}
        {productivity.error ? <p role="alert" {...stylex.props(styles.error)}>{productivity.error}</p> : null}
        <div>
          <div {...stylex.props(styles.head)}>
            <h4 {...stylex.props(styles.heading)}>Bookmarks · {productivity.bookmarks.length}</h4>
            <button type="button" onClick={() => { void productivity.refresh(); }} disabled={productivity.loading} {...stylex.props(styles.textAction)}>Refresh</button>
          </div>
          {productivity.bookmarks.length ? <div {...stylex.props(styles.list)}>{productivity.bookmarks.map((bookmark) => (
            <div key={bookmark.id} {...stylex.props(styles.item)}>
              <span aria-hidden="true" {...stylex.props(styles.icon)}><BookmarkGlyph size={15} /></span>
              {onOpen ? <button type="button" aria-label="Open saved message" onClick={() => openTarget(bookmark)} {...stylex.props(styles.open)}>Saved message</button> : <span {...stylex.props(styles.label)}>Saved message</span>}
              <span {...stylex.props(styles.actions)}>
                <Button size="sm" aria-label="Remove bookmark" title="Remove bookmark" onClick={() => { void productivity.removeBookmark(bookmark.id); }}><CloseGlyph size={14} /></Button>
              </span>
            </div>
          ))}</div> : <p {...stylex.props(styles.empty)}>No bookmarks yet.<small {...stylex.props(styles.emptyHint)}>Save a message from its action menu.</small></p>}
        </div>
        <div>
          <div {...stylex.props(styles.head)}><h4 {...stylex.props(styles.heading)}>Reminders · {openReminders.length}</h4></div>
          {openReminders.length ? <div {...stylex.props(styles.list)}>{openReminders.map((reminder) => (
            <div key={reminder.id} {...stylex.props(styles.item)}>
              <span aria-hidden="true" {...stylex.props(styles.icon)}><BellGlyph size={15} /></span>
              {onOpen ? <button type="button" aria-label="Open reminder message" onClick={() => openTarget(reminder)} {...stylex.props(styles.open)}>{reminder.label || "Saved message reminder"}</button> : <span {...stylex.props(styles.label)}>{reminder.label || "Saved message reminder"}</span>}
              {Number.isFinite(reminder.dueAt) ? <time dateTime={new Date(reminder.dueAt).toISOString()} {...stylex.props(styles.emptyHint)}>{reminderDueLabel(reminder.dueAt)}</time> : null}
              <span {...stylex.props(styles.actions)}>
                {!reminder.readAt ? <button type="button" onClick={() => { void productivity.markReminderRead(reminder.id); }} {...stylex.props(styles.textAction)}>Mark read</button> : null}
                <button type="button" onClick={() => { void productivity.completeReminder(reminder.id); }} {...stylex.props(styles.textAction)}>Complete</button>
                <Button size="sm" aria-label="Remove reminder" title="Remove reminder" onClick={() => { void productivity.removeReminder(reminder.id); }}><CloseGlyph size={14} /></Button>
              </span>
            </div>
          ))}</div> : <p {...stylex.props(styles.empty)}>No reminders yet.<small {...stylex.props(styles.emptyHint)}>Set one from a message you want to revisit.</small></p>}
        </div>
      </section>
    </Modal>
  </>;
}
