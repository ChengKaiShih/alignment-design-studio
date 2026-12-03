"""Copy the browser entry point and its static assets to the deployment directory."""
from pathlib import Path
from shutil import copy2, copytree, rmtree

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "dist"

if OUTPUT.is_symlink():
    raise RuntimeError("dist must be a directory within the checkout")
if OUTPUT.exists():
    rmtree(OUTPUT)
OUTPUT.mkdir()
copy2(ROOT / "index.html", OUTPUT / "index.html")
for folder in ("src", "data"):
    copytree(ROOT / folder, OUTPUT / folder, ignore=lambda _, names: [name for name in names if name.startswith(".")])
