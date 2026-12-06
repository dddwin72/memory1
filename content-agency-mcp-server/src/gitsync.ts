/**
 * Optional git sync: keeps data.json on its own branch (CONTENT_AGENCY_GIT_BRANCH, e.g. "agency-data")
 * in a separate worktree, so the data survives short-lived containers and is shared between sessions.
 *
 * - init(): fetches the branch and checks it out into the worktree (creating the branch if it is new)
 * - pull(): fast-forwards the worktree to the remote before a change
 * - commitAndPush(): commits data.json and pushes; rolls back and returns "rejected" if the remote moved first,
 *   rolls back and throws if the push fails for any other reason
 */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);

export const GIT_BRANCH = process.env.CONTENT_AGENCY_GIT_BRANCH;
const REMOTE = process.env.CONTENT_AGENCY_GIT_REMOTE ?? "origin";
const WORKTREE = process.env.CONTENT_AGENCY_WORKTREE ?? join(homedir(), ".content-agency", "worktree");
export const SYNCED_DATA_FILE = join(WORKTREE, "data.json");

async function git(cwd: string, ...args: string[]): Promise<string> {
  const { stdout } = await exec("git", args, { cwd, timeout: 60_000 });
  return stdout.trim();
}

async function remoteBranchExists(repo: string, branch: string): Promise<boolean> {
  try {
    await git(repo, "fetch", "--quiet", REMOTE, `+refs/heads/${branch}:refs/remotes/${REMOTE}/${branch}`);
    return true;
  } catch (error) {
    const msg = String((error as { stderr?: string }).stderr ?? error);
    if (/couldn't find remote ref|not found/i.test(msg)) return false;
    throw new Error(`Could not fetch '${branch}' from ${REMOTE}: ${msg.trim()}`);
  }
}

export async function init(branch: string): Promise<void> {
  const repo = await git(process.cwd(), "rev-parse", "--show-toplevel");
  const exists = await remoteBranchExists(repo, branch);

  if (existsSync(join(WORKTREE, ".git"))) {
    if (exists) await pull(branch);
    return;
  }
  await mkdir(dirname(WORKTREE), { recursive: true });
  await git(repo, "worktree", "prune");
  if (exists) {
    await git(repo, "worktree", "add", "--force", "-B", branch, WORKTREE, `${REMOTE}/${branch}`);
  } else {
    // A new branch with no history, holding only data.json
    try {
      await git(repo, "worktree", "add", "--force", "--orphan", "-b", branch, WORKTREE); // git 2.42+
    } catch {
      await git(repo, "worktree", "add", "--force", "--detach", WORKTREE);
      await git(WORKTREE, "checkout", "--quiet", "--orphan", branch);
      await git(WORKTREE, "rm", "-rf", "--quiet", "--ignore-unmatch", ".");
    }
  }
}

/** Brings the worktree up to date with the remote branch, keeping nothing that was not pushed. */
export async function pull(branch: string): Promise<void> {
  const repo = WORKTREE;
  if (!(await remoteBranchExists(repo, branch))) return;
  await git(repo, "reset", "--quiet", "--hard", `${REMOTE}/${branch}`);
}

/** Puts the worktree back to `prev` (or to an empty, commit-less branch), dropping an unpushed change. */
async function rollback(branch: string, prev: string): Promise<void> {
  if (prev) {
    await git(WORKTREE, "reset", "--quiet", "--hard", prev);
  } else {
    await git(WORKTREE, "update-ref", "-d", `refs/heads/${branch}`);
    await git(WORKTREE, "rm", "-rf", "--quiet", "--cached", "--ignore-unmatch", ".");
    await rm(join(WORKTREE, "data.json"), { force: true });
  }
}

/**
 * Commits data.json and pushes it. Either the change reaches the remote, or it is rolled back:
 * a change that exists only on this machine would be lost with the container, so it never counts as saved.
 */
export async function commitAndPush(branch: string, message: string): Promise<"pushed" | "rejected" | "unchanged"> {
  const prev = await git(WORKTREE, "rev-parse", "--verify", "--quiet", "HEAD").catch(() => "");
  await git(WORKTREE, "add", "data.json");
  const status = await git(WORKTREE, "status", "--porcelain", "data.json");
  if (!status) return "unchanged";
  await git(
    WORKTREE,
    "-c", "user.name=content-agency-mcp-server",
    "-c", "user.email=content-agency-mcp-server@users.noreply.github.com",
    "commit", "--quiet", "-m", message
  );
  try {
    await git(WORKTREE, "push", "--quiet", REMOTE, `HEAD:refs/heads/${branch}`);
    return "pushed";
  } catch (error) {
    await rollback(branch, prev);
    const msg = String((error as { stderr?: string }).stderr ?? error);
    if (/rejected|non-fast-forward|fetch first/i.test(msg)) return "rejected";
    throw new Error(
      `Not saved: the change could not be pushed to GitHub (${msg.trim().split("\n").pop()}). ` +
        "Nothing was changed. Check the network or GitHub access, then try again."
    );
  }
}
