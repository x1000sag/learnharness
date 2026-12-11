package ai.learnharness.app;

import android.content.Context;
import android.util.Log;

import java.io.File;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Starts the standalone server on 127.0.0.1 with the app-private profile. */
final class LearnHarnessServer {
	static final String TAG = "LearnHarness";
	private static Process process;
	private static int port;
	private static final StringBuilder logTail = new StringBuilder();

	private LearnHarnessServer() {}

	static synchronized int start(Context context) throws IOException {
		if (process != null && process.isAlive() && port > 0) return port;
		File root = PayloadExtractor.ensure(context);
		File profile = new File(root, "profile");
		File tmp = new File(root, "tmp");
		if (!profile.isDirectory() && !profile.mkdirs()) throw new IOException("could not create the app profile");
		if (!tmp.isDirectory() && !tmp.mkdirs()) throw new IOException("could not create the temp directory");
		stopPrevious(new File(profile, "node.pid"));
		port = freePort();
		File node = new File(context.getApplicationInfo().nativeLibraryDir, "libnode.so");
		if (!node.isFile()) throw new IOException("Android Node binary is missing from the package");
		ProcessBuilder builder = new ProcessBuilder(
			node.getAbsolutePath(),
			new File(root, "host/start-server.mjs").getAbsolutePath(),
			profile.getAbsolutePath(),
			new File(root, "server/server.js").getAbsolutePath(),
			Integer.toString(port)
		);
		builder.environment().put("TMPDIR", tmp.getAbsolutePath());
		builder.environment().put("LH_ANDROID_BROWSER_SERVICE", new File(root, "host/browser-service.mjs").getAbsolutePath());
		builder.environment().put("LH_ANDROID_CDP_PORT_FILE", new File(profile, "cdp.port").getAbsolutePath());
		File cert = new File(root, "host/cert.pem");
		if (cert.isFile()) builder.environment().put("SSL_CERT_FILE", cert.getAbsolutePath());
		builder.redirectErrorStream(true);
		process = builder.start();
		TextFiles.write(new File(profile, "server.port"), Integer.toString(port));
		Thread logger = new Thread(() -> drain(process), "learnharness-server-log");
		logger.setDaemon(true);
		logger.start();
		return port;
	}

	static boolean waitUntilReady(int timeoutMs) {
		long end = System.currentTimeMillis() + timeoutMs;
		while (System.currentTimeMillis() < end) {
			if (process != null && !process.isAlive()) return false;
			HttpURLConnection connection = null;
			try {
				connection = (HttpURLConnection) new URL("http://127.0.0.1:" + port + "/").openConnection();
				connection.setConnectTimeout(500);
				connection.setReadTimeout(500);
				connection.connect();
				if (connection.getResponseCode() > 0) return true;
			} catch (IOException ignored) {
				try { Thread.sleep(200); } catch (InterruptedException interrupted) { Thread.currentThread().interrupt(); return false; }
			} finally {
				if (connection != null) connection.disconnect();
			}
		}
		return false;
	}

	static synchronized String logTail() {
		return logTail.toString();
	}

	private static int freePort() throws IOException {
		try (ServerSocket socket = new ServerSocket(0, 1, InetAddress.getByName("127.0.0.1"))) {
			return socket.getLocalPort();
		}
	}

	private static void stopPrevious(File pidFile) {
		if (!pidFile.isFile()) return;
		try {
			int pid = Integer.parseInt(TextFiles.read(pidFile).trim());
			android.os.Process.killProcess(pid);
		} catch (Exception ignored) {
			// The previous process is already gone.
		}
	}

	private static void drain(Process child) {
		try (var input = child.getInputStream()) {
			byte[] buffer = new byte[4096];
			int read;
			while ((read = input.read(buffer)) != -1) {
				String text = new String(buffer, 0, read, StandardCharsets.UTF_8);
				Log.i(TAG, text);
				synchronized (LearnHarnessServer.class) {
					logTail.append(text);
					if (logTail.length() > 8000) logTail.delete(0, logTail.length() - 8000);
				}
			}
		} catch (IOException error) {
			Log.e(TAG, "server log closed", error);
		}
	}

}
