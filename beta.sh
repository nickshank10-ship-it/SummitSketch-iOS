#!/bin/bash
set -euo pipefail
set +x
umask 077
[[ "${GITHUB_REPOSITORY:-}" == nickshank10-ship-it/SummitSketch-iOS &&
   "${GITHUB_REF:-}" == refs/heads/main &&
   "${OPERATION:-}" == upload &&
   "${GITHUB_EVENT_NAME:-}" == workflow_dispatch ]] || { echo "Manual SummitSketch main release required."; exit 1; }
: "${RUNNER_TEMP:?}" "${KEY:?Missing Apple credentials}" "${ISSUER:?}" "${ID:?}" "${GITHUB_RUN_NUMBER:?}"
[[ "$ID" =~ ^[A-Za-z0-9]+$ && "$GITHUB_RUN_NUMBER" =~ ^[1-9][0-9]*$ ]] || exit 1
# Verify access and the resolved release target before writing a key or allowing provisioning.
node testflight.cjs access
export -n KEY ID ISSUER
env -u KEY -u ID -u ISSUER xcodebuild -scheme SummitSketch -configuration Release -destination 'generic/platform=iOS' -showBuildSettings -json | python3 verify_archive.py --settings
folder=$(mktemp -d "$RUNNER_TEMP/summit.XXXXXXXX")
key="$folder/AuthKey_$ID.p8"
trap 'rm -f "$key" "$folder/help"; rmdir "$folder"' EXIT
printf '%s\n' "$KEY" > "$key"
unset KEY
auth=(-allowProvisioningUpdates -authenticationKeyPath "$key" -authenticationKeyID "$ID" -authenticationKeyIssuerID "$ISSUER")
xcodebuild -help > "$folder/help" 2>&1
grep -q testFlightInternalTestingOnly "$folder/help" || { rm -f "$folder/help"; echo "Xcode lacks internal-only export."; exit 1; }
rm -f "$folder/help"
xcodebuild -scheme SummitSketch -configuration Release -destination 'generic/platform=iOS' -archivePath Summit.xcarchive CURRENT_PROJECT_VERSION="$GITHUB_RUN_NUMBER" CODE_SIGNING_ALLOWED=NO archive
python3 verify_archive.py
# Development provisioning requires registered devices. Sign at distribution only.
echo "Archive contents verified. Requesting automatic distribution signing for internal TestFlight."
xcodebuild -exportArchive -archivePath Summit.xcarchive -exportPath dist -exportOptionsPlist export.plist "${auth[@]}"
echo "Internal upload command completed for build $GITHUB_RUN_NUMBER. Verify processing and internal tester availability in App Store Connect."
