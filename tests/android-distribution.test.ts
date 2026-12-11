import assert from "node:assert/strict";
import * as fs from "node:fs";
import { describe, it } from "node:test";

describe("Android distribution stays outside the desktop release", () => {
	it("leaves the desktop installer targets and the 11-asset release check in place", () => {
		const builder = fs.readFileSync("electron-builder.yml", "utf8");
		const release = fs.readFileSync(".github/workflows/release.yml", "utf8");
		const ci = fs.readFileSync(".github/workflows/ci.yml", "utf8");
		assert.match(builder, /\nmac:/);
		assert.match(builder, /\nwin:/);
		assert.match(builder, /\nlinux:/);
		assert.equal(builder.includes("apk"), false);
		assert.equal(builder.includes("android"), false);
		assert.match(release, /11 verified assets/);
		assert.equal(ci.includes("android"), false);
	});
});
