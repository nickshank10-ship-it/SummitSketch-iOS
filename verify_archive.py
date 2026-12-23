"""Validate the actual iOS archive before enabling SummitSketch internal upload."""
import os
import plistlib
from pathlib import Path

TEAM = "69UM8GNTG3"
BUNDLE = "com.nickshank.summitsketch"


def check(condition, reason):
    if not condition:
        raise ValueError(reason)


def options(root, build, source):
    check(build.isascii() and build.isdecimal() and int(build) > 0, "Invalid build number")
    props = plistlib.loads((root / "Info.plist").read_bytes())["ApplicationProperties"]
    check(props.get("Team") == TEAM, "Wrong archive team")
    check(props.get("CFBundleIdentifier") == BUNDLE, "Wrong archive bundle")
    apps = list((root / "Products/Applications").glob("*.app"))
    check(len(apps) == 1 and apps[0].name == "SummitSketch.app", "Unexpected application")
    app = apps[0]
    info = plistlib.loads((app / "Info.plist").read_bytes())
    check(info.get("CFBundleIdentifier") == BUNDLE, "Wrong product bundle")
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
    config = options(Path("Summit.xcarchive"), os.environ["GITHUB_RUN_NUMBER"], Path("App/index.html"))
    Path("export.plist").write_bytes(plistlib.dumps(config))
