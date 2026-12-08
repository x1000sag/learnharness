import fs from "node:fs";
import http from "node:http";

/**
 * Spawned by the on-device server in place of Electron --browser-service.
 * The Android host writes the CDP port after its hidden WebView is listening.
 * This process prints the existing handshake line and stays up for the check.
 */
const portFile = process.env.LH_ANDROID_CDP_PORT_FILE;
if (!portFile) {
	console.error("LH_ANDROID_CDP_PORT_FILE is not set");
	process.exit(1);
}

const deadline = Date.now() + 12_000;

function sleep(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readPort() {
	while (Date.now() < deadline) {
		if (fs.existsSync(portFile)) {
			const port = fs.readFileSync(portFile, "utf8").trim();
			if (/^\d+$/.test(port)) return port;
		}
		await sleep(100);
	}
	return null;
}

function version(port) {
	return new Promise((resolve, reject) => {
		const req = http.get(`http://127.0.0.1:${port}/json/version`, (res) => {
			let body = "";
			res.setEncoding("utf8");
			res.on("data", (chunk) => {
				body += chunk;
			});
			res.on("end", () => {
				try {
					resolve(JSON.parse(body));
				} catch (error) {
					reject(error);
				}
			});
		});
		req.on("error", reject);
	});
}

const port = await readPort();
if (!port) process.exit(1);

let info = null;
while (Date.now() < deadline) {
	try {
		info = await version(port);
		if (info && typeof info.webSocketDebuggerUrl === "string" && info.webSocketDebuggerUrl.length > 0) break;
	} catch {
		info = null;
	}
	await sleep(100);
}
if (!info?.webSocketDebuggerUrl) process.exit(1);

console.log(`BROWSER_SERVICE_CDP ${port}`);
if (process.channel) process.on("disconnect", () => process.exit(0));
else setInterval(() => {}, 1 << 30);
