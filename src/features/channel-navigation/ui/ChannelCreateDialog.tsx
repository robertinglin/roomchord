import React, { useEffect, useId, useRef, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import type { ChannelCategory, ChannelVisibility, RoleDefinition } from "@entities/chat/model/types";
import { orderedChannelCategories } from "@entities/chat/model/channelGroups";
import { HashGlyph, PlusGlyph } from "@shared/ui/design";
import { Modal } from "@shared/ui/Modal";
import { button } from "@shared/ui/manage.styles";
import { tokens } from "../../../shared/ui/theme.stylex";

type MemberOption = { id: string; name: string };
type DialogKind = "category" | "channel" | "voice";

export type ChannelCreateInput = {
  name: string;
  topic?: string;
  categoryId?: string;
  visibility?: ChannelVisibility;
  allowedRoleIds?: string[];
  allowedMemberIds?: string[];
};

export type CategoryCreateInput = {
  name: string;
  position?: number;
  visibility?: ChannelVisibility;
  allowedRoleIds?: string[];
  allowedMemberIds?: string[];
};

const styles = stylex.create({
  fields: { display: "grid", gap: "14px" },
  field: { display: "grid", minWidth: 0, gap: "6px" },
  label: { color: tokens.quiet, fontSize: "11px", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" },
  input: { width: "100%", minWidth: 0, boxSizing: "border-box", height: "44px", padding: "0 11px", border: `1px solid ${tokens.border}`, borderRadius: tokens.radiusItem, color: tokens.fg, backgroundColor: tokens.fieldBg, outline: "none", fontSize: "16px", ":focus": { borderColor: tokens.accent } },
  select: { width: "100%", minWidth: 0, boxSizing: "border-box", height: "44px", padding: "0 9px", border: `1px solid ${tokens.border}`, borderRadius: tokens.radiusItem, color: tokens.fg, backgroundColor: tokens.fieldBg, outline: "none", fontSize: "16px" },
  access: { display: "grid", gap: "8px", padding: "12px", border: `1px solid ${tokens.borderSoft}`, borderRadius: tokens.radiusItem, backgroundColor: tokens.surfaceDeep },
  accessTitle: { margin: 0, color: tokens.muted, fontSize: "12px", fontWeight: 650 },
  options: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))", gap: "6px" },
  option: { display: "flex", alignItems: "center", gap: "8px", minWidth: 0, padding: "7px 8px", borderRadius: tokens.radiusItem, color: tokens.muted, fontSize: "13px", cursor: "pointer", ":hover": { color: tokens.fg, backgroundColor: tokens.panelHover } },
  optionText: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  hint: { margin: 0, color: tokens.quiet, fontSize: "12px", lineHeight: 1.45 },
});

function activeRoleDefinitions(roles: RoleDefinition[]) {
  return roles.filter((role) => !role.archivedAt).sort((left, right) => String(left.name || left.id).localeCompare(String(right.name || right.id)));
}

