import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { nowKst, read } from "../store.js";
import { jsonResult, ResponseFormat, responseFormatField, textResult, won } from "../format.js";

export function registerReportTools(server: McpServer): void {
  server.registerTool(
    "agency_monthly_report",
    {
      title: "Monthly Report",
      description: `Monthly business report: revenue from active clients and, per client, how many posts were published versus the monthly quota.

Flags clients behind on their quota and counts what is still scheduled for the rest of the month.
Example: "이번 달 실적 보고서" -> month='2026-12' (defaults to the current month in Korea time)`,
      inputSchema: z.strictObject({
        month: z
          .string()
          .regex(/^\d{4}-\d{2}$/, "Use YYYY-MM")
          .optional()
          .describe("Month as 'YYYY-MM'; defaults to the current month"),
        response_format: responseFormatField
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
    },
    async ({ month, response_format }) => {
      const m = month ?? nowKst().slice(0, 7);
      const data = await read();
      const active = data.clients.filter(c => c.status === "active");

      const rows = active
        .map(c => {
          const mine = data.contents.filter(x => x.client_id === c.id);
          const published = mine.filter(x => x.status === "published" && x.published_at?.startsWith(m)).length;
          const scheduled = mine.filter(x => x.status === "scheduled" && x.scheduled_at?.startsWith(m)).length;
          const inProgress = mine.filter(x => ["draft", "review", "approved"].includes(x.status)).length;
          return {
            client_id: c.id,
            name: c.name,
            monthly_fee: c.monthly_fee,
            quota: c.monthly_quota,
            published,
            scheduled,
            in_progress: inProgress,
            remaining: Math.max(0, c.monthly_quota - published - scheduled)
          };
        })
        .sort((a, b) => b.remaining - a.remaining || a.name.localeCompare(b.name, "ko"));

      const report = {
        month: m,
        active_clients: active.length,
        paused_clients: data.clients.filter(c => c.status === "paused").length,
        monthly_revenue: active.reduce((s, c) => s + c.monthly_fee, 0),
        total_quota: rows.reduce((s, r) => s + r.quota, 0),
        total_published: rows.reduce((s, r) => s + r.published, 0),
        total_scheduled: rows.reduce((s, r) => s + r.scheduled, 0),
        clients: rows
      };

      if (response_format === ResponseFormat.JSON) return jsonResult(report);
      const lines = [
        `# ${m} 월간 보고서`,
        "",
        `- 활성 고객: ${report.active_clients}곳 (일시정지 ${report.paused_clients}곳)`,
        `- 월 매출(활성 고객 요금 합계): ${won(report.monthly_revenue)}`,
        `- 발행: ${report.total_published}/${report.total_quota}건 · 예약 ${report.total_scheduled}건`,
        ""
      ];
      if (rows.length === 0) {
        lines.push("활성 고객이 없습니다.");
      } else {
        lines.push("| 매장 | 요금 | 발행/약속 | 예약 | 작업중 | 부족 |", "|---|---:|---:|---:|---:|---:|");
        for (const r of rows) {
          lines.push(`| ${r.name} | ${won(r.monthly_fee)} | ${r.published}/${r.quota} | ${r.scheduled} | ${r.in_progress} | ${r.remaining ? `⚠ ${r.remaining}` : "0"} |`);
        }
      }
      return textResult(lines.join("\n"));
    }
  );
}
