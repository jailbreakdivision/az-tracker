#!/bin/sh
# Veröffentlicht die App auf GitHub Pages:
# Tests laufen lassen, App bauen, Ergebnis in den Zweig "gh-pages" hochladen.
set -e
cd "$(dirname "$0")/.."

npm test
npm run build

REMOTE=$(git remote get-url origin)
NAME=$(git config user.name)
EMAIL=$(git config user.email)
HELPER=$(git config --get-all credential.helper | tail -1)

cd dist
touch .nojekyll
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="$NAME" -c user.email="$EMAIL" commit -q -m "Veröffentlichung $(date '+%Y-%m-%d %H:%M')"
git -c credential.helper= -c credential.helper="$HELPER" push -q -f "$REMOTE" gh-pages
rm -rf .git
echo "Veröffentlicht."
