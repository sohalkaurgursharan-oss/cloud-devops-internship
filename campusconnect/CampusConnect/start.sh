#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
echo
echo "CampusConnect - one-command launcher"
echo "Installing dependencies (if needed), building, and starting the server..."
echo
exec npm start
