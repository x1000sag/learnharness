package ai.learnharness.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

/**
 * The application window. LearnHarness is the WebView of the on-device
 * loopback server. Navigations stay in this view; there is no remote
 * server address and no handoff to the system browser.
 */
public final class MainActivity extends Activity {
	private TextView status;
	private WebView webView;

	@Override
	protected void onCreate(Bundle savedInstanceState) {
		super.onCreate(savedInstanceState);
		FrameLayout root = new FrameLayout(this);
		status = new TextView(this);
		status.setText("Starting LearnHarness…");
		status.setGravity(Gravity.CENTER);
		status.setTextColor(Color.WHITE);
		status.setBackgroundColor(Color.BLACK);
		status.setPadding(48, 48, 48, 48);
		webView = new WebView(this);
		webView.setVisibility(FrameLayout.GONE);
		WebViewClient client = new WebViewClient() {
			@Override
			public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
				return false;
			}
		};
		webView.setWebViewClient(client);
		webView.getSettings().setJavaScriptEnabled(true);
		webView.getSettings().setDomStorageEnabled(true);
		root.addView(webView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
		root.addView(status, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
		setContentView(root);
		startService(new Intent(this, CdpService.class));
		Thread starter = new Thread(this::startServer, "learnharness-start");
		starter.start();
	}

	private void startServer() {
		try {
			int port = LearnHarnessServer.start(this);
			boolean ready = LearnHarnessServer.waitUntilReady(120_000);
			String url = "http://127.0.0.1:" + port + "/";
			runOnUiThread(() -> {
				if (ready) {
					status.setVisibility(FrameLayout.GONE);
					webView.setVisibility(FrameLayout.VISIBLE);
					webView.loadUrl(url);
				} else {
					status.setText("LearnHarness did not start.\n\n" + LearnHarnessServer.logTail());
				}
			});
		} catch (Exception error) {
			android.util.Log.e(LearnHarnessServer.TAG, "server did not start", error);
			runOnUiThread(() -> status.setText("LearnHarness did not start.\n\n" + error.getMessage()));
		}
	}
}
