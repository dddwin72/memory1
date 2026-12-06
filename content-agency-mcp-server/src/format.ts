/** Shared output helpers: response format, pagination and the character limit. */
import * as z from "zod/v4";
import type { Client, Content } from "./store.js";

export const CHARACTER_LIMIT = 25_000;

export enum ResponseFormat {
  MARKDOWN = "markdown",
  JSON = "json"
}

export const responseFormatField = z
  .enum(ResponseFormat)
  .default(ResponseFormat.MARKDOWN)
  .describe("'markdown' for readable text, 'json' for structured data");

export const paginationFields = {
  limit: z.number().int().min(1).max(100).default(20).describe("Maximum number of items to return"),
  offset: z.number().int().min(0).default(0).describe("Number of items to skip, for pagination")
};

export const CHANNEL_LABEL: Record<string, string> = {
  blog: "블로그",
  place: "플레이스",
  instagram: "인스타그램"
};

export const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

export type ToolResult = {
  content: { type: "text"; text: string }[];
  structuredContent?: Record<string, unknown>;
};

export function jsonResult(data: Record<string, unknown>): ToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }], structuredContent: data };
}

export function textResult(text: string): ToolResult {
  return { content: [{ type: "text", text }] };
}

/**
 * Builds one page of `items`, shrinking it until the text fits under CHARACTER_LIMIT.
 * `renderMarkdown` gets the page items and returns the Markdown body.
 */
export function paginate<T>(
  all: T[],
  key: string,
  offset: number,
  limit: number,
  format: ResponseFormat,
  renderMarkdown: (items: T[], total: number) => string
): ToolResult {
  const total = all.length;
  const render = (items: T[]) => {
    const nextOffset = offset + items.length;
    const hasMore = total > nextOffset;
    const page = {
      total,
      count: items.length,
      offset,
      [key]: items,
      has_more: hasMore,
      ...(hasMore ? { next_offset: nextOffset } : {})
    };
    if (format === ResponseFormat.JSON) return { page, text: JSON.stringify(page, null, 2) };
    let text = renderMarkdown(items, total);
    if (hasMore) text += `\n\nMore results: call again with offset=${nextOffset}.`;
    return { page, text };
  };

  let items = all.slice(offset, offset + limit);
  let result = render(items);
  while (items.length > 1 && result.text.length > CHARACTER_LIMIT) {
    items = items.slice(0, Math.ceil(items.length / 2));
    result = render(items);
  }
  if (format === ResponseFormat.JSON) {
    return { content: [{ type: "text", text: result.text }], structuredContent: result.page };
  }
  return textResult(result.text);
}

export function formatClient(c: Client): string {
  const lines = [
    `## ${c.name} (${c.id})`,
    `- 업종/지역: ${c.category} · ${c.location}`,
    `- 채널: ${c.channels.map(ch => CHANNEL_LABEL[ch]).join(", ")}`,
    `- 월 요금: ${won(c.monthly_fee)} · 월 ${c.monthly_quota}건`,
    `- 상태: ${c.status}`
  ];
  if (c.contact) lines.push(`- 연락처: ${c.contact}`);
  if (c.tone) lines.push(`- 톤: ${c.tone}`);
  if (c.notes) lines.push(`- 메모: ${c.notes}`);
  return lines.join("\n");
}

export function formatContentLine(c: Content, clientName?: string): string {
  const when = c.published_at ?? c.scheduled_at;
  const parts = [
    `- **${c.title}** (${c.id})`,
    clientName ? `${clientName}` : undefined,
    CHANNEL_LABEL[c.channel],
    c.status,
    when ? when.slice(0, 16).replace("T", " ") : undefined
  ].filter(Boolean);
  return parts.join(" · ");
}

export function formatContent(c: Content, clientName: string): string {
  const lines = [
    `# ${c.title} (${c.id})`,
    `- 매장: ${clientName} (${c.client_id})`,
    `- 채널: ${CHANNEL_LABEL[c.channel]}`,
    `- 상태: ${c.status}`
  ];
  if (c.scheduled_at) lines.push(`- 예약: ${c.scheduled_at}`);
  if (c.published_at) lines.push(`- 발행: ${c.published_at}`);
  if (c.url) lines.push(`- URL: ${c.url}`);
  if (c.hashtags.length) lines.push(`- 해시태그: ${c.hashtags.map(h => `#${h}`).join(" ")}`);
  lines.push("", c.body);
  return lines.join("\n");
}
