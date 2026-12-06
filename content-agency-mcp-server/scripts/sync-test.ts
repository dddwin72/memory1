/**
 * Git sync check: two servers ("sessions") share a throwaway bare remote, write at the same time,
 * and a third, fresh server must see every change. Exits non-zero on any failure.
 * Run with: npm run build && npx tsx scripts/sync-test.ts
 */
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { getDefaultEnvironment, StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const SERVER = resolve("dist/index.js");
const root = await mkdtemp(join(tmpdir(), "agency-sync-"));
const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, stdio: "pipe" }).toString();

git(root, "init", "--quiet", "--bare", "-b", "main", "remote.git");
git(root, "init", "--quiet", "-b", "main", "seed");
git(join(root, "seed"), "-c", "user.name=t", "-c", "user.email=t@t", "commit", "--quiet", "--allow-empty", "-m", "init");
git(join(root, "seed"), "push", "--quiet", join(root, "remote.git"), "main");

async function session(name: string): Promise<Client> {
  const dir = join(root, name);
  git(root, "clone", "--quiet", join(root, "remote.git"), name);
  const client = new Client({ name, version: "1" });
  await client.connect(
    new StdioClientTransport({
      command: "node",
      args: [SERVER],
      cwd: dir,
      env: {
        ...getDefaultEnvironment(),
        CONTENT_AGENCY_GIT_BRANCH: "agency-data",
        CONTENT_AGENCY_WORKTREE: join(root, `${name}-data`)
      },
      stderr: "ignore"
    })
  );
  return client;
}

async function addClient(c: Client, name: string) {
  const r = await c.callTool({
    name: "agency_create_client",
    arguments: { name, category: "미용실", location: "서울", channels: ["blog"], monthly_fee: 100000, monthly_quota: 4 }
  });
  assert.ok(!r.isError, `create ${name} failed: ${JSON.stringify(r.content)}`);
}

async function total(c: Client): Promise<number> {
  const r = await c.callTool({ name: "agency_list_clients", arguments: { response_format: "json", limit: 100 } });
  return (r.structuredContent as { total: number }).total;
}

const clients: Client[] = [];
try {
  const a = await session("a");
  const b = await session("b");
  clients.push(a, b);

  // First write creates the branch
  await addClient(a, "첫 매장");
  assert.equal(await total(b), 1, "b checks out the data on first use, so it sees a's client");

  // Concurrent writes from both sessions; rejected pushes must be re-applied, not lost
  await Promise.all([
    ...Array.from({ length: 5 }, (_, i) => addClient(a, `A-${i}`)),
    ...Array.from({ length: 5 }, (_, i) => addClient(b, `B-${i}`))
  ]);

  const fresh = await session("c");
  clients.push(fresh);
  assert.equal(await total(fresh), 11, "a fresh session sees every client");

  const log = git(join(root, "remote.git"), "log", "--oneline", "agency-data");
  assert.equal(log.trim().split("\n").length, 11, "one commit per change");
  assert.equal(git(join(root, "remote.git"), "ls-tree", "--name-only", "agency-data").trim(), "data.json");

  // A change that cannot reach the remote must leave the data unchanged and say "Not saved":
  // first with the remote unreachable, then with fetch working but push failing
  const tryAdd = () =>
    a.callTool({
      name: "agency_create_client",
      arguments: { name: "실패", category: "미용실", location: "서울", channels: ["blog"], monthly_fee: 1, monthly_quota: 1 }
    });
  const aRepo = join(root, "a");
  for (const urlArgs of [["origin"], ["--push", "origin"]]) {
    git(aRepo, "remote", "set-url", ...urlArgs, join(root, "missing.git"));
    const failed = await tryAdd();
    assert.equal(failed.isError, true, "an unpushed change must be reported as an error");
    assert.match((failed.content as { text: string }[])[0].text, /^Not saved/);
    git(aRepo, "remote", "set-url", ...urlArgs, join(root, "remote.git"));
    const local = await a.callTool({ name: "agency_list_clients", arguments: { query: "실패", response_format: "json" } });
    assert.equal((local.structuredContent as { total: number }).total, 0, "the failed change is rolled back locally");
    const remote = JSON.parse(git(join(root, "remote.git"), "show", "agency-data:data.json"));
    assert.equal(remote.clients.length, 11, "the remote is unchanged");
  }
  await addClient(a, "복구 후");
  const final = JSON.parse(git(join(root, "remote.git"), "show", "agency-data:data.json"));
  assert.equal(final.clients.length, 12, "the remote has the later change and not the failed ones");
  assert.ok(!final.clients.some((c: { name: string }) => c.name === "실패"));

  console.error("Sync test passed");
} finally {
  await Promise.all(clients.map(c => c.close()));
  await rm(root, { recursive: true, force: true });
}
