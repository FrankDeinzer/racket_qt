#!/usr/bin/env python3
"""Recover the preloaded file tree from a linked Emscripten module (<name>.js + <name>.data).

Unlike qt-shim/wasm/tools/unpack-share.py this reads a *module* loader (minified, unquoted keys), as left behind in
qt-shim/build/wasm-drracket. Writes the files below <outdir>/tree.

usage: unpack-module-data.py <name.js> <name.data> <outdir>
"""
import os
import re
import sys

js_path, data_path, outdir = sys.argv[1:4]
js = open(js_path, encoding="utf-8", errors="replace").read()
data = open(data_path, "rb").read()
entry = re.compile(r'\{\s*"?filename"?\s*:\s*"((?:[^"\\]|\\.)*)"\s*,\s*"?start"?\s*:\s*([0-9.e]+)\s*,\s*"?end"?\s*:\s*([0-9.e]+)')
files = [(m[1], int(float(m[2])), int(float(m[3]))) for m in entry.finditer(js)]
if not files:
    raise SystemExit("no file metadata found in %s" % js_path)
root = os.path.abspath(os.path.join(outdir, "tree"))
pos = 0
for name, start, end in files:
    if start != pos:                      # the packer writes files back to back: a gap means misread metadata
        raise SystemExit("offset gap before %s: %d != %d" % (name, start, pos))
    pos = end
    if not name.startswith("/") or "\\" in name:
        raise SystemExit("unexpected filename %r" % name)
    dest = os.path.normpath(os.path.join(root, name.lstrip("/")))
    if not dest.startswith(root + os.sep):
        raise SystemExit("path escapes the output directory: %r" % name)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, "wb") as out:
        out.write(data[start:end])
if pos != len(data):
    raise SystemExit("metadata covers %d of %d bytes" % (pos, len(data)))
print("%d files, %d bytes -> %s" % (len(files), pos, root))
