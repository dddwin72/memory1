/**
 * Local JSON data store. One file holds every client (매장) and content item.
 * Writes are serialized and atomic (write to a temp file, then rename).
 */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { randomBytes } from "node:crypto";
import * as z from "zod/v4";
import * as gitsync from "./gitsync.js";

export const CHANNELS = ["blog", "place", "instagram"] as const;
export const CLIENT_STATUSES = ["active", "paused", "churned"] as const;
export const CONTENT_STATUSES = ["draft", "review", "approved", "scheduled", "published"] as const;

export const ClientSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  location: z.string(),
  contact: z.string().optional(),
  channels: z.array(z.enum(CHANNELS)),
  monthly_fee: z.number(),
  monthly_quota: z.number(),
  tone: z.string().optional(),
  notes: z.string().optional(),
  status: z.enum(CLIENT_STATUSES),
  created_at: z.string(),
  updated_at: z.string()
});
export type Client = z.infer<typeof ClientSchema>;

export const ContentSchema = z.object({
  id: z.string(),
  client_id: z.string(),
  channel: z.enum(CHANNELS),
  title: z.string(),
  body: z.string(),
  hashtags: z.array(z.string()),
  status: z.enum(CONTENT_STATUSES),
  scheduled_at: z.string().optional(),
  published_at: z.string().optional(),
  url: z.string().optional(),
  created_at: z.string(),
  updated_at: z.string()
});
export type Content = z.infer<typeof ContentSchema>;

const DataSchema = z.object({
  clients: z.array(ClientSchema),
  contents: z.array(ContentSchema)
});
export type Data = z.infer<typeof DataSchema>;

const BRANCH = gitsync.GIT_BRANCH;

export const DATA_FILE = BRANCH
  ? gitsync.SYNCED_DATA_FILE
  : process.env.CONTENT_AGENCY_DATA ?? join(homedir(), ".content-agency", "data.json");

/** With git sync on, the worktree is checked out once, before the first read or write. */
let ready: Promise<void> | undefined;
const whenReady = () => (ready ??= BRANCH ? gitsync.init(BRANCH) : Promise.resolve());

/** Current time as an ISO string in Korea time (+09:00), e.g. 2026-12-06T21:30:00+09:00 */
export function nowKst(): string {
  const shifted = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 19) + "+09:00";
}

export function newId(prefix: string): string {
  return `${prefix}_${randomBytes(4).toString("hex")}`;
}

async function load(): Promise<Data> {
  let text: string;
  try {
    text = await readFile(DATA_FILE, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { clients: [], contents: [] };
    throw error;
  }
  const parsed = DataSchema.safeParse(JSON.parse(text));
  if (!parsed.success) {
    throw new Error(`The data file ${DATA_FILE} is not in the expected format. Fix or move it, then try again.`);
  }
  return parsed.data;
}

async function save(data: Data): Promise<void> {
  await mkdir(dirname(DATA_FILE), { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await rename(tmp, DATA_FILE);
}

let queue: Promise<unknown> = Promise.resolve();

/** Read the data. */
export function read(): Promise<Data> {
  const next = queue.then(async () => {
    await whenReady();
    return load();
  });
  queue = next.catch(() => undefined);
  return next;
}

/**
 * Read, change and save the data as one step; `fn`'s return value is passed through.
 * With git sync on, this pulls first and pushes after; if another session pushed in between,
 * it re-applies `fn` on top of the latest data (so `fn` must only change `data`).
 */
export function update<T>(message: string, fn: (data: Data) => T): Promise<T> {
  const next = queue.then(async () => {
    await whenReady();
    for (let attempt = 1; ; attempt++) {
      if (BRANCH) {
        await gitsync.pull(BRANCH).catch((error: Error) => {
          throw new Error(`Not saved: ${error.message.trim()} Nothing was changed; try again.`);
        });
      }
      const data = await load();
      const result = fn(data);
      await save(data);
      if (!BRANCH) return result;
      const outcome = await gitsync.commitAndPush(BRANCH, message);
      if (outcome !== "rejected") return result;
      if (attempt >= 8) {
        throw new Error("Other sessions kept changing the data at the same time. Try the change again.");
      }
      // Another session pushed first: wait a moment so the two do not keep colliding
      await new Promise(r => setTimeout(r, 200 + Math.random() * 800 * attempt));
    }
  });
  queue = next.catch(() => undefined);
  return next;
}

export function findClient(data: Data, id: string): Client {
  const client = data.clients.find(c => c.id === id);
  if (!client) {
    throw new Error(`No client with id '${id}'. Use agency_list_clients to find client IDs.`);
  }
  return client;
}

export function findContent(data: Data, id: string): Content {
  const content = data.contents.find(c => c.id === id);
  if (!content) {
    throw new Error(`No content with id '${id}'. Use agency_list_contents to find content IDs.`);
  }
  return content;
}
