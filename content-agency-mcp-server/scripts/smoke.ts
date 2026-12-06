/**
 * Self-check: starts the built server over stdio against a throwaway data file,
 * runs a full client -> content -> schedule -> report workflow, and exits non-zero on any failure.
 * Run with: npm run build && npm run smoke
 */
import { strict as assert } from "node:assert";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { getDefaultEnvironment, StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const dir = await mkdtemp(join(tmpdir(), "agency-smoke-"));
const client = new Client({ name: "smoke-test", version: "1.0.0" });
await client.connect(
  new StdioClientTransport({
    command: "node",
    args: ["dist/index.js"],
    env: { ...getDefaultEnvironment(), CONTENT_AGENCY_DATA: join(dir, "data.json") },
    stderr: "ignore"
  })
);

type Result = Awaited<ReturnType<typeof client.callTool>>;
async function call(name: string, args: Record<string, unknown>): Promise<Result> {
  const r = await client.callTool({ name, arguments: args });
  assert.ok(!r.isError, `${name} failed: ${JSON.stringify(r.content)}`);
  return r;
}
const sc = (r: Result) => r.structuredContent as Record<string, any>;
const text = (r: Result) => (r.content as { text: string }[])[0].text;

try {
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(t => t.name).sort(), [
    "agency_create_client",
    "agency_create_content",
    "agency_delete_client",
    "agency_delete_content",
    "agency_get_client",
    "agency_get_content",
    "agency_get_schedule",
    "agency_list_clients",
    "agency_list_contents",
    "agency_monthly_report",
    "agency_update_client",
    "agency_update_content"
  ]);

  const salon = sc(await call("agency_create_client", {
    name: "라온 헤어살롱 역삼점", category: "미용실", location: "서울 강남구 역삼동",
    channels: ["blog", "instagram"], monthly_fee: 300000, monthly_quota: 4, tone: "친근한 존댓말"
  }));
  const pilates = sc(await call("agency_create_client", {
    name: "숨 필라테스", category: "필라테스", location: "서울 마포구 망원동",
    channels: ["place"], monthly_fee: 200000, monthly_quota: 2
  }));
  assert.match(salon.id, /^cl_/);

  // Channel not served by this client -> readable tool error
  const wrong = await client.callTool({
    name: "agency_create_content",
    arguments: { client_id: pilates.id, channel: "blog", title: "x", body: "y" }
  });
  assert.equal(wrong.isError, true);
  assert.match(text(wrong), /not served on 'blog'/);

  const post = sc(await call("agency_create_content", {
    client_id: salon.id, channel: "blog", title: "겨울 레이어드컷 추천", body: "본문입니다.", hashtags: ["#역삼동미용실"]
  }));
  assert.equal(post.status, "draft");
  assert.deepEqual(post.hashtags, ["역삼동미용실"]);

  const insta = sc(await call("agency_create_content", {
    client_id: salon.id, channel: "instagram", title: "12월 이벤트", body: "이벤트 안내", scheduled_at: "2026-12-10T11:00"
  }));
  assert.equal(insta.status, "scheduled");

  const published = sc(await call("agency_update_content", {
    content_id: post.id, status: "published", published_at: "2026-12-05T10:00", url: "https://blog.naver.com/example/1"
  }));
  assert.equal(published.status, "published");

  const list = sc(await call("agency_list_contents", { client_id: salon.id, response_format: "json" }));
  assert.equal(list.total, 2);
  assert.equal(list.contents[0].id, insta.id, "newest date first");

  const paged = sc(await call("agency_list_clients", { limit: 1, response_format: "json" }));
  assert.equal(paged.total, 2);
  assert.equal(paged.has_more, true);
  assert.equal(paged.next_offset, 1);

  const schedule = sc(await call("agency_get_schedule", { from: "2026-12-01", to: "2026-12-31", response_format: "json" }));
  assert.deepEqual(Object.keys(schedule.days).sort(), ["2026-12-05", "2026-12-10"]);

  const report = sc(await call("agency_monthly_report", { month: "2026-12", response_format: "json" }));
  assert.equal(report.monthly_revenue, 500000);
  assert.equal(report.total_published, 1);
  const salonRow = report.clients.find((r: any) => r.client_id === salon.id);
  assert.deepEqual([salonRow.published, salonRow.scheduled, salonRow.remaining], [1, 1, 2]);

  const md = text(await call("agency_monthly_report", { month: "2026-12" }));
  assert.match(md, /500,000원/);

  await call("agency_update_client", { client_id: pilates.id, status: "paused" });
  const report2 = sc(await call("agency_monthly_report", { month: "2026-12", response_format: "json" }));
  assert.equal(report2.monthly_revenue, 300000);

  await call("agency_delete_content", { content_id: insta.id });
  const gone = await client.callTool({ name: "agency_get_content", arguments: { content_id: insta.id } });
  assert.equal(gone.isError, true);

  // Deleting a client needs its exact name, and removes its content too
  const extra = sc(await call("agency_create_content", { client_id: pilates.id, channel: "place", title: "소식", body: "본문" }));
  const wrongName = await client.callTool({ name: "agency_delete_client", arguments: { client_id: pilates.id, confirm_name: "숨필라테스" } });
  assert.equal(wrongName.isError, true);
  assert.match(text(wrongName), /Nothing was deleted/);
  assert.match(text(await call("agency_delete_client", { client_id: pilates.id, confirm_name: "숨 필라테스" })), /1 content item/);
  const gone2 = await client.callTool({ name: "agency_get_content", arguments: { content_id: extra.id } });
  assert.equal(gone2.isError, true, "the client's content is deleted with it");
  assert.equal(sc(await call("agency_list_clients", { response_format: "json" })).total, 1);

  const invalid = await client.callTool({ name: "agency_get_schedule", arguments: { from: "12/01", to: "2026-12-31" } });
  assert.equal(invalid.isError, true, "a malformed date should be rejected");

  console.error("Smoke test passed");
} finally {
  await client.close();
  await rm(dir, { recursive: true, force: true });
}
