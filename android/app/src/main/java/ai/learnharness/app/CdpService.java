package ai.learnharness.app;

import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;
import android.util.Log;
import android.webkit.WebView;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;

/**
 * Hidden WebView that speaks the browser-service CDP handshake. It runs in
 * its own process so the learner's window is not a DevTools target, and it
 * is a service so leaving that window does not tear the socket down.
 */
public final class CdpService extends Service {
	private static boolean started;
	private WebView webView;
	private ServerSocket server;

	@Override
	public IBinder onBind(Intent intent) {
		return null;
	}

	@Override
	public int onStartCommand(Intent intent, int flags, int startId) {
		if (!started) {
			started = true;
			if (Build.VERSION.SDK_INT >= 28) WebView.setDataDirectorySuffix("cdp");
			WebView.setWebContentsDebuggingEnabled(true);
			webView = new WebView(this);
			webView.getSettings().setJavaScriptEnabled(true);
			webView.loadUrl("about:blank");
			Thread thread = new Thread(this::publish, "learnharness-cdp");
			thread.start();
		}
		return START_STICKY;
	}

	private void publish() {
		try {
			String socket = waitForSocket();
			if (socket == null) {
				Log.e(LearnHarnessServer.TAG, "browser-service WebView did not open a DevTools socket");
				return;
			}
			server = new ServerSocket(0, 50, InetAddress.getByName("127.0.0.1"));
			File portFile = new File(getFilesDir(), "profile/cdp.port");
			File parent = portFile.getParentFile();
			if (parent != null && !parent.isDirectory()) parent.mkdirs();
			TextFiles.write(portFile, Integer.toString(server.getLocalPort()));
			Log.i(LearnHarnessServer.TAG, "BROWSER_SERVICE_CDP " + server.getLocalPort());
			while (!Thread.currentThread().isInterrupted()) {
				Socket client = server.accept();
				Thread bridge = new Thread(() -> bridge(client, socket), "learnharness-cdp-bridge");
				bridge.start();
			}
		} catch (IOException error) {
			Log.e(LearnHarnessServer.TAG, "browser-service proxy stopped", error);
		}
	}

	private String waitForSocket() {
		String marker = "webview_devtools_remote_" + android.os.Process.myPid();
		long end = System.currentTimeMillis() + 20_000;
		while (System.currentTimeMillis() < end) {
			// The socket name is fixed for this process. Apps cannot read
			// /proc/net/unix, so readiness is a successful abstract-namespace connect.
			if (socketListening(marker)) return marker;
			try { Thread.sleep(200); } catch (InterruptedException interrupted) { Thread.currentThread().interrupt(); return null; }
		}
		return null;
	}

	private static boolean socketListening(String name) {
		android.net.LocalSocket socket = new android.net.LocalSocket();
		try {
			socket.connect(new android.net.LocalSocketAddress(name, android.net.LocalSocketAddress.Namespace.ABSTRACT));
			return true;
		} catch (IOException error) {
			return false;
		} finally {
			try { socket.close(); } catch (IOException ignored) { /* closed */ }
		}
	}

	private static void bridge(Socket client, String socketName) {
		android.net.LocalSocket local = new android.net.LocalSocket();
		try {
			local.connect(new android.net.LocalSocketAddress(socketName, android.net.LocalSocketAddress.Namespace.ABSTRACT));
			Thread outbound = new Thread(() -> pump(client, local), "learnharness-cdp-out");
			outbound.start();
			pump(local.getInputStream(), client.getOutputStream());
			outbound.join(1000);
		} catch (IOException | InterruptedException error) {
			Log.e(LearnHarnessServer.TAG, "browser-service bridge closed", error);
		} finally {
			try { client.close(); } catch (IOException ignored) { /* closed */ }
			try { local.close(); } catch (IOException ignored) { /* closed */ }
		}
	}

	private static void pump(Socket from, android.net.LocalSocket to) {
		try {
			pump(from.getInputStream(), to.getOutputStream());
		} catch (IOException error) {
			Log.e(LearnHarnessServer.TAG, "browser-service pump closed", error);
		}
	}

	private static void pump(InputStream in, OutputStream out) {
		byte[] buffer = new byte[8192];
		try {
			int read;
			while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
			out.flush();
		} catch (IOException ignored) {
			// The other side closed the CDP connection.
		}
	}

	@Override
	public void onDestroy() {
		if (webView != null) webView.destroy();
		if (server != null) try { server.close(); } catch (IOException ignored) { /* closing */ }
		super.onDestroy();
	}
}