export function ChannelCreateDialog({
  kind,
  open,
  categories = [],
  defaultCategoryId,
  roles = [],
  members = [],
  onClose,
  onCreateCategory,
  onCreateChannel,
  onCreateVoice,
}: {
  kind: DialogKind;
  open: boolean;
  categories?: ChannelCategory[];
  defaultCategoryId?: string;
  roles?: RoleDefinition[];
  members?: MemberOption[];
  onClose: () => void;
  onCreateCategory?: (input: CategoryCreateInput) => void | Promise<void>;
  onCreateChannel?: (input: ChannelCreateInput) => void | Promise<void>;
  onCreateVoice?: (input: { name: string; categoryId: string }) => void | Promise<void>;
}) {
  const previousFocus = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current) {
    previousFocus.current = typeof document !== "undefined" && document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  wasOpen.current = open;
  const formId = useId();
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [categoryId, setCategoryId] = useState(defaultCategoryId || "");
  const [visibility, setVisibility] = useState<ChannelVisibility>("public");
  const [allowedRoleIds, setAllowedRoleIds] = useState<string[]>([]);
  const [allowedMemberIds, setAllowedMemberIds] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (!open) return;
    setName("");
    setTopic("");
    setCategoryId(defaultCategoryId || "");
    setVisibility("public");
    setAllowedRoleIds([]);
    setAllowedMemberIds([]);
    setPending(false);
  }, [defaultCategoryId, kind, open]);

  useEffect(() => {
    if (!open) return;
    return () => {
      // The menu item that opened this dialog is gone by now; fall back to the menu trigger.
      if (document.activeElement === document.body || !document.activeElement?.isConnected) {
        const target = previousFocus.current?.isConnected ? previousFocus.current : document.querySelector<HTMLElement>('#mosh-navigation button[aria-label="Create channel or category"]');
        target?.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;
  const isCategory = kind === "category";
  const isVoice = kind === "voice";
  const cleanName = name.trim().replace(/^#/, "");
  const roleOptions = activeRoleDefinitions(roles);
  const sortedCategories = orderedChannelCategories(categories);

  function toggle(values: string[], value: string, setter: (next: string[]) => void) {
    setter(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!cleanName || pending) return;
    setPending(true);
    setSubmitError("");
    try {
      if (isCategory) await onCreateCategory?.({
        name: cleanName,
        visibility,
        allowedRoleIds: visibility === "private" ? allowedRoleIds : [],
        allowedMemberIds: visibility === "private" ? allowedMemberIds : [],
      });
      else if (isVoice) await onCreateVoice?.({ name: cleanName, categoryId });
      else await onCreateChannel?.({
        name: cleanName,
        topic: topic.trim() || undefined,
        categoryId: categoryId || undefined,
        visibility,
        allowedRoleIds: visibility === "private" ? allowedRoleIds : [],
        allowedMemberIds: visibility === "private" ? allowedMemberIds : [],
      });
      onClose();
    } catch (cause) {
      console.warn("Creating channel failed:", cause);
      setSubmitError(isCategory ? "The category couldn't be created. Try again." : "The channel couldn't be created. Try again.");
    } finally {
      setPending(false);
    }
  }

  const title = isCategory ? "Create category" : isVoice ? "Create voice channel" : "Create channel";
  return (
    <Modal
      open
      onClose={onClose}
      icon={<HashGlyph size={18} />}
      title={title}
      description={isCategory ? "Organize channels into a new section." : isVoice ? "Add an audio room to a category." : "Add a text channel with its topic and access rules."}
      footer={<>
        <button type="button" {...stylex.props(button.btn, button.secondary)} onClick={onClose}>Cancel</button>
        <button type="submit" form={formId} {...stylex.props(button.btn, button.primary)} disabled={!cleanName || pending || isVoice && !categoryId}><PlusGlyph size={15} />{pending ? "Creating…" : title}</button>
      </>}
    >
        <form id={formId} aria-label={title} onSubmit={submit}>
          <div {...stylex.props(styles.fields)}>
            <label {...stylex.props(styles.field)}>
              <span {...stylex.props(styles.label)}>{isCategory ? "Category name" : isVoice ? "Voice channel name" : "Channel name"}</span>
              <input autoFocus aria-label={isCategory ? "Category name" : isVoice ? "Voice channel name" : "Channel name"} {...stylex.props(styles.input)} value={name} onChange={(event) => setName(event.target.value)} placeholder={isCategory ? "category-name" : isVoice ? "Design review" : "channel-name"} />
            </label>
            {isCategory ? <>
              <label {...stylex.props(styles.field)}><span {...stylex.props(styles.label)}>Visibility</span><select aria-label="Category visibility" {...stylex.props(styles.select)} value={visibility} onChange={(event) => setVisibility(event.target.value as ChannelVisibility)}><option value="public">Public — everyone can view</option><option value="private">Private — selected roles and users</option></select></label>
              {visibility === "private" ? <section {...stylex.props(styles.access)} aria-label="Private category access">
                <h3 {...stylex.props(styles.accessTitle)}>Who can view channels in this category?</h3>
                {roleOptions.length ? <div><span {...stylex.props(styles.label)}>Roles</span><div {...stylex.props(styles.options)}>{roleOptions.map((role) => <label key={role.id} {...stylex.props(styles.option)}><input type="checkbox" checked={allowedRoleIds.includes(role.id)} onChange={() => toggle(allowedRoleIds, role.id, setAllowedRoleIds)} /><span {...stylex.props(styles.optionText)}>{role.name}</span></label>)}</div></div> : null}
                {members.length ? <div><span {...stylex.props(styles.label)}>Users</span><div {...stylex.props(styles.options)}>{members.map((member) => <label key={member.id} {...stylex.props(styles.option)}><input type="checkbox" checked={allowedMemberIds.includes(member.id)} onChange={() => toggle(allowedMemberIds, member.id, setAllowedMemberIds)} /><span {...stylex.props(styles.optionText)}>{member.name}</span></label>)}</div></div> : null}
                {!roleOptions.length && !members.length ? <p {...stylex.props(styles.hint)}>No role or user options are available yet. Administrators retain access automatically.</p> : <p {...stylex.props(styles.hint)}>Administrators retain access automatically.</p>}
              </section> : null}
            </> : (
              <>
                {!isVoice ? <label {...stylex.props(styles.field)}><span {...stylex.props(styles.label)}>Topic <small>(optional)</small></span><input aria-label="Channel topic" {...stylex.props(styles.input)} value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="What's this channel for?" /></label> : null}
                {sortedCategories.length ? <label {...stylex.props(styles.field)}><span {...stylex.props(styles.label)}>Category</span><select aria-label="Channel category" {...stylex.props(styles.select)} value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>{sortedCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label> : null}
                {!isVoice ? <label {...stylex.props(styles.field)}><span {...stylex.props(styles.label)}>Visibility</span><select aria-label="Channel visibility" {...stylex.props(styles.select)} value={visibility} onChange={(event) => setVisibility(event.target.value as ChannelVisibility)}><option value="public">Public — everyone can view</option><option value="private">Private — selected roles and users</option></select></label> : null}
                {!isVoice && visibility === "private" ? <section {...stylex.props(styles.access)} aria-label="Private channel access">
                  <h3 {...stylex.props(styles.accessTitle)}>Who can view this channel?</h3>
                  {roleOptions.length ? <div><span {...stylex.props(styles.label)}>Roles</span><div {...stylex.props(styles.options)}>{roleOptions.map((role) => <label key={role.id} {...stylex.props(styles.option)}><input type="checkbox" checked={allowedRoleIds.includes(role.id)} onChange={() => toggle(allowedRoleIds, role.id, setAllowedRoleIds)} /><span {...stylex.props(styles.optionText)}>{role.name}</span></label>)}</div></div> : null}
                  {members.length ? <div><span {...stylex.props(styles.label)}>Users</span><div {...stylex.props(styles.options)}>{members.map((member) => <label key={member.id} {...stylex.props(styles.option)}><input type="checkbox" checked={allowedMemberIds.includes(member.id)} onChange={() => toggle(allowedMemberIds, member.id, setAllowedMemberIds)} /><span {...stylex.props(styles.optionText)}>{member.name}</span></label>)}</div></div> : null}
                  {!roleOptions.length && !members.length ? <p {...stylex.props(styles.hint)}>No role or user options are available yet. Administrators retain access automatically.</p> : <p {...stylex.props(styles.hint)}>Administrators retain access automatically.</p>}
                </section> : null}
              </>
            )}
          </div>
          {submitError ? <p role="alert" {...stylex.props(styles.hint)}>{submitError}</p> : null}
        </form>
    </Modal>
  );
}

export default ChannelCreateDialog;
