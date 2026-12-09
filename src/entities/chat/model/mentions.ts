// The platform owns the mention syntax (`@[memberId]`), gates @everyone/@here/role mentions, and routes mention notifications.
// A typed `@Name` becomes a mention when exactly one member has that name; a shared name must be picked from the @ list.
import { mentionToken } from "@mtngg/sdk/browser/textMentions";
export { mentionToken, roleMentionToken } from "@mtngg/sdk/browser/textMentions";

const MENTION_TOKEN_RE = /@\[([^\]]+)\]/g;

export type MentionSegment =
  | { text: string; type: "text" }
  | { memberId: string; text: string; type: "mention" };

function decodeMentionId(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseMentionedMemberIds(body: string): string[] {
  const results: string[] = [];
  for (const match of body.matchAll(MENTION_TOKEN_RE)) {
    const memberId = decodeMentionId(match[1]);
    if (!results.includes(memberId)) results.push(memberId);
  }
  return results;
}

export function mentionSegments(body: string, memberNamesById: Record<string, string>): MentionSegment[] {
  const segments: MentionSegment[] = [];
  let offset = 0;
  for (const match of body.matchAll(MENTION_TOKEN_RE)) {
    const memberId = decodeMentionId(match[1]);
    if (match.index > offset) segments.push({ type: "text", text: body.slice(offset, match.index) });
    segments.push({ type: "mention", memberId, text: `@${memberNamesById[memberId] || memberId}` });
    offset = match.index + match[0].length;
  }
  if (offset < body.length) segments.push({ type: "text", text: body.slice(offset) });
  return segments;
}

/** Member names, display names and usernames alike, each with the members who have it (case-insensitive). */
export type MemberNameIndex = Map<string, { name: string; memberIds: Set<string> }>;

export function memberNameIndex(...namesById: Array<Record<string, string>>): MemberNameIndex {
  const index: MemberNameIndex = new Map();
  for (const names of namesById) {
    for (const [memberId, name] of Object.entries(names)) {
      if (!name) continue;
      const entry = index.get(name.toLowerCase()) || { name, memberIds: new Set<string>() };
      entry.memberIds.add(memberId);
      index.set(name.toLowerCase(), entry);
    }
  }
  return index;
}

/** Typed `@Name` occurrences that match a member name, as [start, end, key]. Picked `@[id]` tokens are skipped. */
function typedNameMatches(body: string, index: MemberNameIndex): Array<[number, number, string]> {
  const text = body.replace(MENTION_TOKEN_RE, (token) => " ".repeat(token.length)).toLowerCase();
  // Longest names first, so "@Lee Ann" wins over "@Lee".
  const names = [...index.keys()].sort((a, b) => b.length - a.length);
  const matches: Array<[number, number, string]> = [];
  for (const name of names) {
    const needle = `@${name}`;
    for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + 1)) {
      const end = at + needle.length;
      const before = at === 0 ? " " : text[at - 1];
      const after = text[end] || " ";
      if (!/\s/.test(before) || !/[\s.,!?;:)]/.test(after) || matches.some(([start, stop]) => at < stop && end > start)) continue;
      matches.push([at, end, name]);
    }
  }
  return matches.sort((left, right) => left[0] - right[0]);
}

/**
 * Typed `@Name` text whose name belongs to more than one member. The composer refuses to send
 * while any remain: the sender must pick the right person from the @ list.
 */
export function ambiguousMentionNames(body: string, index: MemberNameIndex): string[] {
  const found: string[] = [];
  for (const [, , key] of typedNameMatches(body, index)) {
    const entry = index.get(key)!;
    if (entry.memberIds.size > 1 && !found.includes(entry.name)) found.push(entry.name);
  }
  return found;
}

/** Rewrites typed `@Name` text as a platform `@[memberId]` token when exactly one member has that name. */
export function canonicalMentions(body: string, index: MemberNameIndex): string {
  let result = "";
  let offset = 0;
  for (const [start, end, key] of typedNameMatches(body, index)) {
    const ids = [...index.get(key)!.memberIds];
    if (ids.length !== 1) continue;
    result += body.slice(offset, start) + mentionToken(ids[0]);
    offset = end;
  }
  return result + body.slice(offset);
}

export function renderMentionNames(body: string, memberNamesById: Record<string, string>): string {
  return mentionSegments(body, memberNamesById).map((segment) => segment.text).join("");
}

export function renderRoleMentionNames(body: string, roleNamesById: Record<string, string> = {}): string {
  return body.replace(/@role\[([^\]]+)\]/g, (_match, encoded: string) => {
    const roleId = decodeMentionId(encoded);
    return `@${roleNamesById[roleId] || roleId}`;
  });
}
