/**
 * Session sync: host flag, SSH URL, pathspec, conflict, interval.
 * Git and GitHub are injected. One case uses a local bare remote.
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { spawn } from "node:child_process";
import { resolvePushIntervalMinutes } from "../src/core/settings.ts";
import {
	createSessionSync,
	readSessionSyncState,
	saveSessionSyncRepository,
	sessionSyncRemoteUrl,
	type CommandResult,
	type CommandRunner,
} from "../src/server/session-sync.ts";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");

function gitEnv(extra?: Record<string, string | undefined>): NodeJS.ProcessEnv {
	const env = { ...process.env, ...extra };
	delete env.GIT_DIR;
	delete env.GIT_WORK_TREE;
	return env as NodeJS.ProcessEnv;
}

function git(args: string[], cwd?: string, extra?: Record<string, string | undefined>): string {
	return execFileSync("git", args, { cwd, encoding: "utf8", env: gitEnv(extra) });
}

const appHead = () => git(["rev-parse", "HEAD"], REPO_ROOT).trim();

function realRun(command: string, args: string[], env?: Record<string, string | undefined>): Promise<CommandResult> {
	return new Promise((resolve) => {
		const child = spawn(command, args, {
			env: gitEnv({
				GIT_AUTHOR_NAME: "t",
				GIT_AUTHOR_EMAIL: "t@example.com",
				GIT_COMMITTER_NAME: "t",
				GIT_COMMITTER_EMAIL: "t@example.com",
				...env,
			}),
		});
		let stdout = "";
		let stderr = "";
		child.stdout.setEncoding("utf8");
		child.stderr.setEncoding("utf8");
		child.stdout.on("data", (chunk: string) => { stdout += chunk; });
		child.stderr.on("data", (chunk: string) => { stderr += chunk; });
		child.on("error", (error) => resolve({ code: 127, stdout, stderr: error.message }));
		child.on("close", (code) => resolve({ code: code ?? 1, stdout, stderr }));
	});
}

function tree(dataDir: string): string[] {
	const output = git(["ls-tree", "-r", "HEAD", "--name-only"], dataDir, {
		GIT_DIR: path.join(dataDir, ".git"),
		GIT_WORK_TREE: dataDir,
	});
	return output.split("\n").filter(Boolean).sort();
}

interface AttemptOptions {
	repoStatus?: number;
	user?: unknown;
	ssh?: boolean;
	lsRemote?: boolean;
	failPush?: boolean;
}

function harness(dataDir: string, bare: string, options: AttemptOptions = {}) {
	const calls: Array<{ command: string; args: string[] }> = [];
	const url = sessionSyncRemoteUrl("octo", "notes");
	const run: CommandRunner = async (command, args, env) => {
		calls.push({ command, args: [...args] });
		if (command === "ssh") {
			if (options.ssh === false) return { code: 255, stdout: "", stderr: "Permission denied" };
			return { code: 1, stdout: "", stderr: "Hi learner! You've successfully authenticated, but GitHub does not provide shell access.\n" };
		}
		if (command === "git" && args[0] === "ls-remote") {
			if (options.lsRemote === false) return { code: 128, stdout: "", stderr: "repository not found" };
			return { code: 0, stdout: "ref: refs/heads/main\tHEAD\n", stderr: "" };
		}
		if (options.failPush && command === "git" && args.includes("push")) {
			return { code: 1, stdout: "", stderr: "push failed" };
		}
		return realRun(command, args.map((arg) => arg === url ? bare : arg), env);
	};
	const sync = createSessionSync({
		dataDir,
		hostFlag: true,
		run,
		request: async (target) => {
			if (target.includes("/repos/")) return { status: options.repoStatus ?? 404, body: {} };
			if (target.includes("/users/")) return { status: 200, body: options.user ?? { id: 7 } };
			return { status: 404, body: null };
		},
		readIntervalMinutes: () => undefined,
		schedule: () => ({ cancel() {} }),
	});
	return { calls, sync, url };
}

function writeApproved(dataDir: string) {
	fs.mkdirSync(path.join(dataDir, "chats"), { recursive: true });
	fs.writeFileSync(path.join(dataDir, "chats", "a.json"), "{\"id\":\"a\"}\n");
	fs.mkdirSync(path.join(dataDir, "graph"), { recursive: true });
	for (const file of ["nodes.jsonl", "chains.jsonl", "sessions.jsonl", "coverage.jsonl", "sources.json", "source-organization.json", "positions.json", "render-settings.json", "format.json"]) {
		fs.writeFileSync(path.join(dataDir, "graph", file), `${file}\n`);
	}
	fs.mkdirSync(path.join(dataDir, "prompts"), { recursive: true });
	fs.writeFileSync(path.join(dataDir, "prompts", "system-prompt.md"), "prompt\n");
	fs.mkdirSync(path.join(dataDir, "jobs"), { recursive: true });
	fs.writeFileSync(path.join(dataDir, "jobs", "job.json"), "{}\n");
	fs.writeFileSync(path.join(dataDir, "settings.json"), "{\"general\":{\"pushIntervalMinutes\":9}}\n");
	fs.mkdirSync(path.join(dataDir, "core-plugin-data", "demo"), { recursive: true });
	fs.writeFileSync(path.join(dataDir, "core-plugin-data", "demo", "x.json"), "{}\n");
	fs.mkdirSync(path.join(dataDir, "plugins", "community", "data"), { recursive: true });
	fs.writeFileSync(path.join(dataDir, "plugins", "community", "data", "x.json"), "{}\n");
	fs.mkdirSync(path.join(dataDir, "plugins", "community", "dist"), { recursive: true });
	fs.writeFileSync(path.join(dataDir, "plugins", "community", "dist", "index.js"), "x\n");
	fs.mkdirSync(path.join(dataDir, "themes"), { recursive: true });
	fs.writeFileSync(path.join(dataDir, "themes", "custom.json"), "{}\n");
	fs.mkdirSync(path.join(dataDir, "dictation", "models"), { recursive: true });
	fs.writeFileSync(path.join(dataDir, "dictation", "models", "model.bin"), "m\n");
	fs.mkdirSync(path.join(dataDir, "debug"), { recursive: true });
	fs.writeFileSync(path.join(dataDir, "debug", "log.txt"), "log\n");
	fs.mkdirSync(path.join(dataDir, "notes"), { recursive: true });
	fs.writeFileSync(path.join(dataDir, "notes", "original.txt"), "note\n");
}

describe("session sync", () => {
	const roots: string[] = [];
	after(() => {
		for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
	});
	const scratch = () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), "lh-session-sync-"));
		roots.push(root);
		const bare = path.join(root, "bare.git");
		git(["init", "--bare", "-b", "main", bare]);
		const dataDir = path.join(root, "data");
		fs.mkdirSync(dataDir);
		return { root, bare, dataDir };
	};

	it("does not commit or push when the host flag is unset", async () => {
		const { dataDir } = scratch();
		writeApproved(dataDir);
		saveSessionSyncRepository(dataDir, "octo", "notes");
		let calls = 0;
		const sync = createSessionSync({
			dataDir,
			hostFlag: false,
			run: async () => { calls += 1; return { code: 0, stdout: "", stderr: "" }; },
			request: async () => { calls += 1; return { status: 404, body: {} }; },
			readIntervalMinutes: () => undefined,
			schedule: () => { calls += 1; return { cancel() {} }; },
		});
		sync.start();
		await sync.runAttempt();
		assert.equal(calls, 0);
	});

	it("stores owner/name, builds the SSH URL, and leaves that file out of the commit", async () => {
		const head = appHead();
		const { bare, dataDir } = scratch();
		writeApproved(dataDir);
		const saved = saveSessionSyncRepository(dataDir, "octo", "notes");
		assert.equal(saved.ok, true);
		assert.equal(sessionSyncRemoteUrl("octo", "notes"), "git@github.com:octo/notes.git");
		const { calls, sync, url } = harness(dataDir, bare);
		await sync.runAttempt();
		assert.ok(calls.some((call) => call.args.includes(url)));
		const names = tree(dataDir);
		assert.ok(names.includes("chats/a.json"));
		assert.ok(names.includes("graph/nodes.jsonl"));
		assert.ok(names.includes("graph/chains.jsonl"));
		assert.ok(names.includes("prompts/system-prompt.md"));
		for (const absent of ["session-sync.json", "jobs/job.json", "settings.json", "core-plugin-data/demo/x.json", "plugins/community/data/x.json", "plugins/community/dist/index.js", "themes/custom.json", "dictation/models/model.bin", "debug/log.txt", "notes/original.txt", "auth.json", "chatgpt-credentials.json", "github-copilot-credentials.json", "xai-credentials.json"]) {
			assert.equal(names.includes(absent), false, absent);
		}
		const commit = calls.find((call) => call.args.includes("commit"));
		assert.ok(commit);
		assert.ok(commit.args.includes("-c"));
		assert.ok(commit.args.includes("user.name=learner"));
		assert.ok(commit.args.includes("user.email=7+learner@users.noreply.github.com"));
		assert.equal(calls.some((call) => call.args.includes("--force") || call.args.includes("--force-with-lease")), false);
		assert.equal(readSessionSyncState(dataDir).failure, null);
		assert.equal(readSessionSyncState(dataDir).conflict, false);
		assert.equal(JSON.stringify(readSessionSyncState(dataDir)).includes("success"), false);
		const dataGit = { GIT_DIR: path.join(dataDir, ".git"), GIT_WORK_TREE: dataDir };
		const commits = git(["rev-list", "--count", "HEAD"], dataDir, dataGit).trim();
		await sync.runAttempt();
		assert.equal(git(["rev-list", "--count", "HEAD"], dataDir, dataGit).trim(), commits, "a clean tree does not commit");

		fs.rmSync(path.join(dataDir, "chats", "a.json"));
		fs.rmSync(path.join(dataDir, "graph", "nodes.jsonl"));
		fs.rmSync(path.join(dataDir, "prompts", "system-prompt.md"));
		await sync.runAttempt();
		const afterDelete = tree(dataDir);
		assert.equal(afterDelete.includes("chats/a.json"), false);
		assert.equal(afterDelete.includes("graph/nodes.jsonl"), false);
		assert.equal(afterDelete.includes("prompts/system-prompt.md"), false);
		assert.equal(appHead(), head);
	});

	it("stops when the repository is public, when ls-remote fails, and when the account id is missing", async () => {
		const { bare, dataDir } = scratch();
		writeApproved(dataDir);
		saveSessionSyncRepository(dataDir, "octo", "notes");
		const chat = fs.readFileSync(path.join(dataDir, "chats", "a.json"), "utf8");

		const publicRepo = harness(dataDir, bare, { repoStatus: 200 });
		await publicRepo.sync.runAttempt();
		assert.equal(publicRepo.calls.some((call) => call.args.includes("commit")), false);
		assert.match(readSessionSyncState(dataDir).failure ?? "", /public/);
		assert.equal(fs.readFileSync(path.join(dataDir, "chats", "a.json"), "utf8"), chat);

		const missingRemote = harness(dataDir, bare, { lsRemote: false });
		await missingRemote.sync.runAttempt();
		assert.equal(missingRemote.calls.some((call) => call.args.includes("commit")), false);

		const missingId = harness(dataDir, bare, { user: {} });
		await missingId.sync.runAttempt();
		assert.equal(missingId.calls.some((call) => call.args.includes("commit")), false);

		const missingSsh = harness(dataDir, bare, { ssh: false });
		await missingSsh.sync.runAttempt();
		assert.equal(missingSsh.calls.some((call) => call.args.includes("commit")), false);
	});

	it("stops when the remote has commits that are not local and does not push or change the work tree", async () => {
		const { root, bare, dataDir } = scratch();
		writeApproved(dataDir);
		saveSessionSyncRepository(dataDir, "octo", "notes");
		const first = harness(dataDir, bare);
		await first.sync.runAttempt();
		const other = path.join(root, "other");
		git(["clone", bare, other]);
		fs.appendFileSync(path.join(other, "chats", "a.json"), "remote\n");
		git(["add", "chats/a.json"], other);
		git(["-c", "user.name=o", "-c", "user.email=o@example.com", "commit", "-m", "remote"], other);
		git(["push", "origin", "HEAD:refs/heads/main"], other);
		const local = path.join(dataDir, "chats", "a.json");
		fs.writeFileSync(local, "local-only\n");
		const before = git(["rev-parse", "HEAD"], bare);
		const second = harness(dataDir, bare);
		await second.sync.runAttempt();
		assert.equal(fs.readFileSync(local, "utf8"), "local-only\n");
		assert.equal(git(["rev-parse", "HEAD"], bare), before);
		assert.equal(second.calls.some((call) => call.args.includes("push")), false);
		assert.equal(readSessionSyncState(dataDir).conflict, true);
	});

	it("a refused push leaves the saved file in place", async () => {
		const { bare, dataDir } = scratch();
		writeApproved(dataDir);
		saveSessionSyncRepository(dataDir, "octo", "notes");
		const local = path.join(dataDir, "chats", "a.json");
		const bytes = fs.readFileSync(local);
		const { sync } = harness(dataDir, bare, { failPush: true });
		await sync.runAttempt();
		assert.deepEqual(fs.readFileSync(local), bytes);
		assert.ok(readSessionSyncState(dataDir).failure);
	});

	it("a save does not run an attempt, and a clean tree does not commit", async () => {
		const { dataDir } = scratch();
		fs.mkdirSync(path.join(dataDir, "chats"), { recursive: true });
		let runs = 0;
		const sync = createSessionSync({
			dataDir,
			hostFlag: true,
			run: async () => { runs += 1; return { code: 0, stdout: "", stderr: "" }; },
			request: async () => ({ status: 404, body: {} }),
			readIntervalMinutes: () => undefined,
			schedule: () => ({ cancel() {} }),
		});
		fs.writeFileSync(path.join(dataDir, "chats", "a.json"), "{}\n");
		assert.equal(runs, 0, "writing a chat file does not start an attempt");
		for (const file of ["src/server/chat-handler.ts", "src/store/graph.ts", "src/store/prompt-overrides.ts"]) {
			assert.doesNotMatch(fs.readFileSync(path.join(REPO_ROOT, file), "utf8"), /session-sync/);
		}
	});

	it("waits 5 minutes by default and the learner's interval after a change, and skips a clean tree", async () => {
		const { bare, dataDir } = scratch();
		const waits: number[] = [];
		const fires: Array<() => Promise<void>> = [];
		let minutes: number | undefined;
		let runs = 0;
		const sync = createSessionSync({
			dataDir,
			hostFlag: true,
			run: async () => { runs += 1; return { code: 0, stdout: "", stderr: "" }; },
			request: async () => ({ status: 404, body: {} }),
			readIntervalMinutes: () => minutes,
			schedule: (ms, fire) => {
				waits.push(ms);
				const run = async () => { await fire(); };
				fires.push(run);
				return { cancel() {} };
			},
		});
		sync.start();
		assert.equal(waits[0], 5 * 60_000);
		assert.equal(resolvePushIntervalMinutes(undefined), 5);
		assert.equal(resolvePushIntervalMinutes("5"), 5);
		assert.equal(resolvePushIntervalMinutes(0), 5);
		await fires[0]!();
		assert.equal(runs, 0, "no approved changes, so the interval does not start an attempt");
		fs.mkdirSync(path.join(dataDir, "chats"), { recursive: true });
		fs.writeFileSync(path.join(dataDir, "chats", "a.json"), "{}\n");
		saveSessionSyncRepository(dataDir, "octo", "notes");
		minutes = 12;
		await fires[1]!();
		assert.equal(waits[2], 12 * 60_000);
		assert.ok(runs > 0);
		void bare;
	});

	it("the host flag is set for packaged desktop and desktop dev only", () => {
		const main = fs.readFileSync(path.join(REPO_ROOT, "electron/main.cjs"), "utf8");
		assert.match(main, /LH_SESSION_SYNC:\s*"1"/);
		const scripts = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8")).scripts as Record<string, string>;
		const desktopDev = scripts["desktop:dev"];
		const dev = scripts.dev;
		const start = scripts.start;
		assert.ok(desktopDev);
		assert.match(desktopDev, /LH_SESSION_SYNC=1 npm run dev/);
		assert.ok(dev);
		assert.doesNotMatch(dev, /LH_SESSION_SYNC/);
		assert.ok(start);
		assert.doesNotMatch(start, /LH_SESSION_SYNC/);
		const source = fs.readFileSync(path.join(REPO_ROOT, "src/server/session-sync.ts"), "utf8");
		assert.doesNotMatch(source, /enableSync|syncEnabled/);
		const guide = fs.readFileSync(path.join(REPO_ROOT, "docs/development.md"), "utf8");
		assert.match(guide, /LH_SESSION_SYNC/);
		assert.match(guide, /Packaged desktop and desktop dev/);
		assert.match(guide, /plain Next server does not/);
		assert.match(guide, /Android on-device server/);
		assert.match(guide, /5 minutes/);
	});
});
