import assert from "node:assert/strict";
import * as path from "node:path";
import { describe, it } from "node:test";
import { LOOPBACK_HOST, androidLaunchEnv } from "../android/launch-env.mjs";

const appPrivate = path.resolve("/data/user/0/ai.learnharness.app/files/profile");

describe("Android server launch environment", () => {
	it("binds loopback and keeps data and auth inside the app-private directory", () => {
		const env = androidLaunchEnv({
			appPrivateDir: appPrivate,
			port: 4312,
			baseEnv: { HOSTNAME: "0.0.0.0", PATH: "/usr/bin", GH_TOKEN: "do-not-add" },
		});
		assert.equal(env.HOSTNAME, LOOPBACK_HOST);
		assert.equal(env.PORT, "4312");
		assert.equal(env.LH_DATA_DIR, path.join(appPrivate, "data"));
		assert.equal(env.LH_AUTH_FILE, path.join(appPrivate, "auth.json"));
		assert.equal(env.HOME, appPrivate);
		assert.equal(env.PATH, "/usr/bin");
		assert.equal("GH_TOKEN" in env, false);
		assert.equal("LH_DESKTOP_SERVER" in env, false);
	});

	it("drops a desktop credential channel inherited from the base environment", () => {
		const env = androidLaunchEnv({
			appPrivateDir: appPrivate,
			port: 1,
			baseEnv: { LH_DESKTOP_SERVER: "1", LH_DESKTOP_API_SECRET: "x".repeat(64), ELECTRON_RUN_AS_NODE: "1" },
		});
		assert.equal("LH_DESKTOP_SERVER" in env, false);
		assert.equal("LH_DESKTOP_API_SECRET" in env, false);
		assert.equal("ELECTRON_RUN_AS_NODE" in env, false);
	});

	it("rejects a relative profile directory and a port that is not a TCP port", () => {
		assert.throws(() => androidLaunchEnv({ appPrivateDir: "profile", port: 80 }), /absolute path/);
		assert.throws(() => androidLaunchEnv({ appPrivateDir: appPrivate, port: 0 }), /TCP port/);
		assert.throws(() => androidLaunchEnv({ appPrivateDir: appPrivate, port: 70000 }), /TCP port/);
	});
});
