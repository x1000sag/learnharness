import assert from "node:assert/strict";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { after, describe, it } from "node:test";
import { androidLaunchEnv } from "../android/launch-env.mjs";

// The Android host sets HOME to the application-private directory before the
// server starts. This file does the same before the file tools load, so the
// tools see that directory the way the on-device process will.
const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "lh-android-files-")));
const appPrivate = path.join(root, "profile");
await fs.mkdir(appPrivate, { recursive: true });
const launched = androidLaunchEnv({ appPrivateDir: appPrivate, port: 3000 });
const home = launched.HOME;
const dataDir = launched.LH_DATA_DIR;
const authFile = launched.LH_AUTH_FILE;
if (!home || !dataDir || !authFile) throw new Error("Android launch environment is missing profile paths");
const previous = Object.fromEntries(["HOME", "USERPROFILE", "LH_AUTH_FILE", "LH_DATA_DIR"].map((key) => [key, process.env[key]]));
Object.assign(process.env, {
	HOME: home,
	USERPROFILE: home,
	LH_AUTH_FILE: authFile,
	LH_DATA_DIR: dataDir,
});
await fs.mkdir(dataDir, { recursive: true });
await fs.writeFile(authFile, "{}\n");
await fs.writeFile(path.join(home, "notes.txt"), "learner notes\n");
const { createReadTool } = await import("../src/agent/tools/read.ts");

after(async () => {
	for (const [key, value] of Object.entries(previous)) {
		if (value === undefined) delete process.env[key];
		else process.env[key] = value;
	}
	await fs.rm(root, { recursive: true, force: true });
});

async function text(args: { path: string }): Promise<string> {
	const result = await createReadTool().execute!("synthetic", args);
	assert.equal(result.content[0]?.type, "text");
	return (result.content[0] as { text: string }).text;
}

describe("Android process-visible learner files", () => {
	it("reads a learner file in the process-visible directory and refuses the credential file", async () => {
		assert.equal(await text({ path: "notes.txt" }), "learner notes\n");
		await assert.rejects(createReadTool().execute!("synthetic", { path: "auth.json" }), /Access denied/);
		await assert.rejects(createReadTool().execute!("synthetic", { path: ".ssh/id_ed25519" }), /Access denied/);
	});
});
