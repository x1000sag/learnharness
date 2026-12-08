/**
 * Build the Android asset payload: Node 26 arm64, the host scripts, and the
 * curated standalone server. Run after `npm run build` and
 * `node scripts/build-server.mjs`. Gradle then packages
 * android/app/src/main/assets/runtime.
 */
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { spawnSync } from "node:child_process";
import { ANDROID_NATIVE_PACKAGES, androidPayloadProblems, curateAndroidPayload } from "./curate-payload.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const STANDALONE = path.join(ROOT, ".next", "standalone");
const ASSETS = path.join(ROOT, "android", "app", "src", "main", "assets", "runtime");
const STAGE = path.join(ROOT, "android", ".stage");
const JNI_LIBS = path.join(ROOT, "android", "app", "src", "main", "jniLibs", "arm64-v8a");
const NEEDED_RENAMES = [
	["libz.so.1", "libz.so"],
	["libcrypto.so.3", "libcrypto.so"],
	["libssl.so.3", "libssl.so"],
	["libicui18n.so.79", "libicui18n.so"],
	["libicuuc.so.79", "libicuuc.so"],
	["libicudata.so.79", "libicudata.so"],
];
const NATIVE = [
	{
		name: "@napi-rs/canvas-android-arm64",
		url: "https://registry.npmjs.org/@napi-rs/canvas-android-arm64/-/canvas-android-arm64-1.0.9.tgz",
		integrity: "sha512-4LGXk2/0HVzE29K8SzML5WubgCp++B1FH3qgl35XmSZE+lLdr6P9VRQEnZ0MCLZMTSuJP41yyhtoiVNEuvrTIA==",
	},
	{
		name: "@resvg/resvg-js-android-arm64",
		url: "https://registry.npmjs.org/@resvg/resvg-js-android-arm64/-/resvg-js-android-arm64-2.6.2.tgz",
		integrity: "sha512-VcOKezEhm2VqzXpcIJoITuvUS/fcjIw5NA/w3tjzWyzmvoCdd+QXIqy3FBGulWdClvp4g+IfUemigrkLThSjAQ==",
	},
];

function verify(bytes, integrity) {
	const dash = integrity.indexOf("-");
	const algo = integrity.slice(0, dash);
	const expected = integrity.slice(dash + 1);
	const actual = createHash(algo).update(bytes).digest("base64");
	if (actual !== expected) throw new Error(`integrity mismatch for ${algo}`);
}

async function downloadPackage(spec, destRoot) {
	const response = await fetch(spec.url);
	if (!response.ok) throw new Error(`download failed ${spec.url}: ${response.status}`);
	const bytes = Buffer.from(await response.arrayBuffer());
	verify(bytes, spec.integrity);
	const tarPath = path.join(destRoot, `${spec.name.replace("/", "-")}.tgz`);
	fs.writeFileSync(tarPath, bytes);
	const unpacked = path.join(destRoot, "unpack");
	fs.rmSync(unpacked, { recursive: true, force: true });
	fs.mkdirSync(unpacked, { recursive: true });
	const result = spawnSync("tar", ["-xzf", tarPath, "-C", unpacked], { stdio: "inherit" });
	if (result.status !== 0) throw new Error(`tar failed for ${spec.name}`);
	const target = path.join(destRoot, "node_modules", spec.name);
	fs.mkdirSync(path.dirname(target), { recursive: true });
	fs.rmSync(target, { recursive: true, force: true });
	fs.cpSync(path.join(unpacked, "package"), target, { recursive: true });
}

function neededLibraries(file) {
	const result = spawnSync("readelf", ["-d", file], { encoding: "utf8" });
	if (result.status !== 0) throw new Error(`readelf failed for ${file}`);
	return [...result.stdout.matchAll(/\(NEEDED\)\s+Shared library: \[([^\]]+)\]/g)].map((match) => match[1]);
}

