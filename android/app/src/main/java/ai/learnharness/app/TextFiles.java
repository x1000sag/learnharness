package ai.learnharness.app;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** File helpers that stay on the Android 8 API. */
final class TextFiles {
	private TextFiles() {}

	static String read(File file) throws IOException {
		try (InputStream input = new java.io.FileInputStream(file)) {
			return new String(readFully(input), StandardCharsets.UTF_8);
		}
	}

	static String read(InputStream input) throws IOException {
		return new String(readFully(input), StandardCharsets.UTF_8);
	}

	static void write(File file, String text) throws IOException {
		try (FileOutputStream output = new FileOutputStream(file)) {
			output.write(text.getBytes(StandardCharsets.UTF_8));
		}
	}

	private static byte[] readFully(InputStream input) throws IOException {
		ByteArrayOutputStream output = new ByteArrayOutputStream();
		byte[] buffer = new byte[8192];
		int read;
		while ((read = input.read(buffer)) != -1) output.write(buffer, 0, read);
		return output.toByteArray();
	}
}
