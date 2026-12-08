import * as fs from "node:fs";
import * as path from "node:path";

/** Android arm64 builds of the native packages the server already uses for PDF and SVG. */
export const ANDROID_NATIVE_PACKAGES = [
	"@napi-rs/canvas-android-arm64",
	"@resvg/resvg-js-android-arm64",
];

function removeDictation(directory) {
	if (!fs.existsSync(directory)) return;
	for (const name of fs.readdirSync(directory)) {
		const full = path.join(directory, name);
		if (name === "sherpa-onnx-node" || name.startsWith("sherpa-onnx") || name.includes("parakeet-tdt")) {
			fs.rmSync(full, { recursive: true, force: true });
			continue;
		}
		if (fs.statSync(full).isDirectory()) removeDictation(full);
	}
}

/**
 * Copy a curated standalone server into the Android payload.
 * `nativePackagesDir` holds the Android arm64 canvas and resvg packages
 * laid out as `node_modules/<name>`. Dictation's sherpa runtime is omitted.
 */
export function curateAndroidPayload({ standaloneDir, outputDir, nativePackagesDir }) {
	fs.rmSync(outputDir, { recursive: true, force: true });
	fs.cpSync(standaloneDir, outputDir, { recursive: true, dereference: true });
	removeDictation(outputDir);
	const modules = path.join(outputDir, "node_modules");
	fs.mkdirSync(modules, { recursive: true });
	for (const name of ANDROID_NATIVE_PACKAGES) {
		const from = path.join(nativePackagesDir, "node_modules", name);
		const to = path.join(modules, name);
		if (!fs.existsSync(path.join(from, "package.json"))) {
			throw new Error(`Android native package is missing: ${name}`);
		}
		fs.cpSync(from, to, { recursive: true, dereference: true });
	}
	materializeSymlinks(outputDir);
}

/** Standalone traces leave hashed package links aimed at the build machine. The device needs the files. */
function materializeSymlinks(directory) {
	for (const name of fs.readdirSync(directory)) {
		const full = path.join(directory, name);
		const stat = fs.lstatSync(full);
		if (stat.isSymbolicLink()) {
			const target = fs.realpathSync(full);
			fs.rmSync(full);
			fs.cpSync(target, full, { recursive: true, dereference: true });
			if (fs.statSync(full).isDirectory()) materializeSymlinks(full);
			continue;
		}
		if (stat.isDirectory()) materializeSymlinks(full);
	}
}

/** Problems that mean the payload cannot satisfy the Android server tasks. */
export function androidPayloadProblems(outputDir) {
	const problems = [];
	if (!fs.existsSync(path.join(outputDir, "server.js"))) problems.push("missing server.js");
	if (!fs.existsSync(path.join(outputDir, "scripts", "plugin-loader.cjs"))) problems.push("missing plugin-loader.cjs");
	if (!fs.existsSync(path.join(outputDir, "core-plugins"))) problems.push("missing core-plugins");
	const modules = path.join(outputDir, "node_modules");
	for (const name of ANDROID_NATIVE_PACKAGES) {
		if (!fs.existsSync(path.join(modules, name, "package.json"))) problems.push(`missing ${name}`);
	}
	const dictation = [];
	const scan = (directory) => {
		if (!fs.existsSync(directory)) return;
		for (const name of fs.readdirSync(directory)) {
			if (name === "sherpa-onnx-node" || name.startsWith("sherpa-onnx") || name.includes("parakeet-tdt")) {
				dictation.push(path.relative(outputDir, path.join(directory, name)));
				continue;
			}
			const full = path.join(directory, name);
			if (fs.statSync(full).isDirectory()) scan(full);
		}
	};
	scan(outputDir);
	for (const found of dictation) problems.push(`dictation runtime present: ${found}`);
	return problems;
}