/** Android only extracts and executes native libraries whose names end in `.so`. */
function stageExecutableNode(nodeDir) {
	fs.rmSync(JNI_LIBS, { recursive: true, force: true });
	fs.mkdirSync(JNI_LIBS, { recursive: true });
	const files = [
		["bin/node", "libnode.so"],
		["lib/libz.so.1", "libz.so"],
		["lib/libcares.so", "libcares.so"],
		["lib/libsqlite3.so", "libsqlite3.so"],
		["lib/libffi.so", "libffi.so"],
		["lib/libcrypto.so.3", "libcrypto.so"],
		["lib/libssl.so.3", "libssl.so"],
		["lib/libicui18n.so.79", "libicui18n.so"],
		["lib/libicuuc.so.79", "libicuuc.so"],
		["lib/libicudata.so.79", "libicudata.so"],
		["lib/libc++_shared.so", "libc++_shared.so"],
	];
	for (const [from, to] of files) {
		const source = fs.realpathSync(path.join(nodeDir, from));
		const dest = path.join(JNI_LIBS, to);
		fs.copyFileSync(source, dest);
		fs.chmodSync(dest, 0o755);
		const rpath = spawnSync("patchelf", ["--set-rpath", "$ORIGIN", dest], { stdio: "inherit" });
		if (rpath.status !== 0) throw new Error(`patchelf rpath failed for ${to}`);
		if (to !== "libnode.so") {
			const soname = spawnSync("patchelf", ["--set-soname", to, dest], { stdio: "inherit" });
			if (soname.status !== 0) throw new Error(`patchelf soname failed for ${to}`);
		}
		const needed = new Set(neededLibraries(dest));
		for (const [oldName, newName] of NEEDED_RENAMES) {
			if (!needed.has(oldName)) continue;
			const replaced = spawnSync("patchelf", ["--replace-needed", oldName, newName, dest], { stdio: "inherit" });
			if (replaced.status !== 0) throw new Error(`patchelf replace-needed failed for ${to}: ${oldName}`);
		}
	}
}

function zipDirectory(source, zipPath) {
	fs.rmSync(zipPath, { force: true });
	const result = spawnSync("python3", ["-c", `
import os, sys, zipfile
source, dest = sys.argv[1], sys.argv[2]
links = []
with zipfile.ZipFile(dest, "w", compression=zipfile.ZIP_DEFLATED) as archive:
    for dirpath, _, names in os.walk(source):
        for name in sorted(names):
            full = os.path.join(dirpath, name)
            rel = os.path.relpath(full, source).replace(os.sep, "/")
            if os.path.islink(full):
                links.append(rel + "\\t" + os.readlink(full))
                continue
            archive.write(full, rel)
    if links:
        archive.writestr("SYMLINKS", "\\n".join(links) + "\\n")
`, source, zipPath], { stdio: "inherit" });
	if (result.status !== 0) throw new Error(`zip failed for ${source}`);
}

if (!fs.existsSync(path.join(STANDALONE, "server.js"))) {
	console.error("android assemble: .next/standalone/server.js is missing. Run npm run build and node scripts/build-server.mjs first.");
	process.exit(1);
}

for (const name of ["server", "node", "host", "native"]) {
	fs.rmSync(path.join(STAGE, name), { recursive: true, force: true });
}
fs.mkdirSync(STAGE, { recursive: true });
const nativeDir = path.join(STAGE, "native");
fs.mkdirSync(nativeDir, { recursive: true });
for (const spec of NATIVE) {
	await downloadPackage(spec, nativeDir);
}
const serverDir = path.join(STAGE, "server");
curateAndroidPayload({ standaloneDir: STANDALONE, outputDir: serverDir, nativePackagesDir: nativeDir });
const problems = androidPayloadProblems(serverDir);
if (problems.length) {
	console.error(problems.join("\n"));
	process.exit(1);
}
for (const name of ANDROID_NATIVE_PACKAGES) {
	if (!fs.existsSync(path.join(serverDir, "node_modules", name, "package.json"))) process.exit(1);
}

const nodeDir = path.join(STAGE, "node");
const fetched = spawnSync("python3", [
	path.join(ROOT, "android", "fetch-node-runtime.py"),
	path.join(STAGE, "debs"),
	nodeDir,
], { stdio: "inherit" });
if (fetched.status !== 0) process.exit(fetched.status ?? 1);

const hostDir = path.join(STAGE, "host");
fs.mkdirSync(hostDir, { recursive: true });
for (const name of ["launch-env.mjs", "start-server.mjs", "browser-service.mjs"]) {
	fs.copyFileSync(path.join(ROOT, "android", name), path.join(hostDir, name));
}
const cert = path.join(nodeDir, "cert.pem");
if (fs.existsSync(cert)) fs.copyFileSync(cert, path.join(hostDir, "cert.pem"));
stageExecutableNode(nodeDir);

fs.rmSync(ASSETS, { recursive: true, force: true });
fs.mkdirSync(ASSETS, { recursive: true });
zipDirectory(serverDir, path.join(ASSETS, "server.zip"));
zipDirectory(hostDir, path.join(ASSETS, "host.zip"));
const stamp = createHash("sha256");
for (const name of ["server.zip", "host.zip"]) {
	stamp.update(fs.readFileSync(path.join(ASSETS, name)));
}
fs.writeFileSync(path.join(ASSETS, "STAMP"), stamp.digest("hex"));
console.log("android payload ready", ASSETS);
