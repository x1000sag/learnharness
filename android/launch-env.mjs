import path from "node:path";

/** The Android server listens only on the device loopback interface. */
export const LOOPBACK_HOST = "127.0.0.1";

/**
 * Paths for one on-device profile. `home` is the process-visible directory
 * the existing file tools treat as the learner home. Records and credentials
 * stay inside that same application-private directory, in separate files.
 */
export function androidAppPaths(appPrivateDir) {
	if (typeof appPrivateDir !== "string" || !path.isAbsolute(appPrivateDir)) {
		throw new Error("Android app-private directory must be an absolute path");
	}
	return {
		home: appPrivateDir,
		dataDir: path.join(appPrivateDir, "data"),
		authFile: path.join(appPrivateDir, "auth.json"),
	};
}

/**
 * Environment for the on-device standalone server. A base environment may
 * supply PATH and the Android runtime library path. The bind address is
 * always loopback, and the desktop shell's credential channel is not copied
 * through: this process is the Android server, not the Electron main process.
 */
/**
 * @param {{ appPrivateDir: string, port: number | string, baseEnv?: Record<string, string | undefined> }} input
 * @returns {Record<string, string>}
 */
export function androidLaunchEnv({ appPrivateDir, port, baseEnv = {} }) {
	const paths = androidAppPaths(appPrivateDir);
	const portNumber = Number(port);
	if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) {
		throw new Error("Android server port must be a TCP port");
	}
	/** @type {Record<string, string>} */
	const env = {};
	for (const [key, value] of Object.entries(baseEnv)) {
		if (typeof value === "string") env[key] = value;
	}
	env.HOSTNAME = LOOPBACK_HOST;
	env.PORT = String(portNumber);
	env.NODE_ENV = "production";
	env.LH_DATA_DIR = paths.dataDir;
	env.LH_AUTH_FILE = paths.authFile;
	env.HOME = paths.home;
	env.USERPROFILE = paths.home;
	delete env.LH_DESKTOP_SERVER;
	delete env.LH_DESKTOP_API_SECRET;
	delete env.ELECTRON_RUN_AS_NODE;
	for (const key of Object.keys(env)) {
		if (/^(GH_TOKEN|GITHUB_TOKEN|GH_HOST|GIT_ASKPASS)$/.test(key)) delete env[key];
	}
	return env;
}
