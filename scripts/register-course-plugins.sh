#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
if [ -x .local-runtime/bin/node ]; then export PATH="$PWD/.local-runtime/bin:$PATH"; fi
exec node scripts/install.mjs headless-third-party "$@"
