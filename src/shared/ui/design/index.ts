/**
 * Barrel for the Mosh design system — one component per file under this
 * folder. Import atoms/sections from here:
 *   import { Button, ChatMessage, AppShell } from "@shared/ui/design";
 *
 * Primitives
 */
export { Glyph } from "./Glyph";
export * from "./icons";

// Status & identity
export { StatusDot } from "./StatusDot";
export type { DotTone } from "./StatusDot";
export { ConnPill } from "./ConnPill";
export { Wordmark } from "./Wordmark";
export { Avatar } from "./Avatar";
export type { PresenceStatus, AvatarSize } from "./Avatar";
export { Badge } from "./Badge";
export { RoleChip } from "./RoleChip";

// Sidebar atoms
export { SidebarHead } from "./SidebarHead";
export { SearchInput } from "./SearchInput";
export { GroupHeading } from "./GroupHeading";
export { DropLine } from "./DropLine";
export { ChannelGroup } from "./ChannelGroup";
export { ChannelCreateForm } from "./ChannelCreateForm";
export { ChannelRow } from "./ChannelRow";
export { VoiceMember } from "./VoiceMember";
export { VoiceMembers } from "./VoiceMembers";
export { DirectMessageRow } from "./DirectMessageRow";
export { NavRow } from "./NavRow";
export { ToolButton } from "./ToolButton";
export { UserFoot } from "./UserFoot";

// Generic controls
export { Button } from "./Button";
export type {
  ButtonSize,
  ButtonTone,
  ButtonVariant,
  ButtonShape,
  VoiceState,
} from "./Button";

// Message atoms
export { Mention } from "./Mention";
export { RoleTag } from "./RoleTag";
export { Reaction } from "./Reaction";
export { Reactions } from "./Reactions";
export { DaySeparator } from "./DaySeparator";
export { NewSeparator } from "./NewSeparator";
export { EmbedCard } from "./EmbedCard";
export { CodeBlock, codeTokens } from "./CodeBlock";
export { ChatMessage, MessageBody, InlineCode } from "./ChatMessage";
export { TypingIndicator } from "./TypingIndicator";
export { MessageList } from "./MessageList";
export { NewMessagesButton } from "./NewMessagesButton";

// Chat column atoms
export { Composer } from "./Composer";
export { ConnBanner } from "./ConnBanner";
export { ChatHeader } from "./ChatHeader";
export { EmptyState } from "./EmptyState";
export { VoiceTile } from "./VoiceTile";
export { VoiceStage } from "./VoiceStage";
export { StateCard } from "./StateCard";
export { LoadingStage } from "./LoadingStage";

// Member rail atoms
export { RailMember } from "./RailMember";
export { RailGroup } from "./RailGroup";

// Composed sections
export { Sidebar } from "./Sidebar";
export { ChatColumn } from "./ChatColumn";
export { MemberRail } from "./MemberRail";
export { AppShell } from "./AppShell";
