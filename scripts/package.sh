#!/usr/bin/env bash
# Package Petal as a native macOS app: dist/Petal.app (and dist/Petal.dmg with --dmg).
# The app bundles Python, FastAPI and the static frontend; it needs no Docker or Node to run.
# Data is stored in ~/Library/Application Support/Petal.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
[ "$(uname)" = "Darwin" ] || { echo "package.sh builds a macOS app and must run on macOS."; exit 1; }

echo "✿ Building the frontend…"
(cd "$ROOT/frontend" && npm ci --no-audit --no-fund && npm run build)

echo "✿ Bundling the app…"
cd "$ROOT/backend"
uv sync --frozen --group desktop
rm -rf "$ROOT/build/pyinstaller" "$ROOT/dist/Petal.app"
uv run --frozen --group desktop pyinstaller \
  --noconfirm --clean --windowed \
  --name Petal \
  --icon "$ROOT/packaging/Petal.icns" \
  --osx-bundle-identifier app.petal.taskmanager \
  --add-data "$ROOT/frontend/out:static" \
  --collect-submodules uvicorn \
  --collect-submodules petal \
  --hidden-import UserNotifications \
  --copy-metadata petal \
  --workpath "$ROOT/build/pyinstaller" \
  --specpath "$ROOT/build/pyinstaller" \
  --distpath "$ROOT/dist" \
  src/petal/desktop.py

rm -rf "$ROOT/dist/Petal"  # PyInstaller's intermediate folder; the .app is self-contained

# Friendly version strings in Finder's Get Info.
VERSION="$(sed -n 's/^version = "\(.*\)"/\1/p' pyproject.toml)"
PLIST="$ROOT/dist/Petal.app/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $VERSION" "$PLIST" 2>/dev/null \
  || /usr/libexec/PlistBuddy -c "Add :CFBundleShortVersionString string $VERSION" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :NSHumanReadableCopyright string Petal" "$PLIST" 2>/dev/null || true

# Ad-hoc sign so macOS will run it locally (unsigned bundles get "damaged" warnings on Apple silicon).
codesign --force --deep --sign - "$ROOT/dist/Petal.app" >/dev/null 2>&1 || true

if [ "${1:-}" = "--dmg" ]; then
  echo "✿ Making a disk image…"
  rm -f "$ROOT/dist/Petal.dmg"
  STAGE="$(mktemp -d)"
  cp -R "$ROOT/dist/Petal.app" "$STAGE/"
  ln -s /Applications "$STAGE/Applications"
  hdiutil create -volname Petal -srcfolder "$STAGE" -ov -format UDZO "$ROOT/dist/Petal.dmg" >/dev/null
  rm -rf "$STAGE"
fi

echo "✿ Done: $ROOT/dist/Petal.app"
echo "  Open it with: open \"$ROOT/dist/Petal.app\"   (first launch: right-click → Open)"
