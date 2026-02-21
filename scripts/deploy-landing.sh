#!/bin/bash
# ──────────────────────────────────────────────────────────
# Build the Astro landing page and package it for Hostinger
# Usage: bash scripts/deploy-landing.sh
# Output: wmch-landing-deploy.zip (upload to Hostinger)
# ──────────────────────────────────────────────────────────
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

DEPLOY_DIR="$ROOT/deploy-landing"
ZIP_NAME="wmch-landing-deploy.zip"

echo "🔧 Installing dependencies..."
npm install

echo "🏗️  Building landing page (+ internal packages)..."
npm run build:landing

echo "📦 Packaging deploy bundle..."
rm -rf "$DEPLOY_DIR" "$ZIP_NAME"
mkdir -p "$DEPLOY_DIR"

# Copy built output (server + client assets)
cp -r apps/landing/dist "$DEPLOY_DIR/dist"

# Copy public assets (favicons, logos, etc.)
if [ -d apps/landing/public ]; then
  cp -r apps/landing/public "$DEPLOY_DIR/public"
fi

# Create a minimal package.json for Hostinger
cat > "$DEPLOY_DIR/package.json" << 'PKGJSON'
{
  "name": "wmch-landing",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "start": "node dist/server/entry.mjs"
  },
  "engines": {
    "node": ">=20.0.0"
  }
}
PKGJSON

# Create .env template
cat > "$DEPLOY_DIR/.env" << 'ENVFILE'
# Hostinger Node.js environment
HOST=0.0.0.0
PORT=3000
ENVFILE

# Zip everything
cd "$DEPLOY_DIR"
zip -r "$ROOT/$ZIP_NAME" . -x '*.DS_Store'
cd "$ROOT"

# Cleanup
rm -rf "$DEPLOY_DIR"

echo ""
echo "✅ Deploy package ready: $ZIP_NAME"
echo "   Size: $(du -sh "$ZIP_NAME" | cut -f1)"
echo ""
echo "📋 Next steps:"
echo "   1. Upload $ZIP_NAME to Hostinger Node.js hosting"
echo "   2. Set startup command: npm start"
echo "   3. Set env vars: HOST=0.0.0.0, PORT=<hostinger-assigned-port>"
echo "   4. Start the application from Hostinger dashboard"
