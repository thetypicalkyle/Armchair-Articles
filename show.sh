#!/bin/sh
# Puts site/ on the branch main, which GitHub Pages shows. The old addresses /wheel/ and /bubble/ lead to the front page.
set -e
cd "$(dirname "$0")"
git fetch -q origin main
dir=$(mktemp -d)
git worktree add -q --detach "$dir" origin/main
trap 'git worktree remove --force "$dir"' EXIT
find "$dir" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -r site/. "$dir/"
touch "$dir/.nojekyll"
v=$(date -u +%Y%m%d%H%M%S)
# a new number for every version, so that no browser mixes old and new files
sed -i -E "s#(src|href)=\"((engine|style|articles)/[^\"?]+)\"#\1=\"\2?v=$v\"#g" "$dir/index.html"
for old in wheel bubble; do
  mkdir -p "$dir/$old"
  printf '<!DOCTYPE html><meta charset="utf-8"><title>Moved</title><meta http-equiv="refresh" content="0; url=../"><a href="../">The wheels are on the front page now</a>\n' > "$dir/$old/index.html"
done
cd "$dir"
git add -A
git -c user.name="Armchair Articles" -c user.email="armchairarticles@users.noreply.github.com" commit -q -m "${1:-Update the test site}" -m "${2:-}"
git push -q origin HEAD:main
echo "version $v is on its way"
