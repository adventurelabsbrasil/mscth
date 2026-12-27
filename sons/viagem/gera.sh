#!/bin/bash
# junta fonte.js + three.js num arquivo só (viagem.js), para abrir com dois cliques
set -e; D="$(cd "$(dirname "$0")" && pwd)"; W="${1:-$(mktemp -d)}"; cd "$W"
[ -d node_modules/three ] || { npm init -y >/dev/null; npm i --silent three@0.188 esbuild; }
NODE_PATH="$W/node_modules" npx esbuild "$D/fonte.js" --bundle --minify --format=iife --global-name=ViagemMod --legal-comments=eof --outfile="$D/../viagem.js"
