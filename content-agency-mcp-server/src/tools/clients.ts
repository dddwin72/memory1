import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import {
  CHANNELS,
  CLIENT_STATUSES,
  ClientSchema,
  findClient,
  newId,
  nowKst,
  read,
  update,
  type Client
} from "../store.js";
import {
  formatClient,
  formatContentLine,
  jsonResult,
  paginate,
  paginationFields,
  ResponseFormat,
  responseFormatField,
  textResult
} from "../format.js";

const clientFields = {
  name: z.string().min(1).max(100).describe("매장 이름, e.g. '라온 헤어살롱 역삼점'"),
  category: z.string().min(1).max(50).describe("업종, e.g. '미용실', '필라테스', '네일샵'"),
  location: z.string().min(1).max(100).describe("지역, e.g. '서울 강남구 역삼동'"),
  contact: z.string().max(100).optional().describe("담당자 연락처 (전화 또는 카카오톡 ID)"),
  channels: z.array(z.enum(CHANNELS)).min(1).describe("대행하는 채널: 'blog', 'place', 'instagram' 중 하나 이상"),
  monthly_fee: z.number().int().min(0).describe("월 구독 요금 (원), e.g. 300000"),
  monthly_quota: z.number().int().min(0).max(200).describe("월 발행 약속 건수 (모든 채널 합계), e.g. 12"),
  tone: z.string().max(300).optional().describe("콘텐츠 톤/스타일 지침, e.g. '친근한 존댓말, 이모지 적당히'"),
  notes: z.string().max(2000).optional().describe("기타 메모 (강조할 메뉴, 금지 표현 등)")
};

