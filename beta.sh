set -euo pipefail
umask 077
key="$RUNNER_TEMP/AuthKey_$ID.p8"
trap 'rm -f "$key"' EXIT
printf '%s\n' "$KEY" > "$key"
auth=(-allowProvisioningUpdates -authenticationKeyPath "$key" -authenticationKeyID "$ID" -authenticationKeyIssuerID "$ISSUER")
xcodebuild -scheme SummitSketch -configuration Release -destination 'generic/platform=iOS' -archivePath Summit.xcarchive CURRENT_PROJECT_VERSION="$GITHUB_RUN_NUMBER" "${auth[@]}" archive
plutil -create xml1 export.plist
plutil -insert method -string app-store-connect export.plist
plutil -insert destination -string upload export.plist
plutil -insert teamID -string 69UM8GNTG3 export.plist
xcodebuild -exportArchive -archivePath Summit.xcarchive -exportPath dist -exportOptionsPlist export.plist "${auth[@]}"
