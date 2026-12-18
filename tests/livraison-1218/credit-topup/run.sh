#!/bin/sh
# Prépare une copie de credit-topup et de sms-dlr où le client Supabase est remplacé par un faux (et Infobip par un faux fetch), puis lance les scénarios.
# Tout se passe dans un dossier temporaire : rien n'est écrit dans le dépôt. Node >= 22.18 exécute le TypeScript tel quel, sinon tsx.
set -e
here="$(cd "$(dirname "$0")" && pwd)"; root="$here/../../.."
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/.build"
cp "$root/supabase/functions/credit-topup/lib.ts" "$tmp/.build/"
sed 's#npm:@supabase/supabase-js@2#../mock-sb.ts#' "$root/supabase/functions/credit-topup/index.ts" > "$tmp/.build/index.ts"
sed 's#npm:@supabase/supabase-js@2#../mock-sb.ts#' "$root/supabase/functions/sms-dlr/index.ts" > "$tmp/.build/dlr.ts"
cp "$here/mock-sb.ts" "$here/credit-topup.sms.test.ts" "$here/sms-dlr.test.ts" "$tmp/"
echo '{"type":"module"}' > "$tmp/package.json"
cd "$tmp"
if node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=18)?0:1)'; then run="node"; else run="npx -y tsx"; fi
$run credit-topup.sms.test.ts
$run sms-dlr.test.ts
