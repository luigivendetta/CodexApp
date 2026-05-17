#!/usr/bin/env bash
set -euo pipefail

echo "Mobile release checklist:"
echo "  1. Verify privacy policy and store review notes."
echo "  2. Run npm --workspace @agentdock/mobile run typecheck."
echo "  3. Build with EAS or native store pipeline."
