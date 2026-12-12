// Turns a thrown value into text a person can act on. Known causes get plain
// wording; SDK or browser text that looks technical (codes, ids, JSON, stack
// fragments) is replaced by the caller's fallback. The raw error is still
// logged for debugging.

const KNOWN: Array<[RegExp, string]> = [
  [/\b(NotAllowedError|permission denied|denied permission)\b/i, "Permission was denied. Check your browser's site settings and try again."],
  [/\bNotFoundError\b.*\b(device|microphone|camera)\b|\brequested device not found\b/i, "That device isn't available. Check that it's plugged in."],
  [/\b(NotReadableError|could not start (audio|video) source)\b/i, "Another app is using that device. Close it and try again."],
  [/\b(QuotaExceededError|quota|storage is full|no space)\b/i, "This device is out of storage space for Mosh."],
  [/\b(rate.?limit|too many requests|429)\b/i, "That's happening too fast. Wait a moment and try again."],
  [/\b(timed? ?out|timeout|ETIMEDOUT)\b/i, "That took too long. Check your connection and try again."],
  [/\b(failed to fetch|network ?error|NetworkError|offline|ECONNRESET|ECONNREFUSED|websocket)\b/i, "You appear to be offline. Mosh will retry when the connection is back."],
  [/\b(AbortError|aborted|cancelled|canceled)\b/i, "That was cancelled."],
  [/\b(forbidden|not authori[sz]ed|unauthori[sz]ed|missing permission|requires? (the )?\w+ role|not allowed)\b/i, "You don't have permission to do that here."],
  [/\b(too large|exceeds|byte limit|max(imum)? size)\b/i, "That's too large to send."]
];

function looksTechnical(text: string) {
  return text.length > 160
    || /\b(failed to fetch|networkerror|load failed)\b/i.test(text)
    || /[{}[\]<>`]|=>|\bat \S+:\d+|\b[A-Z][a-z]+Error\b|\b[a-z]+_[a-z_]+\b|\b[a-z]+[A-Z][a-zA-Z]+\b|\b[0-9a-f]{12,}\b|\bmtn[.:]|\bwrap:|\bundefined\b|\bnull\b|\bNaN\b/.test(text);
}

export function friendlyError(error: unknown, fallback: string): string {
  const text = (error instanceof Error ? error.message : typeof error === "string" ? error : "").trim();
  const name = error instanceof Error || error instanceof DOMException ? error.name : "";
  // Browser errors carry their cause in the name (NotAllowedError, QuotaExceededError, ...).
  if (name && name !== "Error") for (const [pattern, message] of KNOWN) if (pattern.test(name)) return message;
  // A bare one-word rejection ("failure", "closed") explains nothing.
  if (!text || !/\s/.test(text)) return fallback;
  // Readable text from the SDK or a server is already the most specific explanation.
  if (!looksTechnical(text)) return text;
  for (const [pattern, message] of KNOWN) if (pattern.test(text)) return message;
  if (typeof console !== "undefined") console.warn("[mosh]", fallback, error);
  return fallback;
}
