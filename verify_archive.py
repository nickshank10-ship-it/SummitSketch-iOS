"""Validate the actual iOS archive before enabling SummitSketch internal upload."""
import json
import sys
import os
import plistlib
from pathlib import Path

MARKETING_VERSION = "0.1.0"
TEAM = "69UM8GNTG3"
BUNDLE = "com.nickshank.summitsketch"


def check(condition, reason):
    if not condition:
        raise ValueError(reason)


def check_settings(rows):
    check(isinstance(rows, list) and len(rows) == 1, "Expected one release target")
    row = rows[0]
    check(row.get("target") == "SummitSketch", "Unexpected release target")
    settings = row.get("buildSettings", {})
    expected = dict(PRODUCT_BUNDLE_IDENTIFIER=BUNDLE, DEVELOPMENT_TEAM=TEAM,
                    CONFIGURATION="Release", PLATFORM_NAME="iphoneos",
                    FULL_PRODUCT_NAME="SummitSketch.app", MARKETING_VERSION=MARKETING_VERSION,
                    PRODUCT_TYPE="com.apple.product-type.application")
    for name, value in expected.items():
        check(settings.get(name) == value, "Unexpected release setting " + name)


def options(root, build, source):
    check(build.isascii() and build.isdecimal() and int(build) > 0, "Invalid build number")
    props = plistlib.loads((root / "Info.plist").read_bytes())["ApplicationProperties"]
    # Unsigned archives may omit Team or leave it empty. The resolved Release settings must
    # still match TEAM, and the export pins that same team explicitly.
    check(props.get("Team", "") in ("", TEAM), "Wrong archive team")
    check(not props.get("SigningIdentity"), "Expected an unsigned archive")
    check(props.get("CFBundleIdentifier") == BUNDLE, "Wrong archive bundle")
    apps = list((root / "Products/Applications").glob("*.app"))
    check(len(apps) == 1 and apps[0].name == "SummitSketch.app", "Unexpected application")
    app = apps[0]
    info = plistlib.loads((app / "Info.plist").read_bytes())
    executable = app / "SummitSketch"
    check(info.get("CFBundleExecutable") == executable.name, "Wrong app executable")
    check(executable.is_file() and executable.stat().st_size > 0, "Missing or empty app executable")
    check(info.get("CFBundleIdentifier") == BUNDLE, "Wrong product bundle")
    check(info.get("CFBundleShortVersionString") == MARKETING_VERSION, "Wrong marketing version")
    check(info.get("CFBundleVersion") == build == props.get("CFBundleVersion"), "Wrong build")
    check(info.get("CFBundleSupportedPlatforms") == ["iPhoneOS"], "Device archive required")
    check(set(info.get("UIDeviceFamily", [])) == {1, 2}, "Missing iPhone or iPad support")
    for key in ("NSCameraUsageDescription", "NSPhotoLibraryUsageDescription"):
        check(bool(info.get(key, "").strip()), "Missing " + key)
    html = source.read_bytes()
    check(html and (app / "index.html").read_bytes() == html, "Measurement interface mismatch")
    return dict(method="app-store-connect", destination="upload", teamID=TEAM,
                signingStyle="automatic", manageAppVersionAndBuildNumber=False,
                testFlightInternalTestingOnly=True)


if __name__ == "__main__":
    if sys.argv[1:] == ["--settings"]:
        check_settings(json.load(sys.stdin))
        print("SummitSketch release target and team confirmed.")
        sys.exit(0)
    config = options(Path("Summit.xcarchive"), os.environ["GITHUB_RUN_NUMBER"], Path("App/index.html"))
    Path("export.plist").write_bytes(plistlib.dumps(config))
