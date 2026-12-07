import React, { useEffect, useMemo, useRef, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { createPortal } from "react-dom";
import { tokens } from "./theme.stylex";
import { useMenuFocus } from "./useMenuFocus";

export type MemberContextMenuAction = {
  disabled?: boolean;
  id: string;
  label: string;
  onSelect: () => void;
};

type ContextMenuItem = {
  ariaLabel?: string;
  disabled?: boolean;
  icon?: string;
  id: string;
  label: string;
  meta?: string;
  onSelect?: () => void;
  sectionBefore?: boolean;
  variant?: "danger";
};

type MenuPosition = { x: number; y: number };

const styles = stylex.create({
  target: {
    display: "block",
    minWidth: 0,
    width: "100%",
    overflow: "visible",
  },
  shroud: {
    position: "fixed",
    inset: 0,
    zIndex: 70,
    backgroundColor: "transparent",
  },
  menu: {
    position: "fixed",
    zIndex: 71,
    width: "min(224px, calc(100vw - 16px))",
    maxHeight: "calc(var(--mosh-viewport-height, 100dvh) - 16px)",
    overflowY: "auto",
    overscrollBehaviorY: "contain",
    display: "grid",
    gap: "4px",
    padding: "8px",
    borderRadius: tokens.radiusPanel,
    backgroundColor: tokens.surfaceDeep,
    boxShadow: tokens.elevPanel,
  },
  header: {
    minWidth: 0,
    padding: "8px",
    color: tokens.quiet,
    fontSize: "11px",
    fontWeight: 800,
    textTransform: "uppercase",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  item: {
    minHeight: "36px",
    padding: "0 8px",
    border: 0,
    borderRadius: tokens.radiusItem,
    color: tokens.muted,
    backgroundColor: "transparent",
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    alignItems: "center",
    gap: "8px",
    textAlign: "left",
    fontWeight: 700,
    cursor: "pointer",
    "@media (max-width: 767px), (pointer: coarse)": { minHeight: "44px" },
    ":hover": {
      color: tokens.fg,
      backgroundColor: tokens.panelHover,
    },
    ":focus": {
      color: tokens.fg,
      backgroundColor: tokens.panelHover,
      outline: "none",
    },
    ":disabled": {
      cursor: "default",
      opacity: 0.45,
    },
  },
  sectionedItem: {
    marginTop: "4px",
    paddingTop: "4px",
    borderTop: `1px solid ${tokens.borderSoft}`,
  },
  dangerItem: {
    color: tokens.danger,
  },
  itemCopy: {
    minWidth: 0,
    display: "grid",
    gap: "2px",
  },
  itemLabel: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: "13px",
  },
  itemMeta: {
    minWidth: 0,
    color: tokens.quiet,
    fontSize: "11px",
    fontWeight: 600,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  icon: {
    color: tokens.quiet,
    fontSize: "15px",
    fontWeight: 900,
  },
});

export function MemberContextMenu({
  additionalActions = [],
  openOnClick = false,
  children,
  currentUserId,
  memberId,
  memberName,
  onBlock,
  blockLabel = "Block",
  onDirectMessage,
  onEditNickname,
  onEditNote,
  onIgnore,
  ignoreLabel = "Ignore",
  onInvite,
  onMention,
  onOpenModView,
  onOpenProfile,
  onRemoveFriend,
  onStartCall
}: {
  openOnClick?: boolean;
  additionalActions?: MemberContextMenuAction[];
  blockLabel?: string;
  children: React.ReactNode;
  currentUserId?: string;
  memberId?: string;
  memberName: string;
  onBlock?: (memberId: string) => void;
  onDirectMessage?: (memberId: string) => void;
  onEditNickname?: (memberId: string) => void;
  onEditNote?: (memberId: string) => void;
  onIgnore?: (memberId: string) => void;
  ignoreLabel?: string;
  onInvite?: (memberId: string) => void;
  onMention?: (memberId: string, memberName: string) => void;
  onOpenModView?: (memberId: string) => void;
  onOpenProfile?: (memberId: string) => void;
  onRemoveFriend?: (memberId: string) => void;
  onStartCall?: (memberId: string) => void;
}) {
  const [position, setPosition] = useState<MenuPosition | undefined>();
  const menuRef = useRef<HTMLDivElement>(null);
  const handleMenuKeys = useMenuFocus(Boolean(position), menuRef, () => setPosition(undefined));
  const menuItems = useMemo<ContextMenuItem[]>(() => {
    const activeActions = additionalActions.filter((action) => !action.disabled);
    const roleAction = activeActions.find((action) => action.id === "set-roles");
    const isOtherMember = Boolean(memberId && memberId !== currentUserId);
    const canMessage = Boolean(isOtherMember && onDirectMessage);
    const canManageRoles = Boolean(roleAction);
    const actionItems = activeActions.map((action, index) => ({
      ariaLabel: action.label,
      id: action.id,
      label: action.label,
      onSelect: action.onSelect,
      sectionBefore: index === 0
    }));
    return [
      { disabled: !memberId || !onOpenProfile, id: "profile", label: "Profile", onSelect: memberId ? () => onOpenProfile?.(memberId) : undefined },
      { disabled: !memberId || !onMention, id: "mention", label: "Mention", onSelect: memberId ? () => onMention?.(memberId, memberName) : undefined },
      {
        ariaLabel: canMessage ? "Send DM" : undefined,
        disabled: !canMessage,
        id: "message",
        label: "Message",
        onSelect: canMessage && memberId ? () => onDirectMessage?.(memberId) : undefined
      },
      { disabled: !isOtherMember || !onStartCall, id: "start-call", label: "Start a Call", onSelect: memberId ? () => onStartCall?.(memberId) : undefined },
      { disabled: !memberId || !onEditNote, id: "edit-note", label: "Edit Note", meta: "Member profile", onSelect: memberId ? () => onEditNote?.(memberId) : undefined },
      { disabled: !isOtherMember || !onEditNickname, id: "nickname", label: "Add Friend Nickname", onSelect: memberId ? () => onEditNickname?.(memberId) : undefined },
      ...actionItems,
      { disabled: true, icon: "›", id: "apps", label: "Apps", sectionBefore: actionItems.length === 0 },
      { disabled: !isOtherMember || !onInvite, icon: "›", id: "invite", label: "Invite to Server", onSelect: memberId ? () => onInvite?.(memberId) : undefined },
      { disabled: !isOtherMember || !onRemoveFriend, id: "remove-friend", label: "Remove Friend", onSelect: memberId ? () => onRemoveFriend?.(memberId) : undefined },
      { disabled: !isOtherMember || !onIgnore, id: "ignore", label: ignoreLabel, onSelect: memberId ? () => onIgnore?.(memberId) : undefined },
      { disabled: !isOtherMember || !onBlock, id: "block", label: blockLabel, onSelect: memberId ? () => onBlock?.(memberId) : undefined, variant: "danger" },
      { disabled: !canManageRoles, icon: "›", id: "roles", label: "Roles", onSelect: roleAction?.onSelect, sectionBefore: true },
      { disabled: !memberId || !onOpenModView, id: "mod-view", label: "Open in Mod View", onSelect: memberId ? () => onOpenModView?.(memberId) : undefined, sectionBefore: true }
    ];
  }, [additionalActions, blockLabel, currentUserId, ignoreLabel, memberId, memberName, onBlock, onDirectMessage, onEditNickname, onEditNote, onIgnore, onInvite, onMention, onOpenModView, onOpenProfile, onRemoveFriend, onStartCall]);

  useEffect(() => {
    if (!position) return undefined;
    const close = () => setPosition(undefined);
    const closeOnScroll = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
      close();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", closeOnScroll, true);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", closeOnScroll, true);
    };
  }, [position]);

  function openMenu(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    const menuWidth = 224;
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop || 0;
    const bottom = top + (viewport?.height || window.innerHeight);
    const menuHeight = Math.min(bottom - top - 16, 66 + menuItems.length * 48);
    const rect = event.currentTarget.getBoundingClientRect();
    setPosition({
      x: Math.max(8, Math.min(event.clientX || rect.left, window.innerWidth - menuWidth - 8)),
      y: Math.max(top + 8, Math.min(event.clientY || rect.bottom, bottom - menuHeight - 8))
    });
  }

  function selectItem(item: ContextMenuItem) {
    if (item.disabled || !item.onSelect) return;
    setPosition(undefined);
    item.onSelect();
  }

  return (
    <span {...stylex.props(styles.target)} onContextMenu={openMenu} onClick={openOnClick ? openMenu : undefined}>
      {children}
      {position ? createPortal(
        <>
          <div {...stylex.props(styles.shroud)} role="presentation" onMouseDown={() => setPosition(undefined)} />
          <div
            ref={menuRef}
            data-mosh-menu
            onKeyDown={handleMenuKeys}
            {...stylex.props(styles.menu)}
            role="menu"
            style={{ left: position.x, top: position.y }}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <div {...stylex.props(styles.header)}>{memberName}</div>
            {menuItems.map((item) => (
              <button
                aria-label={item.ariaLabel}
                {...stylex.props(styles.item, item.sectionBefore && styles.sectionedItem, item.variant === "danger" && styles.dangerItem)}
                disabled={item.disabled}
                type="button"
                role="menuitem"
                onClick={() => selectItem(item)}
                key={item.id}
              >
                <span {...stylex.props(styles.itemCopy)}>
                  <strong {...stylex.props(styles.itemLabel)}>{item.label}</strong>
                  {item.meta ? <small {...stylex.props(styles.itemMeta)}>{item.meta}</small> : null}
                </span>
                {item.icon ? <span {...stylex.props(styles.icon)}>{item.icon}</span> : null}
              </button>
            ))}
          </div>
        </>,
        document.body
      ) : null}
    </span>
  );
}
