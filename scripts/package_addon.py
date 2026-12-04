"""Build a flat SkyPlay add-on ZIP and a sample HTTPS repository entry."""
import argparse
import hashlib
import json
import pathlib
import zipfile

parser = argparse.ArgumentParser()
parser.add_argument("source", type=pathlib.Path)
parser.add_argument("output", type=pathlib.Path)
parser.add_argument("--url", default="https://your-site.example/extensions/demo.zip")
args = parser.parse_args()
manifest = json.loads((args.source / "manifest.json").read_text(encoding="utf-8"))
args.output.parent.mkdir(parents=True, exist_ok=True)
files = [args.source / name for name in ("manifest.json", "index.js", "LICENSE")]
resources = args.source / "resources"
if resources.exists():
    files += [file for file in resources.rglob("*") if file.is_file()]
if any(file.is_symlink() for file in files):
    raise ValueError("Symlinks are not supported")
if len(files) > 128 or sum(file.stat().st_size for file in files) > 2_000_000:
    raise ValueError("Package exceeds installer limits")
if any(file.stat().st_size > 512_000 for file in files):
    raise ValueError("File exceeds installer limit")
with zipfile.ZipFile(args.output, "w", zipfile.ZIP_DEFLATED) as archive:
    for file in files:
        archive.write(file, file.relative_to(args.source).as_posix())
index = {"formatVersion": 1, "addons": [{
    "id": manifest["id"], "name": manifest["name"], "version": manifest["version"], "category": manifest.get("category", "video"),
    "url": args.url, "sha256": hashlib.sha256(args.output.read_bytes()).hexdigest()
}]}
args.output.with_suffix(".repository.json").write_text(json.dumps(index, ensure_ascii=False, indent=2), encoding="utf-8")
print(args.output)
