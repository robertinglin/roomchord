import React from "react";
import { Glyph } from "./Glyph";

/**
 * Named icon components. Each renders a `<Glyph>` with a fixed path body, so
 * callers pass only `size`. Stroke language (1.8px, round) is owned by Glyph;
 * bodies here are bare geometry.
 *
 * Note: `MicOff`, `ExternalLink`, `WordmarkSquiggle` carry semantic meaning
 * (color override / non-24x18 box) and accept extra props where needed.
 */

type IconProps = { size?: number; className?: string };

export function SpeakerGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1Z" />
      <path d="M16 9a3 3 0 0 1 0 6" />
    </Glyph>
  );
}

export function HashGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M9.25 4.5 7.75 19.5" />
      <path d="M16.25 4.5 14.75 19.5" />
      <path d="M5 9h15" />
      <path d="M4 15h15" />
    </Glyph>
  );
}

export function MicGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </Glyph>
  );
}

export function MicOffGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
      <path d="m3 3 18 18" />
    </Glyph>
  );
}

export function BellGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </Glyph>
  );
}

export function PinGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M12 17v5M9 10.8V4h6v6.8l3 3.2H6l3-3.2Z" />
    </Glyph>
  );
}

export function AttachGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M21 12.5 12.5 21a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8" />
    </Glyph>
  );
}

export function GifGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M7 9v6M11 9v6M11 12h2.5M16 9v6M16 9h2M16 12h1.5" />
    </Glyph>
  );
}

export function SmileGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" />
    </Glyph>
  );
}

export function ReplyGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M9 17l-5-5 5-5M4 12h11a5 5 0 0 1 5 5v2" />
    </Glyph>
  );
}

export function MoreGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </Glyph>
  );
}

export function MenuGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M3 6h18M3 12h18M3 18h18" />
    </Glyph>
  );
}

export function CloseGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M6 6 18 18" />
      <path d="M18 6 6 18" />
    </Glyph>
  );
}

export function DirectMessageGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <circle cx="12" cy="8.25" r="3.25" />
      <path d="M5.25 19.5c1.2-3.15 3.45-4.75 6.75-4.75s5.55 1.6 6.75 4.75" />
    </Glyph>
  );
}

export function LeaveGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M3 11h13a4 4 0 0 1 0 8h-3M3 11l4-4M3 11l4 4" />
    </Glyph>
  );
}

export function SearchGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </Glyph>
  );
}

export function SendGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M22 2 11 13M22 2l-7 20-4-9-9-4Z" />
    </Glyph>
  );
}

export function PlusGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M12 5v14M5 12h14" />
    </Glyph>
  );
}

export function ChevronGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="m9 6 6 6-6 6" />
    </Glyph>
  );
}

export function GearGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
      <path d="M17.85 12.9a7.8 7.8 0 0 0 .05-1.4l2.05-1.55-2-3.46-2.42 1a8 8 0 0 0-1.2-.7L14 3.5h-4l-.34 3.28a8 8 0 0 0-1.2.7l-2.42-1-2 3.46L6.09 11.5a7.8 7.8 0 0 0 .05 1.4l-2.1 1.6 2 3.46 2.48-1.03c.38.27.78.5 1.22.67L10 20.5h4l.26-2.9c.44-.18.85-.4 1.22-.67l2.48 1.03 2-3.46-2.1-1.6Z" />
    </Glyph>
  );
}

export function ExternalLinkGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M12 19l7-7-2-2-5 5-3-3-2 2Z" />
      <path d="M5 3h14v4M5 21H3V3" />
    </Glyph>
  );
}

export function HeadphonesGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M4.5 13v-1.5a7.5 7.5 0 0 1 15 0V13" />
      <path d="M6.25 13h1.5a1.5 1.5 0 0 1 1.5 1.5V18a1.5 1.5 0 0 1-1.5 1.5h-.5A2.75 2.75 0 0 1 4.5 16.75V14.75A1.75 1.75 0 0 1 6.25 13Z" />
      <path d="M17.75 13h-1.5a1.5 1.5 0 0 0-1.5 1.5V18a1.5 1.5 0 0 0 1.5 1.5h.5a2.75 2.75 0 0 0 2.75-2.75V14.75A1.75 1.75 0 0 0 17.75 13Z" />
    </Glyph>
  );
}

export function VideoGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <rect x="2" y="6" width="14" height="12" rx="2" />
      <path d="m22 8-6 4 6 4V8Z" />
    </Glyph>
  );
}

export function ScreenGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <rect x="2" y="4" width="20" height="13" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </Glyph>
  );
}

export function AtGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <circle cx="12" cy="12" r="4" />
      <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
    </Glyph>
  );
}

export function AppsGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <rect x="4" y="4" width="6" height="6" rx="1.5" />
      <rect x="14" y="4" width="6" height="6" rx="1.5" />
      <rect x="4" y="14" width="6" height="6" rx="1.5" />
      <rect x="14" y="14" width="6" height="6" rx="1.5" />
    </Glyph>
  );
}

export function InboxGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M3 13h5l1.5 3h5L16 13h5" />
      <path d="M5.5 5h13L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Z" />
    </Glyph>
  );
}

export function PeopleGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.4a6.5 6.5 0 0 1 3.5 5.6" />
    </Glyph>
  );
}

export function BookmarkGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M6 3h12v18l-6-4.5L6 21Z" />
    </Glyph>
  );
}

export function PhoneGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M5 3h3.5l2 5-2.5 1.5a11 11 0 0 0 6.5 6.5l1.5-2.5 5 2V19a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2Z" />
    </Glyph>
  );
}

export function HangUpGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path transform="rotate(135 12 12)" d="M5 3h3.5l2 5-2.5 1.5a11 11 0 0 0 6.5 6.5l1.5-2.5 5 2V19a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2Z" />
    </Glyph>
  );
}

export function SignalGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M5 19h.01M5 12a7 7 0 0 1 7 7M5 5a14 14 0 0 1 14 14" />
    </Glyph>
  );
}

export function ExpandGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
    </Glyph>
  );
}

export function UserPlusGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <circle cx="10" cy="8" r="3.5" />
      <path d="M3.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6" />
    </Glyph>
  );
}

export function CalendarGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </Glyph>
  );
}

export function MegaphoneGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M3 10v4a1 1 0 0 0 1 1h3l9 5V4L7 9H4a1 1 0 0 0-1 1Z" />
      <path d="M7 15l1.5 5M19.5 9.5a3.5 3.5 0 0 1 0 5" />
    </Glyph>
  );
}

export function ThreadGlyph({ size = 16, ...rest }: IconProps) {
  return (
    <Glyph size={size} {...rest}>
      <path d="M4 5h16v10H9l-5 4Z" />
      <path d="M8 9h8M8 12h5" />
    </Glyph>
  );
}
