// Adapted from OpenCode packages/core/src/tool/html-markdown.ts.
// Copyright (c) 2025 opencode. Licensed under the MIT License.
// https://github.com/anomalyco/opencode/blob/dev/LICENSE

function decodeEntities(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1]?.toLowerCase() === "x" ? Number.parseInt(entity.slice(2), 16) : Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " } as Record<string, string>)[entity.toLowerCase()] ?? match;
  });
}

export function convertHTMLToMarkdown(html: string): string {
  let value = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript|iframe|object|embed|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<head\b[^>]*>[\s\S]*?<\/head\s*>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<hr\b[^>]*>/gi, "\n---\n")
    .replace(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1\s*>/gi, (_all, tag: string, content: string) => `\n\n${"#".repeat(Number(tag[1]))} ${content}\n\n`)
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi, "**$2**")
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi, "*$2*")
    .replace(/<(s|strike|del)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi, "~~$2~~")
    .replace(/<code\b[^>]*>([\s\S]*?)<\/code\s*>/gi, "`$1`")
    .replace(/<pre\b[^>]*>([\s\S]*?)<\/pre\s*>/gi, (_all, content: string) => `\n\n\`\`\`\n${content.replace(/<[^>]*>/g, "").trim()}\n\`\`\`\n\n`)
    .replace(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi, (_all, attrs: string, content: string) => {
      const href = attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const title = attrs.match(/\btitle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const label = content.replace(/<[^>]*>/g, "").trim();
      return href ? `[${label}](${(href[1] ?? href[2] ?? href[3]).replace(/[()\\]/g, "\\$&")}${title ? ` "${(title[1] ?? title[2]).replace(/["\\]/g, "\\$&")}"` : ""})` : content;
    })
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(/<\/(li|ul|ol)\s*>/gi, "\n")
    .replace(/<(p|div|article|section|header|footer|main|nav|blockquote|tr)\b[^>]*>/gi, "\n\n")
    .replace(/<\/(p|div|article|section|header|footer|main|nav|blockquote|tr)\s*>/gi, "\n\n")
    .replace(/<[^>]*>/g, "")
    .split("\n").map((line) => decodeEntities(line).replace(/[\t\f\r ]+/g, " ").trim()).join("\n")
    .replace(/\n{3,}/g, "\n\n");
  value = value.replace(/^\s+|\s+$/g, "");
  const bytes = new TextEncoder().encode(value);
  if (bytes.byteLength <= 5 * 1024 * 1024 - 64 * 1024) return value;
  const decoder = new TextDecoder();
  return decoder.decode(bytes.subarray(0, 5 * 1024 * 1024 - 64 * 1024));
}
