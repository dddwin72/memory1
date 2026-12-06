import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import {
  CHANNELS,
  CONTENT_STATUSES,
  ContentSchema,
  findClient,
  findContent,
  newId,
  nowKst,
  read,
  update,
  type Content
} from "../store.js";
import {
  CHANNEL_LABEL,
  formatContent,
  formatContentLine,
  jsonResult,
  paginate,
  paginationFields,
  ResponseFormat,
  responseFormatField,
  textResult
} from "../format.js";

const dateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?([+-]\d{2}:\d{2}|Z)?)?$/, "Use YYYY-MM-DD or YYYY-MM-DDTHH:mm")
  .describe("Korea time, 'YYYY-MM-DD' or 'YYYY-MM-DDTHH:mm', e.g. '2026-12-10T11:00'");

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

const hashtags = z
  .array(z.string().min(1).max(50).transform(t => t.replace(/^#/, "")))
  .max(30)
  .describe("Hashtags without or with '#', e.g. ['역삼동미용실', '레이어드컷']");

/** The date a content item counts on: published date, else scheduled date. */
const dateOf = (c: Content) => (c.published_at ?? c.scheduled_at ?? "").slice(0, 10);

export function registerContentTools(server: McpServer): void {
  server.registerTool(
    "agency_create_content",
    {
      title: "Create Content",
      description: `Save a new content item (blog post, Naver Place news post or Instagram post) for a client.

Usually saved as 'draft' after writing it. Pass scheduled_at to plan the publish date; status then defaults to 'scheduled'.
Write the body in the client's tone (see agency_get_client). Returns the saved item with its id.`,
      inputSchema: z.strictObject({
        client_id: z.string().min(1).describe("Client ID, e.g. 'cl_1a2b3c4d'"),
        channel: z.enum(CHANNELS).describe("'blog', 'place' or 'instagram'"),
        title: z.string().min(1).max(200).describe("Title (for Instagram, a short internal label)"),
        body: z.string().min(1).max(20_000).describe("Full text of the post"),
        hashtags: hashtags.default([]),
        status: z.enum(CONTENT_STATUSES).optional().describe("Defaults to 'scheduled' if scheduled_at is given, else 'draft'"),
        scheduled_at: dateTime.optional()
      }),
      outputSchema: ContentSchema,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }
    },
    async args => {
      const content = await update(`Add ${args.channel} content: ${args.title}`, data => {
        const client = findClient(data, args.client_id);
        if (!client.channels.includes(args.channel)) {
          throw new Error(
            `${client.name} is not served on '${args.channel}' (channels: ${client.channels.join(", ")}). ` +
              "Pick one of those, or add the channel with agency_update_client."
          );
        }
        const now = nowKst();
        const c: Content = {
          id: newId("ct"),
          ...args,
          status: args.status ?? (args.scheduled_at ? "scheduled" : "draft"),
          ...(args.status === "published" ? { published_at: now } : {}),
          created_at: now,
          updated_at: now
        };
        data.contents.push(c);
        return c;
      });
      return jsonResult(content);
    }
  );

  server.registerTool(
    "agency_update_content",
    {
      title: "Update Content",
      description: `Edit a content item or move it through the workflow: draft -> review -> approved -> scheduled -> published.

Only the fields you pass are changed. Setting status='published' records published_at (now, unless you pass it); also pass the live url when you have it.
Example: "ct_1234 발행 완료, 링크는 https://blog.naver.com/..." -> status='published', url=...`,
      inputSchema: z.strictObject({
        content_id: z.string().min(1).describe("Content ID, e.g. 'ct_1a2b3c4d'"),
        title: z.string().min(1).max(200).optional(),
        body: z.string().min(1).max(20_000).optional(),
        hashtags: hashtags.optional(),
        status: z.enum(CONTENT_STATUSES).optional(),
        scheduled_at: dateTime.optional(),
        published_at: dateTime.optional(),
        url: z.url().optional().describe("Live URL of the published post")
      }),
      outputSchema: ContentSchema,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false }
    },
    async ({ content_id, ...changes }) => {
      const content = await update(`Update content ${content_id}`, data => {
        const c = findContent(data, content_id);
        for (const [k, v] of Object.entries(changes)) {
          if (v !== undefined) (c as Record<string, unknown>)[k] = v;
        }
        if (changes.status === "published" && !c.published_at) c.published_at = nowKst();
        c.updated_at = nowKst();
        return { ...c };
      });
      return jsonResult(content);
    }
  );

  server.registerTool(
    "agency_delete_content",
    {
      title: "Delete Content",
      description: "Permanently delete one content item. This cannot be undone; prefer updating it if it only needs changes.",
      inputSchema: z.strictObject({
        content_id: z.string().min(1).describe("Content ID, e.g. 'ct_1a2b3c4d'")
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false }
    },
    async ({ content_id }) => {
      const removed = await update(`Delete content ${content_id}`, data => {
        const c = findContent(data, content_id);
        data.contents = data.contents.filter(x => x.id !== content_id);
        return c;
      });
      return textResult(`Deleted '${removed.title}' (${removed.id}).`);
    }
  );

  server.registerTool(
    "agency_get_content",
    {
      title: "Get Content",
      description: "Get one content item with its full body text. Use agency_list_contents to find IDs.",
      inputSchema: z.strictObject({
        content_id: z.string().min(1).describe("Content ID, e.g. 'ct_1a2b3c4d'"),
        response_format: responseFormatField
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
    },
    async ({ content_id, response_format }) => {
      const data = await read();
      const c = findContent(data, content_id);
      if (response_format === ResponseFormat.JSON) return jsonResult(c);
      const client = data.clients.find(x => x.id === c.client_id);
      return textResult(formatContent(c, client?.name ?? "(삭제된 매장)"));
    }
  );

  server.registerTool(
    "agency_list_contents",
    {
      title: "List Contents",
      description: `List content items (without body text), newest first, filtered by client, channel, status, text or date.

The date filters apply to the publish date, or the scheduled date for unpublished items.
Examples:
  - "검토 대기 중인 글" -> status='review'
  - "라온 헤어살롱 12월 인스타 게시물" -> client_id, channel='instagram', from='2026-12-01', to='2026-12-31'
Use agency_get_content to read one item's body, agency_get_schedule for a calendar view.`,
      inputSchema: z.strictObject({
        client_id: z.string().min(1).optional().describe("Only this client's content"),
        channel: z.enum(CHANNELS).optional(),
        status: z.enum(CONTENT_STATUSES).optional(),
        query: z.string().min(1).max(100).optional().describe("Text to match in title, body or hashtags"),
        from: dateOnly.optional().describe("Earliest date, 'YYYY-MM-DD'"),
        to: dateOnly.optional().describe("Latest date, 'YYYY-MM-DD'"),
        ...paginationFields,
        response_format: responseFormatField
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
    },
    async ({ client_id, channel, status, query, from, to, limit, offset, response_format }) => {
      const data = await read();
      if (client_id) findClient(data, client_id);
      const q = query?.toLowerCase();
      const names = new Map(data.clients.map(c => [c.id, c.name]));
      const items = data.contents
        .filter(c => !client_id || c.client_id === client_id)
        .filter(c => !channel || c.channel === channel)
        .filter(c => !status || c.status === status)
        .filter(c => !q || [c.title, c.body, ...c.hashtags].some(f => f.toLowerCase().includes(q)))
        .filter(c => !from || (dateOf(c) !== "" && dateOf(c) >= from))
        .filter(c => !to || (dateOf(c) !== "" && dateOf(c) <= to))
        .sort((a, b) => (dateOf(b) || b.updated_at).localeCompare(dateOf(a) || a.updated_at))
        .map(({ body, ...rest }) => ({ ...rest, client_name: names.get(rest.client_id) ?? "", body_chars: body.length }));

      if (items.length === 0 && response_format === ResponseFormat.MARKDOWN) {
        return textResult("No content matches these filters. Try removing a filter or widening the dates.");
      }
      return paginate(items, "contents", offset, limit, response_format, (page, total) =>
        [
          `# 콘텐츠 (${page.length}/${total})`,
          "",
          page.map(c => formatContentLine({ ...c, body: "" }, c.client_name)).join("\n")
        ].join("\n")
      );
    }
  );

  server.registerTool(
    "agency_get_schedule",
    {
      title: "Get Publishing Schedule",
      description: `Show the publishing calendar for a date range: every item scheduled or published on each day, grouped by date.

Also lists approved items that have no date yet, so they can be scheduled.
Example: "이번 주 발행 일정" -> from='2026-12-07', to='2026-12-13'`,
      inputSchema: z.strictObject({
        from: dateOnly.describe("First day, 'YYYY-MM-DD'"),
        to: dateOnly.describe("Last day, 'YYYY-MM-DD' (at most 62 days after from)"),
        client_id: z.string().min(1).optional().describe("Only this client's content"),
        response_format: responseFormatField
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
    },
    async ({ from, to, client_id, response_format }) => {
      const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
      if (!(days >= 0 && days <= 62)) {
        throw new Error("'to' must be on or after 'from' and at most 62 days later. Split longer ranges into months.");
      }
      const data = await read();
      if (client_id) findClient(data, client_id);
      const names = new Map(data.clients.map(c => [c.id, c.name]));
      const mine = data.contents.filter(c => !client_id || c.client_id === client_id);
      const inRange = mine
        .filter(c => dateOf(c) >= from && dateOf(c) <= to && (c.status === "scheduled" || c.status === "published"))
        .sort((a, b) => (a.published_at ?? a.scheduled_at ?? "").localeCompare(b.published_at ?? b.scheduled_at ?? ""));
      const unscheduled = mine.filter(c => c.status === "approved" && !c.scheduled_at);

      const byDate: Record<string, { id: string; client_name: string; channel: string; title: string; status: string; time?: string }[]> = {};
      for (const c of inRange) {
        const when = c.published_at ?? c.scheduled_at ?? "";
        (byDate[dateOf(c)] ??= []).push({
          id: c.id,
          client_name: names.get(c.client_id) ?? "",
          channel: c.channel,
          title: c.title,
          status: c.status,
          ...(when.length > 10 ? { time: when.slice(11, 16) } : {})
        });
      }
      const approvedUnscheduled = unscheduled.map(c => ({
        id: c.id,
        client_name: names.get(c.client_id) ?? "",
        channel: c.channel,
        title: c.title
      }));

      if (response_format === ResponseFormat.JSON) {
        return jsonResult({ from, to, days: byDate, approved_unscheduled: approvedUnscheduled });
      }
      const lines = [`# 발행 일정 ${from} ~ ${to}`];
      const dates = Object.keys(byDate).sort();
      if (dates.length === 0) lines.push("", "이 기간에 예약되거나 발행된 콘텐츠가 없습니다.");
      for (const d of dates) {
        lines.push("", `## ${d}`);
        for (const i of byDate[d]) {
          lines.push(`- ${i.time ? `${i.time} ` : ""}${i.client_name} · ${CHANNEL_LABEL[i.channel]} · ${i.title} (${i.id}, ${i.status})`);
        }
      }
      if (approvedUnscheduled.length) {
        lines.push("", "## 승인됐지만 날짜 미정");
        for (const i of approvedUnscheduled) lines.push(`- ${i.client_name} · ${CHANNEL_LABEL[i.channel]} · ${i.title} (${i.id})`);
      }
      return textResult(lines.join("\n"));
    }
  );
}
