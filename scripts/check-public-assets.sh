#!/usr/bin/env bash
# Run on the VPS before switching Caddy to the candidate container.
set -euo pipefail
container=${1:?Specify the tested SUMUHUN container}
dest=/opt/sumuhun-public/site/_next/static
test -d "$dest"
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
docker cp "$container:/app/.next/static/." "$tmp/"
cd "$tmp"
test -d chunks
test -n "$(find chunks -type f -name '*.js' -print -quit)"
count=0
while IFS= read -r -d '' file; do
  path=${file#./}
  if [[ ! -e "$dest/$path" ]]; then
    install -D -m 644 "$file" "$dest/$path"
  fi
  cmp "$file" "$dest/$path"
  curl -fsS --max-time 15 "https://sumuhun.my.id/_next/static/$path" | cmp "$file" -
  ((count+=1))
done < <(find . -type f -print0)
echo "$count static assets verified for $container"
