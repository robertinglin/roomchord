// Small, dependency-free syntax highlighter for fenced code blocks.
// It recognises comments, strings, numbers and keywords for common languages;
// unknown languages still get strings, numbers and comments.

export type CodeToken = { kind: "plain" | "comment" | "string" | "number" | "keyword" | "literal"; text: string };

const KEYWORDS: Record<string, string[]> = {
  js: ["async", "await", "break", "case", "catch", "class", "const", "continue", "default", "delete", "do", "else", "export", "extends", "finally", "for", "from", "function", "if", "import", "in", "instanceof", "interface", "let", "new", "of", "return", "static", "switch", "throw", "try", "type", "typeof", "var", "void", "while", "yield", "enum", "implements", "as", "readonly", "keyof"],
  py: ["and", "as", "assert", "async", "await", "break", "class", "continue", "def", "del", "elif", "else", "except", "finally", "for", "from", "global", "if", "import", "in", "is", "lambda", "nonlocal", "not", "or", "pass", "raise", "return", "try", "while", "with", "yield"],
  rust: ["as", "async", "await", "break", "const", "continue", "crate", "dyn", "else", "enum", "extern", "fn", "for", "if", "impl", "in", "let", "loop", "match", "mod", "move", "mut", "pub", "ref", "return", "self", "Self", "static", "struct", "super", "trait", "type", "unsafe", "use", "where", "while"],
  go: ["break", "case", "chan", "const", "continue", "default", "defer", "else", "fallthrough", "for", "func", "go", "goto", "if", "import", "interface", "map", "package", "range", "return", "select", "struct", "switch", "type", "var"],
  c: ["auto", "break", "case", "char", "class", "const", "continue", "default", "delete", "do", "double", "else", "enum", "extern", "float", "for", "if", "include", "int", "long", "namespace", "new", "private", "protected", "public", "return", "short", "signed", "sizeof", "static", "struct", "switch", "template", "typedef", "union", "unsigned", "using", "virtual", "void", "volatile", "while"],
  sh: ["case", "do", "done", "echo", "elif", "else", "esac", "export", "fi", "for", "function", "if", "in", "local", "return", "then", "while"],
  sql: ["select", "from", "where", "insert", "into", "values", "update", "set", "delete", "create", "table", "drop", "alter", "join", "left", "right", "inner", "outer", "on", "group", "by", "order", "having", "limit", "and", "or", "not", "null", "as", "distinct", "union", "index", "primary", "key"]
};

const ALIASES: Record<string, string> = {
  javascript: "js", jsx: "js", ts: "js", typescript: "js", tsx: "js", mjs: "js", cjs: "js", json: "js",
  python: "py", rs: "rust", golang: "go", cpp: "c", "c++": "c", h: "c", java: "c", cs: "c", csharp: "c", kotlin: "c", swift: "c",
  bash: "sh", shell: "sh", zsh: "sh", console: "sh", postgres: "sql", mysql: "sql", sqlite: "sql"
};

const LITERALS = new Set(["true", "false", "null", "undefined", "None", "True", "False", "nil", "NaN"]);

function languageFamily(language: string) {
  const key = language.toLowerCase();
  return ALIASES[key] || (KEYWORDS[key] ? key : undefined);
}

function commentStyles(family: string | undefined) {
  if (family === "py" || family === "sh") return { line: ["#"], block: [] as Array<[string, string]> };
  if (family === "sql") return { line: ["--"], block: [["/*", "*/"]] as Array<[string, string]> };
  return { line: ["//"], block: [["/*", "*/"]] as Array<[string, string]> };
}

const MAX_HIGHLIGHT_CHARS = 20_000;

export function highlightCode(code: string, language = "text"): CodeToken[] {
  if (code.length > MAX_HIGHLIGHT_CHARS || language === "text" || language === "plaintext" || language === "txt") return [{ kind: "plain", text: code }];
  const family = languageFamily(language);
  const keywords = new Set(family ? KEYWORDS[family] : []);
  const caseInsensitive = family === "sql";
  const comments = family ? commentStyles(family) : { line: ["//", "#"], block: [["/*", "*/"]] as Array<[string, string]> };
  const tokens: CodeToken[] = [];
  let plain = "";
  const push = (kind: CodeToken["kind"], text: string) => {
    if (kind === "plain") { plain += text; return; }
    if (plain) { tokens.push({ kind: "plain", text: plain }); plain = ""; }
    tokens.push({ kind, text });
  };
  let index = 0;
  while (index < code.length) {
    const rest = code.slice(index, index + 3);
    const line = comments.line.find((marker) => code.startsWith(marker, index));
    if (line && !(line === "#" && family === undefined && index > 0 && !/\s/.test(code[index - 1]))) {
      const end = code.indexOf("\n", index);
      const stop = end < 0 ? code.length : end;
      push("comment", code.slice(index, stop));
      index = stop;
      continue;
    }
    const block = comments.block.find(([open]) => code.startsWith(open, index));
    if (block) {
      const end = code.indexOf(block[1], index + block[0].length);
      const stop = end < 0 ? code.length : end + block[1].length;
      push("comment", code.slice(index, stop));
      index = stop;
      continue;
    }
    const char = code[index];
    if (char === "\"" || char === "'" || char === "`") {
      const triple = family === "py" && (rest === "\"\"\"" || rest === "'''") ? rest : "";
      const close = triple || char;
      let cursor = index + close.length;
      while (cursor < code.length && !code.startsWith(close, cursor)) {
        if (code[cursor] === "\\") cursor += 1;
        else if (code[cursor] === "\n" && !triple && char !== "`") break;
        cursor += 1;
      }
      const stop = Math.min(code.length, code.startsWith(close, cursor) ? cursor + close.length : cursor);
      push("string", code.slice(index, stop));
      index = stop;
      continue;
    }
    if (/[0-9]/.test(char) && !/[\w$]/.test(code[index - 1] || "")) {
      const match = /^(?:0x[\da-f_]+|\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?)/i.exec(code.slice(index));
      if (match) { push("number", match[0]); index += match[0].length; continue; }
    }
    if (/[A-Za-z_$]/.test(char)) {
      const match = /^[A-Za-z_$][\w$]*/.exec(code.slice(index))!;
      const word = match[0];
      if (keywords.has(caseInsensitive ? word.toLowerCase() : word)) push("keyword", word);
      else if (LITERALS.has(word)) push("literal", word);
      else push("plain", word);
      index += word.length;
      continue;
    }
    push("plain", char);
    index += 1;
  }
  if (plain) tokens.push({ kind: "plain", text: plain });
  return tokens;
}
