/**
 * GitHub sync of saved chats, graph files, and prompts. Core server
 * behavior: system git and the machine SSH key, never a plugin. The
 * scheduler is the only starter. Saves and turns do not call it.
 */

import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { PATHS } from "../../config.ts";
import { writeFileAtomicSync } from "../store/atomic-write.ts";
import { readSettings } from "../store/settings.ts";
import { resolvePushIntervalMinutes } from "../core/settings.ts";

export const SESSION_SYNC_PATHS = [
	"chats",
	"graph/nodes.jsonl",
	"graph/chains.jsonl",
	"graph/sessions.jsonl",
	"graph/coverage.jsonl",
	"graph/sources.json",
	"graph/source-organization.json",
	"graph/positions.json",
	"graph/render-settings.json",
	"graph/format.json",
	"prompts",
] as const;

const NAME = /^[A-Za-z0-9._-]+$/;
const COMMIT_MESSAGE = "Sync session records";

export interface CommandResult {
	code: number;
	stdout: string;
	stderr: string;
}

export type CommandRunner = (
	command: string,
	args: string[],
	env?: Record<string, string | undefined>,
) => Promise<CommandResult>;

export interface HttpResult {
	status: number;
	body: unknown;
}

export interface SessionSyncState {
	owner: string | null;
	name: string | null;
	failure: string | null;
	conflict: boolean;
}

export interface SessionSyncDeps {
	dataDir: string;
	/** Host flag LH_SESSION_SYNC=1. Not a learner-facing control. */
	hostFlag: boolean;
	run: CommandRunner;
	request: (url: string) => Promise<HttpResult>;
	readIntervalMinutes: () => number | undefined;
	schedule: (ms: number, fire: () => void | Promise<void>) => { cancel: () => void };
}

export function sessionSyncRemoteUrl(owner: string, name: string): string {
	return `git@github.com:${owner}/${name}.git`;
}

export function parseRepositoryName(owner: unknown, name: unknown): { ok: true; owner: string; name: string } | { ok: false; error: string } {
	if (typeof owner !== "string" || !NAME.test(owner) || typeof name !== "string" || !NAME.test(name)) {
		return { ok: false, error: "Name the repository as owner and name." };
	}
	return { ok: true, owner, name };
}

function statePath(dataDir: string): string {
	return path.join(dataDir, "session-sync.json");
}

export function readSessionSyncState(dataDir: string): SessionSyncState {
	try {
		const raw = JSON.parse(fs.readFileSync(statePath(dataDir), "utf8")) as Record<string, unknown>;
		return {
			owner: typeof raw.owner === "string" ? raw.owner : null,
			name: typeof raw.name === "string" ? raw.name : null,
			failure: typeof raw.failure === "string" ? raw.failure : null,
			conflict: raw.conflict === true,
		};
	} catch {
		return { owner: null, name: null, failure: null, conflict: false };
	}
}

function writeSessionSyncState(dataDir: string, state: SessionSyncState): void {
	fs.mkdirSync(dataDir, { recursive: true });
	writeFileAtomicSync(statePath(dataDir), `${JSON.stringify(state, null, "\t")}\n`);
}

function clip(text: string): string {
	const line = text.trim().split("\n").find((entry) => entry.trim()) ?? "Git failed.";
	return line.trim().slice(0, 300);
}

async function git(deps: SessionSyncDeps, args: string[]): Promise<CommandResult> {
	return deps.run("git", ["-C", deps.dataDir, ...args], {
		GIT_DIR: path.join(deps.dataDir, ".git"),
		GIT_WORK_TREE: deps.dataDir,
		GIT_TERMINAL_PROMPT: "0",
	});
}

function directoryHasFiles(dir: string): boolean {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		if (entry.isFile()) return true;
		if (entry.isDirectory() && directoryHasFiles(path.join(dir, entry.name))) return true;
	}
	return false;
}

function workTreeHasApprovedFiles(dataDir: string): boolean {
	for (const rel of SESSION_SYNC_PATHS) {
		const abs = path.join(dataDir, rel);
		if (!fs.existsSync(abs)) continue;
		const stat = fs.statSync(abs);
		if (stat.isFile()) return true;
		if (stat.isDirectory() && directoryHasFiles(abs)) return true;
	}
	return false;
}

export async function approvedPathsChanged(deps: SessionSyncDeps): Promise<boolean> {
	if (!fs.existsSync(path.join(deps.dataDir, ".git"))) return workTreeHasApprovedFiles(deps.dataDir);
	const status = await git(deps, ["status", "--porcelain", "--", ...SESSION_SYNC_PATHS]);
	if (status.code !== 0) return true;
	return status.stdout.trim().length > 0;
}

