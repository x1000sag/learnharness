import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as http from "node:http";
import * as os from "node:os";
import * as path from "node:path";
import { describe, it } from "node:test";
import { androidBrowserServiceLaunch, parseBrowserServiceLine } from "../src/agent/subagents/headless.ts";

describe("Android browser-service launch", () => {
	it("stays off the desktop Electron path", () => {
		assert.equal(androidBrowserServiceLaunch("44.0.0", { LH_ANDROID_BROWSER_SERVICE: "/host/browser-service.mjs" }, "/node"), null);
		assert.equal(androidBrowserServiceLaunch(undefined, {}, "/node"), null);
	});

	it("spawns the on-device entry with the Android node binary", () => {
		const launch = androidBrowserServiceLaunch(undefined, { LH_ANDROID_BROWSER_SERVICE: "/files/host/browser-service.mjs" }, "/files/node/bin/node");
		assert.deepEqual(launch, { command: "/files/node/bin/node", args: ["/files/host/browser-service.mjs"] });
	});

	it("prints the existing handshake when the CDP version endpoint is up", async () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), "lh-android-cdp-"));
		const portFile = path.join(root, "cdp.port");
		const server = http.createServer((req, res) => {
			if (req.url === "/json/version") {
				res.setHeader("content-type", "application/json");
				res.end(JSON.stringify({ webSocketDebuggerUrl: "ws://127.0.0.1:9/devtools/browser/test" }));
				return;
			}
			res.statusCode = 404;
			res.end();
		});
		await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
		const address = server.address();
		if (address === null || typeof address === "string") throw new Error("cdp test server has no port");
		fs.writeFileSync(portFile, String(address.port));
		try {
			const child = spawn(process.execPath, [path.join("android", "browser-service.mjs")], {
				env: { ...process.env, LH_ANDROID_CDP_PORT_FILE: portFile },
				stdio: ["ignore", "pipe", "pipe"],
			});
			const line = await new Promise<string>((resolve, reject) => {
				let buf = "";
				const timer = setTimeout(() => reject(new Error(`handshake missing: ${buf}`)), 5_000);
				child.stdout.on("data", (chunk: Buffer) => {
					buf += chunk.toString("utf8");
					const found = buf.split("\n").find((item) => parseBrowserServiceLine(item) !== null);
					if (found) {
						clearTimeout(timer);
						resolve(found);
					}
				});
				child.once("exit", (code) => {
					clearTimeout(timer);
					reject(new Error(`browser-service exited ${code}: ${buf}`));
				});
			});
			assert.equal(parseBrowserServiceLine(line), address.port);
			child.kill();
		} finally {
			await new Promise<void>((resolve) => server.close(() => resolve()));
			fs.rmSync(root, { recursive: true, force: true });
		}
	});
});
