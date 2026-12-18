#!/bin/sh
# Prépare une copie de credit-topup où le client Supabase est remplacé par un faux, puis lance les 6 scénarios.
set -e
cd "$(dirname "$0")"
rm -rf .build && mkdir .build
cp ../../supabase/functions/credit-topup/lib.ts .build/
sed 's#npm:@supabase/supabase-js@2#../mock-sb.ts#' ../../supabase/functions/credit-topup/index.ts > .build/index.ts
echo '{"type":"module"}' > package.json
npx -y tsx credit-topup.sms.test.ts
