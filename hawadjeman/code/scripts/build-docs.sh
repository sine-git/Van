#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
HTML_FILE="$ROOT_DIR/docs/ARCHITECTURE.html"
PDF_FILE="$ROOT_DIR/docs/ARCHITECTURE_HAWA_DJEMAN_PRESTIGE.pdf"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

if [ ! -x "$CHROME" ]; then
  echo "Erreur: Google Chrome introuvable à $CHROME"
  exit 1
fi

"$CHROME" \
  --headless=new \
  --disable-gpu \
  --no-sandbox \
  --user-data-dir=/tmp/chrome-pdf-profile \
  --print-to-pdf="$PDF_FILE" \
  --print-to-pdf-no-header \
  "file://$HTML_FILE"

echo "PDF généré avec succès : $PDF_FILE"
