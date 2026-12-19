#!/usr/bin/env bash
set -euo pipefail

# Regenerate the bounded static homepage snapshot and publish it to the public repo.
# Run this script from any directory inside the repository checkout.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

if ! git rev-parse --show-toplevel >/dev/null 2>&1; then
  echo "Error: deploy.sh must run inside a Git repository." >&2
  exit 1
fi

REMOTE_URL="$(git remote get-url origin 2>/dev/null || true)"
if [[ "$REMOTE_URL" != *"www.esgbonn.de"* ]]; then
  echo "Error: origin must point to the public www.esgbonn.de repository." >&2
  echo "Current origin: ${REMOTE_URL:-<missing>}" >&2
  exit 1
fi

if ! command -v wget >/dev/null 2>&1; then
  echo "Error: wget is required." >&2
  exit 1
fi

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/esg-static-deploy.XXXXXX")"
trap 'rm -rf "$TMP_DIR"' EXIT
DOWNLOAD_DIR="$TMP_DIR/download"
mkdir -p "$DOWNLOAD_DIR" public

wget --quiet --show-progress \
  --page-requisites \
  --convert-links \
  --adjust-extension \
  --no-parent \
  --no-host-directories \
  --directory-prefix="$DOWNLOAD_DIR" \
  https://esgbonn.de/

mkdir -p "$DOWNLOAD_DIR/wp-content/themes/esg-custom/assets/images"
wget --quiet \
  --output-document="$DOWNLOAD_DIR/wp-content/themes/esg-custom/assets/images/school-logo-dark.svg" \
  https://esgbonn.de/wp-content/themes/esg-custom/assets/images/school-logo-dark.svg

rm -rf public
mkdir -p public
cp -R "$DOWNLOAD_DIR"/. public/

python3 - <<'PY'
from pathlib import Path
import re

root = Path("public")

for path in sorted(root.rglob("*"), key=lambda item: len(item.parts), reverse=True):
    if path.is_file() and "?" in path.name:
        target = path.with_name(path.name.split("?", 1)[0])
        if target.exists():
            target.unlink()
        path.rename(target)

html = root / "index.html"
text = html.read_text(encoding="utf-8")
text = text.replace("https://esgbonn.de/wp-content/", "wp-content/")
text = text.replace("https://esgbonn.de/assets/", "assets/")
text = text.replace("%3F", "")
text = re.sub(r'''([A-Za-z0-9_./-]+)\\?ver=[^"'& )]+''', r"\\1", text)
html.write_text(text, encoding="utf-8")

for path in root.rglob("*"):
    if path.is_file() and path.suffix.lower() in {".html", ".md", ".svg", ".css", ".js"}:
        content = path.read_text(encoding="utf-8", errors="ignore")
        path.write_text("\\n".join(line.rstrip() for line in content.splitlines()) + "\\n", encoding="utf-8")

(root / "README.md").write_text(
    "# ESG Bonn — static snapshot\\n\\n"
    "This directory is a static snapshot of the public WordPress homepage at `https://esgbonn.de/`.\\n\\n"
    "The snapshot preserves the rendered homepage and its downloaded local assets. WordPress\\n"
    "administration, forms, search, calendars, AJAX, and other dynamic features are not included.\\n"
    "Navigation links outside this snapshot continue to point to the canonical WordPress site.\\n\\n"
    "Regenerate and publish it with `./deploy.sh`.\\n",
    encoding="utf-8",
)
PY

git add public deploy.sh
git diff --cached --check
git diff --cached --quiet && echo "No changes to publish." && exit 0

git commit -m "chore: refresh static WordPress snapshot"
git push origin main

echo "Static snapshot deployed successfully."
