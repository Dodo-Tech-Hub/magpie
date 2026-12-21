#!/usr/bin/env bash
# Build, sign, and verify the Magpie release App Bundle (AAB) for Google Play.
# Run from the repository root in a terminal the developer can type into: jarsigner asks for the keystore password.
# Usage: .agents/skills/release-github-android/sign-aab.sh <version>   (example: 0.3.0)
set -euo pipefail

VERSION="${1:?usage: sign-aab.sh <version>}"
KEYSTORE="${MAGPIE_KEYSTORE:-}"
[[ -n "$KEYSTORE" ]] || read -rp "Path to the release keystore (.jks): " KEYSTORE
KEYSTORE="${KEYSTORE/#\~/$HOME}"
[[ -f "$KEYSTORE" ]] || { echo "Keystore not found: $KEYSTORE" >&2; exit 1; }
ALIAS="io.github.dodotechhub.magpie"
EXPECTED_CERT="165bcfbcb1a4f14c0aa3e2a6c078cab419b5d22db5e4606eeaf506d09a71ceff"
OUT="android/app/build/outputs/bundle/release"

# aapt2 cannot read an AAB, so check the version in the Gradle file.
BUILT="$(grep -m1 'versionName' android/app/build.gradle)"
echo "$BUILT"
[[ "$BUILT" == *"\"$VERSION\""* ]] || { echo "versionName is not $VERSION. Bump the version first." >&2; exit 1; }

(cd android && ./gradlew bundleRelease -q)

# Expo's default release config signs with the debug key: remove that signature before signing with the release key.
cp "$OUT/app-release.aab" "$OUT/unsigned.aab"
zip -q -d "$OUT/unsigned.aab" 'META-INF/*'
jarsigner -keystore "$KEYSTORE" -signedjar "$OUT/magpie-$VERSION.aab" "$OUT/unsigned.aab" "$ALIAS"

# keytool prints "SHA256: 16:5B:..."; normalize to lowercase hex without colons.
CERT="$(keytool -printcert -jarfile "$OUT/magpie-$VERSION.aab" | sed -n '/SHA256:/{s/.*SHA256: *//p;q}' | tr -d ':' | tr 'A-F' 'a-f')"
[[ "$CERT" == "$EXPECTED_CERT" ]] || { echo "Signing certificate does not match the published fingerprint." >&2; exit 1; }

echo "Signed: $OUT/magpie-$VERSION.aab"
