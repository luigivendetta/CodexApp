#!/usr/bin/env bash
set -euo pipefail

echo "Desktop release checklist:"
echo "  1. Build bridge."
echo "  2. Package with signed Tauri wrapper."
echo "  3. Verify update signature and diagnostics redaction."
