import assert from "node:assert/strict";
import * as fs from "node:fs";
import { describe, it } from "node:test";
import { expectedAssets } from "../scripts/verify-release.ts";

describe("Android sideload APK on the desktop release", () => {
	it("publishes the existing arm64 APK and leaves the desktop installers in place", () => {
		const builder = fs.readFileSync("electron-builder.yml", "utf8");
		const release = fs.readFileSync(".github/workflows/release.yml", "utf8");
		const ci = fs.readFileSync(".github/workflows/ci.yml", "utf8");
		assert.match(builder, /\nmac:/);
		assert.match(builder, /\nwin:/);
		assert.match(builder, /\nlinux:/);
		assert.equal(builder.includes("apk"), false);
		assert.equal(builder.includes("android"), false);
		assert.match(ci, /name: Package \(android-arm64\)/);
		assert.match(ci, /assembleRelease/);
		assert.match(ci, /dist\/LearnHarness-\$\{version\}-android-arm64\.apk/);
		assert.match(ci, /name: learnharness-android-arm64/);
		assert.match(ci, /apksigner" verify/);
		assert.match(ci, /lib\/arm64-v8a\/libnode\.so/);
		assert.match(ci, /'arm64-v8a'/);
		assert.equal(ci.includes("play.google"), false);
		assert.equal(ci.includes("bundleRelease"), false);
		assert.equal(ci.includes("electron-builder"), false);
		assert.match(release, /assembleRelease/);
		assert.match(release, /dist\/LearnHarness-\$\{version\}-android-arm64\.apk/);
		assert.match(release, /gh release upload "\$GITHUB_REF_NAME"/);
		assert.equal(release.includes("play.google"), false);
		assert.equal(release.includes("bundleRelease"), false);
		const expected = expectedAssets("0.8.0");
		assert.equal(expected.android.apk, "LearnHarness-0.8.0-android-arm64.apk");
		assert.equal(expected.files.at(-1), expected.android.apk);
		assert.equal(expected.files.length, 12);
		assert.deepEqual(expected.files.slice(0, 11), [
			"LearnHarness-0.8.0-arm64.dmg",
			"LearnHarness-0.8.0-arm64-mac.zip",
			"LearnHarness-0.8.0-x64-setup.exe",
			"LearnHarness-0.8.0-x86_64.AppImage",
			"LearnHarness-0.8.0-amd64.deb",
			"LearnHarness-0.8.0-arm64.dmg.blockmap",
			"LearnHarness-0.8.0-arm64-mac.zip.blockmap",
			"LearnHarness-0.8.0-x64-setup.exe.blockmap",
			"latest-mac.yml",
			"latest.yml",
			"latest-linux.yml",
		]);
	});
});
