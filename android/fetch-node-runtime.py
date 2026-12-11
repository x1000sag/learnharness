#!/usr/bin/env python3
"""Download the pinned Android arm64 Node 26 runtime and its shared libraries.

Node's official tarballs are Linux, not Android. This runtime is the Termux
aarch64 Node 26.14.0 build, which uses /system/bin/linker64. The libraries
are repathed to $ORIGIN so they load from the directory next to the binary
inside the application, not from a Termux install.
"""

import hashlib
import io
import lzma
import os
import pathlib
import stat
import subprocess
import sys
import tarfile
import urllib.error
import urllib.request

MIRROR = "https://mirror.accum.se/mirror/termux.dev/termux-main/"
PACKAGES = [
    ("pool/main/n/nodejs/nodejs_26.14.0_aarch64.deb", "04d8939b6fc4ff3d7c42d46c9700a214813e51e1385451eb2d52725bf269618c"),
    ("pool/main/c/c-ares/c-ares_1.34.9_aarch64.deb", "623d84855e176f3f2a415d24c0e1d2f529356f4b5439bb3313e6d7ff0da4585c"),
    ("pool/main/c/ca-certificates/ca-certificates_1%3A2026.12.03_all.deb", "88f0589eed0543064cf74b3c327e5dfe17a83dd00081e285c778872fddce7540"),
    ("pool/main/libc/libc++/libc++_30_aarch64.deb", "53d0b84a7ba7459024257cb94d5b136fe13ef858567f65a8064b35950799f2ca"),
    ("pool/main/libi/libicu/libicu_79.1_aarch64.deb", "83c980a010e957738e3567127801d66a1b9bd7e404a4fda98788048ee57d606c"),
    ("pool/main/libf/libffi/libffi_3.8.3_aarch64.deb", "b02d4d1ce52c70c621f2c550d4b79b465b5ab4b89a0f29719657ccef946de73b"),
    ("pool/main/libs/libsqlite/libsqlite_3.55.0_aarch64.deb", "0c8374c392f60b43eb61437dae1b30d1a45807960a6b80f356a398b6b722ea3a"),
    ("pool/main/o/openssl/openssl_1%3A3.6.5_aarch64.deb", "a2fb7856875e63ef6b90442752e05974813372c3ca86d2513a78ea43c67a0f8b"),
    ("pool/main/z/zlib/zlib_1.4_aarch64.deb", "e3027565ae50bcd8ba5113c988b589754ae192c9cc3e6afbe3e4ed7c06b2598e"),
]

SKIP_LIB_NAMES = {"capi.so", "legacy.so", "loader_attic.so"}


def members(deb_bytes):
    if deb_bytes[:8] != b"!<arch>\n":
        raise SystemExit("not a deb archive")
    offset = 8
    found = {}
    while offset + 60 <= len(deb_bytes):
        header = deb_bytes[offset : offset + 60]
        name = header[0:16].decode().strip()
        size = int(header[48:58].decode().strip())
        body = deb_bytes[offset + 60 : offset + 60 + size]
        found[name] = body
        offset += 60 + size
        if offset % 2:
            offset += 1
    name = next(item for item in found if item.startswith("data.tar"))
    raw = found[name]
    if name.endswith(".xz"):
        raw = lzma.decompress(raw)
    elif name.endswith(".gz"):
        import gzip
        raw = gzip.decompress(raw)
    elif name.endswith(".zst"):
        raise SystemExit("zstd deb is not supported")
    return tarfile.open(fileobj=io.BytesIO(raw))


def download(cache):
    cache.mkdir(parents=True, exist_ok=True)
    paths = []
    for url_path, sha256 in PACKAGES:
        dest = cache / os.path.basename(urllib.request.unquote(url_path))
        if not dest.exists() or hashlib.sha256(dest.read_bytes()).hexdigest() != sha256:
            url = MIRROR + url_path
            try:
                urllib.request.urlretrieve(url, dest)
            except urllib.error.HTTPError as exc:
                raise SystemExit(f"download failed {exc.code} for {url}") from exc
        digest = hashlib.sha256(dest.read_bytes()).hexdigest()
        if digest != sha256:
            raise SystemExit(f"checksum mismatch for {dest.name}")
        paths.append(dest)
    return paths


def extract(deb_path, output):
    archive = members(deb_path.read_bytes())
    prefix = "data/data/com.termux/files/usr/"
    for member in archive.getmembers():
        name = member.name[2:] if member.name.startswith("./") else member.name
        if name.startswith("/"):
            name = name[1:]
        if not name.startswith(prefix):
            continue
        relative = name[len(prefix) :]
        if member.issym() or member.islnk():
            if relative.startswith("lib/") or relative == "bin/node" or relative.endswith("cert.pem"):
                target = output / relative
                target.parent.mkdir(parents=True, exist_ok=True)
                if target.exists() or target.is_symlink():
                    target.unlink()
                os.symlink(member.linkname, target)
            continue
        if not member.isfile():
            continue
        keep = relative == "bin/node" or relative.startswith("lib/") or relative.endswith("cert.pem")
        if not keep:
            continue
        if relative.startswith("lib/") and os.path.basename(relative) in SKIP_LIB_NAMES:
            continue
        target = output / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        source = archive.extractfile(member)
        if source is None:
            continue
        target.write_bytes(source.read())
        if relative == "bin/node":
            target.chmod(target.stat().st_mode | stat.S_IEXEC)


def retarget(output):
    lib = output / "lib"
    node = output / "bin" / "node"
    if not node.is_file():
        raise SystemExit("node binary missing after extract")
    subprocess.check_call(["patchelf", "--set-rpath", "$ORIGIN/../lib", str(node)])
    for library in lib.iterdir():
        if not library.is_file() or library.is_symlink():
            continue
        if library.suffix == ".so" or ".so." in library.name:
            subprocess.check_call(["patchelf", "--set-rpath", "$ORIGIN", str(library)])
    # The linker opens the SONAME, which is not always the real filename.
    sonames = {}
    for library in lib.iterdir():
        if not library.is_file() or library.is_symlink():
            continue
        info = subprocess.run(["readelf", "-d", str(library)], check=True, capture_output=True, text=True).stdout
        for line in info.splitlines():
            if "(SONAME)" not in line:
                continue
            soname = line.split("[", 1)[1].split("]", 1)[0]
            sonames[soname] = library.name
    for soname, filename in sonames.items():
        link = lib / soname
        if link.exists() or link.is_symlink():
            continue
        os.symlink(filename, link)


def main():
    if len(sys.argv) != 3:
        raise SystemExit("usage: fetch-node-runtime.py <cache-dir> <output-dir>")
    cache = pathlib.Path(sys.argv[1])
    output = pathlib.Path(sys.argv[2])
    if output.exists():
        import shutil
        shutil.rmtree(output)
    output.mkdir(parents=True)
    for deb in download(cache):
        extract(deb, output)
    retarget(output)
    certs = list(output.rglob("cert.pem"))
    if certs:
        (output / "cert.pem").write_bytes(certs[0].read_bytes())
    print(output / "bin" / "node")


if __name__ == "__main__":
    main()
