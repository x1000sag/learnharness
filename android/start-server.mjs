import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { androidLaunchEnv } from "./launch-env.mjs";

const [appPrivateDir, serverEntry, port] = process.argv.slice(2);
if (!appPrivateDir || !serverEntry || !port) {
	console.error("usage: start-server.mjs <app-private-dir> <server.js> <port>");
	process.exit(1);
}

const env = androidLaunchEnv({ appPrivateDir, port, baseEnv: process.env });
for (const key of Object.keys(process.env)) {
	if (!(key in env)) delete process.env[key];
}
Object.assign(process.env, env);
fs.mkdirSync(appPrivateDir, { recursive: true });
fs.writeFileSync(path.join(appPrivateDir, "node.pid"), `${process.pid}\n`);
await import(pathToFileURL(serverEntry).href);
