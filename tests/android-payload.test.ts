import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, it } from "node:test";
import { androidPayloadProblems, curateAndroidPayload } from "../android/curate-payload.mjs";

describe("Android server payload", () => {
	it("keeps the server, plugins, and arm64 native packages, and omits sherpa", () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), "lh-android-payload-"));
		const standalone = path.join(root, "standalone");
		const native = path.join(root, "native");
		const output = path.join(root, "output");
		const write = (file: string, body = "fixture") => {
			fs.mkdirSync(path.dirname(file), { recursive: true });
			fs.writeFileSync(file, body);
		};
		write(path.join(standalone, "server.js"), "server");
		write(path.join(standalone, "scripts", "plugin-loader.cjs"), "loader");
		write(path.join(standalone, "core-plugins", "flashcards", "manifest.json"), "{}");
		write(path.join(standalone, "node_modules", "sherpa-onnx-node", "package.json"), "{}");
		write(path.join(standalone, "node_modules", "sherpa-onnx-linux-x64", "sherpa-onnx.node"), "native");
		write(path.join(standalone, ".next", "node_modules", "sherpa-onnx-node-hash", "package.json"), "{}");
		write(path.join(standalone, "data", "dictation", "models", "parakeet-tdt-0.6b-v3-int8", "model.onnx"), "model");
		for (const name of ["@napi-rs/canvas-android-arm64", "@resvg/resvg-js-android-arm64"]) {
			write(path.join(native, "node_modules", name, "package.json"), JSON.stringify({ name }));
		}
		write(path.join(standalone, "node_modules", "pkg", "package.json"), "{\"name\":\"pkg\"}");
		fs.mkdirSync(path.join(standalone, ".next", "node_modules"), { recursive: true });
		fs.symlinkSync(path.join(standalone, "node_modules", "pkg"), path.join(standalone, ".next", "node_modules", "pkg-hash"));
		try {
			curateAndroidPayload({ standaloneDir: standalone, outputDir: output, nativePackagesDir: native });
			assert.deepEqual(androidPayloadProblems(output), []);
			assert.equal(fs.existsSync(path.join(output, "data", "dictation", "models", "parakeet-tdt-0.6b-v3-int8", "model.onnx")), false);
			const materialized = path.join(output, ".next", "node_modules", "pkg-hash");
			assert.equal(fs.lstatSync(materialized).isSymbolicLink(), false);
			assert.equal(fs.readFileSync(path.join(materialized, "package.json"), "utf8"), "{\"name\":\"pkg\"}");
		} finally {
			fs.rmSync(root, { recursive: true, force: true });
		}
	});
});
