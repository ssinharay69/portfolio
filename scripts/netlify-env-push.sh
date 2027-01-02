#!/usr/bin/env bash
# Push .env.netlify.<target> to the linked Netlify site, per deploy context.
#   staging    -> branch-deploy + deploy-preview
#   production -> production
# One-time setup in the repo folder:  npx netlify-cli login && npx netlify-cli link
# Usage:  bash scripts/netlify-env-push.sh staging|production
set -euo pipefail
target="${1:?usage: netlify-env-push.sh staging|production}"
file=".env.netlify.$target"
[[ -f "$file" ]] || { echo "Missing $file"; exit 1; }
case "$target" in
  staging)    contexts=(branch-deploy deploy-preview) ;;
  production) contexts=(production) ;;
  *) echo "target must be staging or production"; exit 1 ;;
esac
netlify=(npx -y netlify-cli)
# Values that are not secret (everything else is stored as a Netlify secret).
plain=" MESSAGES_TO MESSAGES_FROM SPOTIFY_REDIRECT_URI SITE_URL "

while IFS= read -r line || [[ -n "$line" ]]; do
  [[ -z "${line// }" || "$line" == \#* ]] && continue
  key="${line%%=*}"; val="${line#*=}"
  val="${val%\"}"; val="${val#\"}"
  if [[ -z "$val" || "$val" == *PASSWORD@* ]]; then echo "skip  $key (not filled in)"; continue; fi
  flags=(--context "${contexts[@]}")
  [[ "$plain" == *" $key "* ]] || flags+=(--secret)
  "${netlify[@]}" env:set "$key" "$val" "${flags[@]}" --force >/dev/null
  echo "set   $key -> ${contexts[*]}"
done < "$file"
echo "Done. Trigger a new deploy in Netlify for the values to take effect."
