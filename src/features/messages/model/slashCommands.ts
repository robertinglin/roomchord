// Built-in slash commands typed at the start of a message.
// Each either rewrites the outgoing text or asks the composer to do something.

export type SlashCommand = { name: string; usage: string; description: string };

export type SlashResult =
  | { kind: "send"; body: string }
  | { kind: "gif"; query: string }
  | { kind: "apps" }
  | { kind: "error"; message: string };

export const SLASH_COMMANDS: SlashCommand[] = [
  { name: "gif", usage: "/gif <search>", description: "Search for a GIF and send it" },
  { name: "shrug", usage: "/shrug [message]", description: "Add ¯\\_(ツ)_/¯ to your message" },
  { name: "tableflip", usage: "/tableflip [message]", description: "Add (╯°□°)╯︵ ┻━┻ to your message" },
  { name: "unflip", usage: "/unflip [message]", description: "Add ┬─┬ノ( º _ ºノ) to your message" },
  { name: "lenny", usage: "/lenny [message]", description: "Add ( ͡° ͜ʖ ͡°) to your message" },
  { name: "me", usage: "/me <action>", description: "Send your message as an action, in italics" },
  { name: "spoiler", usage: "/spoiler <message>", description: "Hide your message until someone clicks it" },
  { name: "apps", usage: "/apps", description: "Open commands from this room's apps and bots" }
];

const SUFFIX: Record<string, string> = {
  shrug: "¯\\\\_(ツ)\\_/¯",
  tableflip: "(╯°□°)╯︵ ┻━┻",
  unflip: "┬─┬ノ( º \\_ ºノ)",
  lenny: "( ͡° ͜ʖ ͡°)"
};

/** Commands matching what has been typed so far ("/" or "/sh"), for the suggestion menu. */
export function slashSuggestions(text: string): SlashCommand[] {
  const match = /^\/([a-z]*)$/i.exec(text.trim());
  if (!match) return [];
  const prefix = match[1].toLowerCase();
  return SLASH_COMMANDS.filter((command) => command.name.startsWith(prefix));
}

/** Interprets a message starting with "/". Returns undefined for ordinary text (including "//" and unknown commands). */
export function runSlashCommand(text: string): SlashResult | undefined {
  const match = /^\/([a-z]+)(?:\s+([\s\S]*))?$/i.exec(text.trim());
  if (!match) return undefined;
  const name = match[1].toLowerCase();
  const rest = (match[2] || "").trim();
  if (!SLASH_COMMANDS.some((command) => command.name === name)) return undefined;
  if (name === "gif") return rest ? { kind: "gif", query: rest } : { kind: "error", message: "Add what to search for, like /gif happy dance." };
  if (name === "apps") return { kind: "apps" };
  if (name === "me") return rest ? { kind: "send", body: `*${rest.replace(/\*/g, "\\*")}*` } : { kind: "error", message: "Add an action, like /me waves." };
  if (name === "spoiler") return rest ? { kind: "send", body: `||${rest.replace(/\|\|/g, "\\|\\|")}||` } : { kind: "error", message: "Add the text to hide." };
  return { kind: "send", body: rest ? `${rest} ${SUFFIX[name]}` : SUFFIX[name] };
}