async function stageApproved(deps: SessionSyncDeps): Promise<CommandResult | null> {
	const listed = await git(deps, ["ls-files", "--", ...SESSION_SYNC_PATHS]);
	if (listed.code !== 0) return listed;
	const tracked = new Set(listed.stdout.split("\n").map((line) => line.trim()).filter(Boolean));
	const paths = SESSION_SYNC_PATHS.filter((rel) => {
		if (fs.existsSync(path.join(deps.dataDir, rel))) return true;
		for (const file of tracked) {
			if (file === rel || file.startsWith(`${rel}/`)) return true;
		}
		return false;
	});
	if (paths.length === 0) return null;
	return git(deps, ["add", "-A", "--", ...paths]);
}

function loginFromSsh(result: CommandResult): string | null {
	const match = `${result.stdout}\n${result.stderr}`.match(/Hi ([^!\s]+)!/);
	return match?.[1] ?? null;
}

function branchFromLsRemote(stdout: string): string | null {
	const match = stdout.match(/ref:\s+refs\/heads\/(\S+)\s+HEAD/);
	return match?.[1] ?? null;
}

function userId(body: unknown): number | null {
	if (!body || typeof body !== "object") return null;
	const id = (body as { id?: unknown }).id;
	return typeof id === "number" && Number.isFinite(id) ? id : null;
}

async function ensureRepository(deps: SessionSyncDeps, branch: string, url: string): Promise<string | null> {
	if (!fs.existsSync(path.join(deps.dataDir, ".git"))) {
		const init = await git(deps, ["init", "-b", branch]);
		if (init.code !== 0) return clip(init.stderr || init.stdout);
	}
	const current = await git(deps, ["remote", "get-url", "origin"]);
	if (current.code !== 0) {
		const added = await git(deps, ["remote", "add", "origin", url]);
		if (added.code !== 0) return clip(added.stderr || added.stdout);
	} else if (current.stdout.trim() !== url) {
		const updated = await git(deps, ["remote", "set-url", "origin", url]);
		if (updated.code !== 0) return clip(updated.stderr || updated.stdout);
	}
	return null;
}

async function remoteIsAhead(deps: SessionSyncDeps, branch: string): Promise<{ ahead: boolean; error: string | null }> {
	const remoteRef = `refs/remotes/origin/${branch}`;
	const remote = await git(deps, ["rev-parse", "--verify", "--quiet", remoteRef]);
	if (remote.code !== 0) return { ahead: false, error: null };
	const head = await git(deps, ["rev-parse", "--verify", "--quiet", "HEAD"]);
	if (head.code !== 0) return { ahead: true, error: null };
	const ancestor = await git(deps, ["merge-base", "--is-ancestor", remoteRef, "HEAD"]);
	if (ancestor.code === 0) return { ahead: false, error: null };
	if (ancestor.code === 1) return { ahead: true, error: null };
	return { ahead: false, error: clip(ancestor.stderr || ancestor.stdout) };
}

