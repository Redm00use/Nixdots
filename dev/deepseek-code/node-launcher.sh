#!/usr/bin/env bash
# Launcher for deepseek-code that adds node_modules/.bin to PATH
DIR="$(cd "$(dirname "$0")" && pwd)"
exec node "$DIR/src/index.js" "$@"
