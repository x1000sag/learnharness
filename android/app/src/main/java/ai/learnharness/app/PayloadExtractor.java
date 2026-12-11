package ai.learnharness.app;

import android.content.Context;
import android.system.ErrnoException;
import android.system.Os;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** Copies the packaged Node runtime, host scripts, and standalone server into app-private storage. */
final class PayloadExtractor {
	private PayloadExtractor() {}

	static File ensure(Context context) throws IOException {
		File root = context.getFilesDir();
		String stamp = readAsset(context, "runtime/STAMP").trim();
		File stampFile = new File(root, "runtime.stamp");
		File server = new File(root, "server/server.js");
		if (stampFile.isFile() && stamp.equals(TextFiles.read(stampFile).trim()) && server.isFile()) return root;
		deleteTree(new File(root, "node"));
		deleteTree(new File(root, "server"));
		deleteTree(new File(root, "host"));
		unzip(context, "runtime/server.zip", new File(root, "server"));
		unzip(context, "runtime/host.zip", new File(root, "host"));
		if (!server.isFile()) throw new IOException("Android server payload is missing server.js");
		TextFiles.write(stampFile, stamp);
		return root;
	}

	private static void unzip(Context context, String asset, File dest) throws IOException {
		deleteTree(dest);
		if (!dest.mkdirs() && !dest.isDirectory()) throw new IOException("could not create " + dest);
		try (ZipInputStream zip = new ZipInputStream(context.getAssets().open(asset))) {
			byte[] buffer = new byte[64 * 1024];
			ZipEntry entry;
			while ((entry = zip.getNextEntry()) != null) {
				if (entry.isDirectory()) continue;
				String name = entry.getName();
				if (unsafeZipPath(name)) throw new IOException("refusing payload path " + name);
				File out = new File(dest, name);
				File parent = out.getParentFile();
				if (parent != null && !parent.isDirectory() && !parent.mkdirs()) throw new IOException("could not create " + parent);
				try (FileOutputStream file = new FileOutputStream(out)) {
					int read;
					while ((read = zip.read(buffer)) != -1) file.write(buffer, 0, read);
				}
				zip.closeEntry();
			}
		}
		File links = new File(dest, "SYMLINKS");
		if (!links.isFile()) return;
		for (String line : TextFiles.read(links).split("\n")) {
			if (line.isEmpty()) continue;
			int tab = line.indexOf('\t');
			if (tab < 1) throw new IOException("bad payload symlink " + line);
			File link = new File(dest, line.substring(0, tab));
			if (link.exists()) continue;
			try {
				Os.symlink(line.substring(tab + 1), link.getAbsolutePath());
			} catch (ErrnoException error) {
				throw new IOException("could not link " + link.getName(), error);
			}
		}
	}

	/** A catch-all route such as `[...segment]` contains the letters `..` without being a parent segment. */
	private static boolean unsafeZipPath(String name) {
		if (name.startsWith("/") || name.indexOf('\\') >= 0) return true;
		for (String part : name.split("/")) {
			if ("..".equals(part)) return true;
		}
		return false;
	}

	private static String readAsset(Context context, String name) throws IOException {
		try (InputStream input = context.getAssets().open(name)) {
			return TextFiles.read(input);
		}
	}

	private static void deleteTree(File file) {
		if (file == null || !file.exists()) return;
		File[] children = file.listFiles();
		if (children != null) for (File child : children) deleteTree(child);
		file.delete();
	}
}
