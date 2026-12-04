#!/usr/bin/env bash
# Deploy amplify/ backend changes (schema, auth, storage) to the LIVE backend.
#
# The live AppSync API 7zcql4kvqrbfrax5eqpq3t3hmu, Cognito pool and tables are owned by the
# CloudFormation stack amplify-aceplatform-dannywilson-sandbox-62ec12a132 (an Amplify "sandbox"
# stack). amplify.yml has no backend phase on purpose: `ampx pipeline-deploy` would create a NEW,
# separate backend with empty tables instead of updating this one.
#
# Stack identity = sha512("ace-platform" + "dannywilson")[0:10] = 62ec12a132, so this must run
# with identifier "dannywilson" from this project (package name ace-platform).
# The script refuses to deploy if that stack name would not match.
set -euo pipefail
cd "$(dirname "$0")/.."

EXPECTED_STACK="amplify-aceplatform-dannywilson-sandbox-62ec12a132"
ID="dannywilson"
HASH=$(node -e 'const c=require("crypto");process.stdout.write(c.createHash("sha512").update(require("./package.json").name).update(process.argv[1]).digest("hex").slice(0,10))' "$ID")
if [ "amplify-aceplatform-${ID}-sandbox-${HASH}" != "$EXPECTED_STACK" ]; then
  echo "Identifier would target a different stack than $EXPECTED_STACK. Aborting." >&2
  exit 1
fi

# Synthesize the backend and compare every root/nested template with the deployed one.
# Aborts (set -e) on any added/removed resource, type change, or non-asset property change.
# Pass --check-only to stop after the gate without backing up or deploying.
SYNTH=$(mktemp -d)
CDK_OUTDIR="$SYNTH" CDK_CONTEXT_JSON='{"amplify-backend-namespace":"ace-platform","amplify-backend-name":"'"$ID"'","amplify-backend-type":"sandbox"}' \
  npx tsx amplify/backend.ts >/dev/null
grep -q call_scheduled "$SYNTH"/asset.*.graphql || echo "note: schema asset lacks call_scheduled"
python3 scripts/backend-diff-gate.py "$SYNTH" "$EXPECTED_STACK"
if [ "${1:-}" = "--check-only" ]; then echo "Check only: not deploying."; exit 0; fi
# Back up the data tables first.
TS=$(date +%Y%m%d%H%M%S)
for T in Quote Client; do
  aws dynamodb create-backup --table-name "$T-7zcql4kvqrbfrax5eqpq3t3hmu-NONE" \
    --backup-name "pre-deploy-$T-$TS" --query BackupDetails.BackupArn --output text
done

# Write amplify_outputs.json elsewhere: the committed one is patched for this project's groups format.
OUT=$(mktemp -d)
npx ampx sandbox --once --identifier "$ID" --outputs-out-dir "$OUT"
echo "Deployed. Fresh outputs in $OUT (not copied over amplify_outputs.json)."
