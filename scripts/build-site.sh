#!/usr/bin/env bash
set -euo pipefail

# Validar sintaxis de objetos.json antes de compilar para evitar despliegues rotos
node -e "JSON.parse(require('fs').readFileSync('objetos.json', 'utf8')); console.log('>>> objetos.json válido');"

rm -rf _site
mkdir -p _site

cp index.html 404.html objetos.json _site/
cp -r assets _site/assets
cp -r objeto _site/objeto
if [ -d qr ]; then
  cp -r qr _site/qr
fi

# Recorre cada carpeta de maqueta en la raíz (Vite o HTML estático)
for dir in */; do
  name="${dir%/}"
  case "$name" in
    assets|objeto|qr|scripts|netlify|functions|_site|.git|.github|plano-inclinado-v1) continue ;;
  esac

  if [ -f "$name/package.json" ]; then
    echo ">>> Compilando maqueta Vite: $name"
    (cd "$name" && npm ci && npm run build)
    mkdir -p "_site/$name"
    cp -r "$name/dist/." "_site/$name/"
    if [ -d "$name/public" ]; then
      mkdir -p "_site/$name/public"
      cp -r "$name/public/." "_site/$name/public/"
    fi
  elif [ -f "$name/index.html" ]; then
    echo ">>> Copiando maqueta estática: $name"
    mkdir -p "_site/$name"
    cp -r "$name/." "_site/$name/"
  fi
done

echo ">>> Build completo en _site/"