export function registerClientTools(server: McpServer): void {
  server.registerTool(
    "agency_create_client",
    {
      title: "Create Client",
      description: `Register a new client store (매장) that the agency produces content for.

Returns the new client, including its id (e.g. 'cl_1a2b3c4d') used by every other tool.
Example: "강남 필라테스 스튜디오를 월 40만원, 블로그+인스타 월 12건으로 등록해줘"`,
      inputSchema: z.strictObject(clientFields),
      outputSchema: ClientSchema,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }
    },
    async args => {
      const now = nowKst();
      const client: Client = { id: newId("cl"), ...args, status: "active", created_at: now, updated_at: now };
      await update(`Add client ${client.name}`, data => data.clients.push(client));
      return jsonResult(client);
    }
  );

  server.registerTool(
    "agency_update_client",
    {
      title: "Update Client",
      description: `Change a client's details or status. Only the fields you pass are changed.

Use status 'paused' for a temporary stop and 'churned' when the client cancels.
Example: "라온 헤어살롱 요금을 35만원으로 올려줘" -> client_id + monthly_fee=350000`,
      inputSchema: z.strictObject({
        client_id: z.string().min(1).describe("Client ID, e.g. 'cl_1a2b3c4d'"),
        name: clientFields.name.optional(),
        category: clientFields.category.optional(),
        location: clientFields.location.optional(),
        contact: clientFields.contact,
        channels: clientFields.channels.optional(),
        monthly_fee: clientFields.monthly_fee.optional(),
        monthly_quota: clientFields.monthly_quota.optional(),
        tone: clientFields.tone,
        notes: clientFields.notes,
        status: z.enum(CLIENT_STATUSES).optional().describe("'active', 'paused' or 'churned'")
      }),
      outputSchema: ClientSchema,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false }
    },
    async ({ client_id, ...changes }) => {
      const client = await update(`Update client ${client_id}`, data => {
        const c = findClient(data, client_id);
        for (const [k, v] of Object.entries(changes)) {
          if (v !== undefined) (c as Record<string, unknown>)[k] = v;
        }
        c.updated_at = nowKst();
        return { ...c };
      });
      return jsonResult(client);
    }
  );

  server.registerTool(
    "agency_delete_client",
    {
      title: "Delete Client",
      description: `Permanently delete a client store AND all of its content. This cannot be undone.

To stop serving a client but keep its records and history, use agency_update_client with status='churned' instead.
As a safety check, confirm_name must be the client's exact name (see agency_get_client).`,
      inputSchema: z.strictObject({
        client_id: z.string().min(1).describe("Client ID, e.g. 'cl_1a2b3c4d'"),
        confirm_name: z.string().min(1).describe("The client's exact name, to confirm the right store is deleted")
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false }
    },
    async ({ client_id, confirm_name }) => {
      const { name, removedContents } = await update(`Delete client ${client_id}`, data => {
        const c = findClient(data, client_id);
        if (c.name !== confirm_name.trim()) {
          throw new Error(
            `confirm_name '${confirm_name}' does not match this client's name '${c.name}'. Nothing was deleted. ` +
              "Check the client_id, then pass its exact name."
          );
        }
        const before = data.contents.length;
        data.clients = data.clients.filter(x => x.id !== client_id);
        data.contents = data.contents.filter(x => x.client_id !== client_id);
        return { name: c.name, removedContents: before - data.contents.length };
      });
      return textResult(`Deleted client '${name}' (${client_id}) and its ${removedContents} content item(s).`);
    }
  );

  server.registerTool(
    "agency_list_clients",
    {
      title: "List Clients",
      description: `List client stores, optionally filtered by status, channel or a search text.

Search matches name, category and location. Results are sorted by name and paginated.
Examples:
  - "활성 고객 목록" -> status='active'
  - "강남에 있는 미용실 고객" -> query='강남' (then check category)
Use agency_get_client for one client's full details and recent content.`,
      inputSchema: z.strictObject({
        status: z.enum(CLIENT_STATUSES).optional().describe("Only clients with this status"),
        channel: z.enum(CHANNELS).optional().describe("Only clients served on this channel"),
        query: z.string().min(1).max(100).optional().describe("Text to match in name, category or location"),
        ...paginationFields,
        response_format: responseFormatField
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
    },
    async ({ status, channel, query, limit, offset, response_format }) => {
      const data = await read();
      const q = query?.toLowerCase();
      const clients = data.clients
        .filter(c => !status || c.status === status)
        .filter(c => !channel || c.channels.includes(channel))
        .filter(c => !q || [c.name, c.category, c.location].some(f => f.toLowerCase().includes(q)))
        .sort((a, b) => a.name.localeCompare(b.name, "ko"));

      if (clients.length === 0 && response_format === ResponseFormat.MARKDOWN) {
        return textResult(
          data.clients.length === 0
            ? "No clients yet. Register one with agency_create_client."
            : "No clients match these filters. Try removing a filter or a shorter query."
        );
      }
      return paginate(clients, "clients", offset, limit, response_format, (items, total) =>
        [`# 고객 매장 (${items.length}/${total})`, "", items.map(formatClient).join("\n\n")].join("\n")
      );
    }
  );

  server.registerTool(
    "agency_get_client",
    {
      title: "Get Client",
      description: `Get one client's full details plus a summary of its content: counts by status and the 10 most recent items.

Use agency_list_contents to page through all of a client's content.`,
      inputSchema: z.strictObject({
        client_id: z.string().min(1).describe("Client ID, e.g. 'cl_1a2b3c4d'"),
        response_format: responseFormatField
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
    },
    async ({ client_id, response_format }) => {
      const data = await read();
      const client = findClient(data, client_id);
      const contents = data.contents
        .filter(c => c.client_id === client_id)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      const counts: Record<string, number> = {};
      for (const c of contents) counts[c.status] = (counts[c.status] ?? 0) + 1;
      const recent = contents.slice(0, 10);

      if (response_format === ResponseFormat.JSON) {
        return jsonResult({ client, content_counts: counts, recent_contents: recent });
      }
      const lines = [formatClient(client), "", "### 콘텐츠 현황"];
      lines.push(
        Object.keys(counts).length
          ? Object.entries(counts).map(([s, n]) => `- ${s}: ${n}`).join("\n")
          : "- 아직 콘텐츠 없음"
      );
      if (recent.length) lines.push("", "### 최근 콘텐츠", recent.map(c => formatContentLine(c)).join("\n"));
      return textResult(lines.join("\n"));
    }
  );
}