export function createSessionSync(deps: SessionSyncDeps) {
	async function runAttempt(): Promise<void> {
		if (!deps.hostFlag) return;
		const state = readSessionSyncState(deps.dataDir);
		if (!state.owner || !state.name) return;
		const url = sessionSyncRemoteUrl(state.owner, state.name);
		const fail = (failure: string) => {
			writeSessionSyncState(deps.dataDir, { ...readSessionSyncState(deps.dataDir), failure });
		};

		const ssh = await deps.run("ssh", ["-o", "BatchMode=yes", "-T", "git@github.com"]);
		const login = loginFromSsh(ssh);
		if (!login) {
			fail("SSH could not authenticate to GitHub.");
			return;
		}
		const user = await deps.request(`https://api.github.com/users/${encodeURIComponent(login)}`);
		const id = user.status === 200 ? userId(user.body) : null;
		if (id === null) {
			fail("The GitHub account id could not be read.");
			return;
		}
		const repo = await deps.request(`https://api.github.com/repos/${encodeURIComponent(state.owner)}/${encodeURIComponent(state.name)}`);
		if (repo.status === 200) {
			fail("The named repository is public.");
			return;
		}
		const listed = await deps.run("git", ["ls-remote", "--symref", url, "HEAD"]);
		if (listed.code !== 0) {
			fail("The named repository could not be read over SSH.");
			return;
		}
		const branch = branchFromLsRemote(listed.stdout);
		if (!branch) {
			fail("The repository's default branch could not be read.");
			return;
		}
		const prepared = await ensureRepository(deps, branch, url);
		if (prepared) {
			fail(prepared);
			return;
		}
		const fetched = await git(deps, ["fetch", "origin"]);
		if (fetched.code !== 0) {
			fail(clip(fetched.stderr || fetched.stdout));
			return;
		}
		const ahead = await remoteIsAhead(deps, branch);
		if (ahead.error) {
			fail(ahead.error);
			return;
		}
		if (ahead.ahead) {
			writeSessionSyncState(deps.dataDir, { ...readSessionSyncState(deps.dataDir), conflict: true });
			return;
		}
		const current = readSessionSyncState(deps.dataDir);
		writeSessionSyncState(deps.dataDir, { ...current, conflict: false });
		if (!(await approvedPathsChanged(deps))) return;

		const staged = await stageApproved(deps);
		if (staged && staged.code !== 0) {
			fail(clip(staged.stderr || staged.stdout));
			return;
		}
		const cached = await git(deps, ["diff", "--cached", "--quiet"]);
		if (cached.code === 0) return;
		const email = `${id}+${login}@users.noreply.github.com`;
		const committed = await git(deps, ["-c", `user.name=${login}`, "-c", `user.email=${email}`, "commit", "-m", COMMIT_MESSAGE]);
		if (committed.code !== 0) {
			fail(clip(committed.stderr || committed.stdout));
			return;
		}
		const pushed = await git(deps, ["push", "origin", `HEAD:refs/heads/${branch}`]);
		if (pushed.code !== 0) {
			fail(clip(pushed.stderr || pushed.stdout));
			return;
		}
		const done = readSessionSyncState(deps.dataDir);
		writeSessionSyncState(deps.dataDir, { ...done, failure: null, conflict: false });
	}

	function start(): { stop: () => void } {
		if (!deps.hostFlag) return { stop() {} };
		let stopped = false;
		let timer: { cancel: () => void } | null = null;
		const arm = () => {
			if (stopped) return;
			const minutes = resolvePushIntervalMinutes(deps.readIntervalMinutes());
			timer = deps.schedule(minutes * 60_000, async () => {
				try {
					if (await approvedPathsChanged(deps)) await runAttempt();
				} finally {
					arm();
				}
			});
		};
		arm();
		return {
			stop() {
				stopped = true;
				timer?.cancel();
			},
		};
	}

	return { runAttempt, start };
}

function spawnCommand(command: string, args: string[], env?: Record<string, string | undefined>): Promise<CommandResult> {
	return new Promise((resolve) => {
		const childEnv = { ...process.env, ...env } as NodeJS.ProcessEnv;
		if (!env?.GIT_DIR) {
			delete childEnv.GIT_DIR;
			delete childEnv.GIT_WORK_TREE;
		}
		const child = spawn(command, args, { env: childEnv, windowsHide: true });
		let stdout = "";
		let stderr = "";
		child.stdout.setEncoding("utf8");
		child.stderr.setEncoding("utf8");
		child.stdout.on("data", (chunk: string) => { stdout += chunk; });
		child.stderr.on("data", (chunk: string) => { stderr += chunk; });
		child.on("error", (error) => resolve({ code: 127, stdout, stderr: `${stderr}${error.message}` }));
		child.on("close", (code) => resolve({ code: code ?? 1, stdout, stderr }));
	});
}

async function githubRequest(url: string): Promise<HttpResult> {
	const response = await fetch(url, {
		headers: { accept: "application/vnd.github+json", "user-agent": "learnharness" },
	});
	const body: unknown = await response.json().catch(() => null);
	return { status: response.status, body };
}

/** Starts the interval scheduler when the host flag is set. Does not run an attempt inline. */
export function startSessionSync(): { stop: () => void } {
	const sync = createSessionSync({
		dataDir: PATHS.data,
		hostFlag: process.env.LH_SESSION_SYNC === "1",
		run: spawnCommand,
		request: githubRequest,
		readIntervalMinutes: () => {
			try { return readSettings()?.general?.pushIntervalMinutes; }
			catch { return undefined; }
		},
		schedule: (ms, fire) => {
			const timer = setTimeout(() => { void fire(); }, ms);
			return { cancel: () => clearTimeout(timer) };
		},
	});
	return sync.start();
}

export function readHostSessionSyncState(): SessionSyncState {
	return readSessionSyncState(PATHS.data);
}

export function saveHostSessionSyncRepository(owner: unknown, name: unknown) {
	return saveSessionSyncRepository(PATHS.data, owner, name);
}

export function saveSessionSyncRepository(dataDir: string, owner: unknown, name: unknown): { ok: true; state: SessionSyncState } | { ok: false; error: string } {
	const parsed = parseRepositoryName(owner, name);
	if (!parsed.ok) return parsed;
	const state = readSessionSyncState(dataDir);
	const next = { ...state, owner: parsed.owner, name: parsed.name };
	writeSessionSyncState(dataDir, next);
	return { ok: true, state: next };
}
